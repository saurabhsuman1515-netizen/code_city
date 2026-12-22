import type { CityAnalysis } from './types';

export interface ArchitectReply {
  answer: string;
  evidence: Array<{ label: string; path?: string; metric?: string }>;
  source: 'gemini' | 'local-engine';
}

function buildCompactContext(analysis: CityAnalysis): string {
  const worstDistricts = [...analysis.districts]
    .sort((a, b) => (a.healthScore ?? 100) - (b.healthScore ?? 100))
    .slice(0, 6)
    .map(
      (d) =>
        `- ${d.name} (${d.path}): health=${d.healthScore ?? 'insufficient'}/100, files=${d.fileCount}, risky=${d.riskyFileCount}, loc=${d.totalLoc}, avgComplexity=${d.averageComplexity ?? 'n/a'}`
    )
    .join('\n');

  const topRisky = [...analysis.buildings]
    .filter((b) => b.riskScore !== null)
    .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))
    .slice(0, 8)
    .map(
      (b) =>
        `- ${b.path}: risk=${b.riskScore}/100 (${b.riskLevel}), loc=${b.metrics.loc}, complexity=${b.metrics.complexity ?? 'n/a'}, churn=${b.metrics.churn ?? 'n/a'}, deps=${b.metrics.dependencyCount}, notes=${b.riskReasons[0] ?? 'none'}`
    )
    .join('\n');

  const entryFiles = [...analysis.buildings]
    .filter((b) => b.isImportant)
    .slice(0, 6)
    .map((b) => `- ${b.path} (inbound=${b.metrics.inboundDependencies}, loc=${b.metrics.loc})`)
    .join('\n');

  const crossLinks = analysis.roads
    .filter((r) => r.crossDistrict)
    .slice(0, 12)
    .map((r) => {
      const from = analysis.buildings.find((b) => b.id === r.fromBuildingId);
      const to = analysis.buildings.find((b) => b.id === r.toBuildingId);
      return from && to ? `- ${from.path} -> ${to.path}` : null;
    })
    .filter(Boolean)
    .join('\n');

  return `
Repository: ${analysis.repository.fullName} (isDemo: ${analysis.repository.isDemo})
Summary:
- Overall Health: ${analysis.summary.overallHealth ?? 'insufficient'}/100
- Total Files: ${analysis.summary.totalFiles} (static analyzed: ${analysis.summary.analyzedFiles})
- Total Directories: ${analysis.summary.totalDirectories}
- Lines of Code: ${analysis.summary.totalLoc}
- High Risk: ${analysis.summary.highRiskFiles}, Critical: ${analysis.summary.criticalFiles}
- Languages: ${analysis.languages.map((l) => `${l.name} ${l.percentage}%`).join(', ')}

Districts (sorted lowest health first):
${worstDistricts}

Highest-Risk Files:
${topRisky}

Important / Central Entry Files:
${entryFiles}

Cross-District Dependencies:
${crossLinks || 'None resolved in the sampled files.'}
`.trim();
}

export async function askCityArchitect(
  question: string,
  analysis: CityAnalysis
): Promise<ArchitectReply> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
      const context = buildCompactContext(analysis);
      const systemPrompt = `You are the CodeCity AI City Architect. Answer the developer's question using ONLY the provided repository analysis data.
Rules:
- Never invent files, districts, functions, or execution results.
- Clearly distinguish detected signals from potential issues.
- Explain risk scores as potential technical risk, not confirmed bugs.
- Be concise, grounded, and practical for a senior engineer.
- Return valid JSON with shape: { "answer": string, "evidence": [{ "label": string, "path": string, "metric": string }] }`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Repository context:\n${context}\n\nQuestion: ${question}`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.25,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (res.ok) {
        const payload = await res.json();
        const text =
          payload?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        if (text) {
          const parsed = JSON.parse(text) as {
            answer: string;
            evidence?: Array<{ label: string; path?: string; metric?: string }>;
          };
          if (parsed.answer) {
            return {
              answer: parsed.answer,
              evidence: Array.isArray(parsed.evidence)
                ? parsed.evidence.slice(0, 5)
                : [],
              source: 'gemini',
            };
          }
        }
      } else {
        console.error('Gemini request failed; using the local engine.', {
          status: res.status,
          statusText: res.statusText,
        });
      }
    } catch (error) {
      console.error('Gemini request failed; using the local engine.', {
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }
  }

  return generateGroundedLocalAnswer(question, analysis);
}

/**
 * Deterministic evidence-based synthesis when GEMINI_API_KEY is absent or unavailable.
 * Uses only measured facts from the actual repository analysis.
 */
export function generateGroundedLocalAnswer(
  question: string,
  analysis: CityAnalysis
): ArchitectReply {
  const q = question.toLowerCase();
  const sortedDistricts = [...analysis.districts].sort(
    (a, b) => (a.healthScore ?? 100) - (b.healthScore ?? 100)
  );
  const sortedRisky = [...analysis.buildings]
    .filter((b) => b.riskScore !== null)
    .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0));
  const importantFiles = [...analysis.buildings]
    .filter((b) => b.isImportant || b.metrics.inboundDependencies > 0)
    .sort((a, b) => b.metrics.inboundDependencies - a.metrics.inboundDependencies);

  const worst = sortedDistricts[0];
  const top5 = sortedRisky.slice(0, 5);

  if (q.includes('refactor') || q.includes('five') || q.includes('priority') || q.includes('first')) {
    const lines = top5.map(
      (b, i) =>
        `${i + 1}. **${b.path}** — risk ${b.riskScore}/100 (${b.metrics.loc} LOC, complexity ${b.metrics.complexity ?? 'n/a'}, churn ${b.metrics.churn ?? 'n/a'}). ${b.riskReasons[0] ?? ''}`
    );
    return {
      source: 'local-engine',
      answer: `Based on the weighted technical risk model for **${analysis.repository.fullName}**, these modules present the strongest potential refactoring candidates:\n\n${lines.join('\n')}\n\nNote: These scores highlight structural complexity and change frequency as potential risk signals, not confirmed runtime bugs.`,
      evidence: top5.map((b) => ({
        label: b.name,
        path: b.path,
        metric: `Risk ${b.riskScore}/100`,
      })),
    };
  }

  if (q.includes('new developer') || q.includes('start') || q.includes('beginner') || q.includes('onboard')) {
    const starter = importantFiles.slice(0, 4);
    const langs = analysis.languages
      .slice(0, 3)
      .map((l) => `${l.name} (${l.percentage}%)`)
      .join(', ');
    return {
      source: 'local-engine',
      answer: `Welcome to **${analysis.repository.fullName}**. The codebase spans **${analysis.summary.totalFiles} tracked files** across **${analysis.districts.length} districts** (${langs}).\n\nRecommended reading order:\n${starter
        .map(
          (b, i) =>
            `${i + 1}. **${b.path}** — central hub (${b.metrics.inboundDependencies} inbound refs, ${b.metrics.loc} LOC).`
        )
        .join('\n')}\n\nOnce oriented, review the **${worst?.name ?? 'lowest-health'}** district (${worst?.healthScore ?? '—'}/100 health) to understand where the team makes the most frequent changes.`,
      evidence: starter.map((b) => ({
        label: b.name,
        path: b.path,
        metric: `${b.metrics.inboundDependencies} refs`,
      })),
    };
  }

  if (q.includes('depend') || q.includes('connect') || q.includes('road')) {
    const cross = analysis.roads.filter((r) => r.crossDistrict).slice(0, 6);
    const lines = cross.map((r) => {
      const from = analysis.buildings.find((b) => b.id === r.fromBuildingId);
      const to = analysis.buildings.find((b) => b.id === r.toBuildingId);
      return from && to ? `- **${from.path}** → **${to.path}**` : null;
    }).filter(Boolean) as string[];

    return {
      source: 'local-engine',
      answer:
        lines.length > 0
          ? `Detected **${analysis.roads.length} dependency edges** (${analysis.roads.filter((r) => r.crossDistrict).length} crossing district boundaries). Key cross-district links:\n\n${lines.join('\n')}\n\nYou can visually trace these cyan roads in the 3D city viewport.`
          : `No relative cross-district imports were resolved within the ${analysis.summary.analyzedFiles} source files sampled during this scan.`,
      evidence: cross.slice(0, 4).map((r) => {
        const from = analysis.buildings.find((b) => b.id === r.fromBuildingId);
        return {
          label: from?.name ?? 'Module',
          path: from?.path,
          metric: 'Cross-district edge',
        };
      }),
    };
  }

  // Check if user mentioned a specific district name
  const matchedDistrict = analysis.districts.find((d) =>
    q.includes(d.name.toLowerCase())
  );
  if (matchedDistrict) {
    const districtHotspots = analysis.buildings
      .filter((b) => b.districtId === matchedDistrict.id && b.riskScore !== null)
      .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))
      .slice(0, 3);
    return {
      source: 'local-engine',
      answer: `The **${matchedDistrict.name}** district (\`${matchedDistrict.path}\`) has a health score of **${matchedDistrict.healthScore ?? 'Insufficient Data'}/100** across **${matchedDistrict.fileCount} files** (~${matchedDistrict.totalLoc} LOC).\n\n- Average complexity: ${matchedDistrict.averageComplexity ?? 'n/a'}/100\n- Recent churn index: ${matchedDistrict.recentChurn ?? 'n/a'}/100\n- High/critical risk files: ${matchedDistrict.riskyFileCount}\n\nTop attention targets inside this district:\n${districtHotspots
        .map((b) => `- **${b.name}** (${b.riskScore}/100) — ${b.riskReasons[0] ?? 'Elevated metrics.'}`)
        .join('\n')}`,
      evidence: districtHotspots.map((b) => ({
        label: b.name,
        path: b.path,
        metric: `Risk ${b.riskScore}/100`,
      })),
    };
  }

  // Default overview & most problematic district
  return {
    source: 'local-engine',
    answer: `**${analysis.repository.fullName}** currently holds an overall city health score of **${analysis.summary.overallHealth ?? 'Insufficient Data'}/100** across **${analysis.districts.length} districts** and **${analysis.summary.totalFiles} files**.\n\nThe district needing the most immediate attention is **${worst?.name ?? 'Unknown'}** (\`${worst?.path ?? '/'}\`) at **${worst?.healthScore ?? '—'}/100** health, with **${worst?.riskyFileCount ?? 0}** high- or critical-risk modules. Your highest individual risk file is **${top5[0]?.path ?? 'n/a'}** (${top5[0]?.riskScore ?? '—'}/100).\n\n_(Generated by CodeCity's deterministic analysis engine from measured scan metrics. Add \`GEMINI_API_KEY\` for conversational LLM synthesis.)_`,
    evidence: [
      ...(worst
        ? [{ label: `${worst.name} district`, path: worst.path, metric: `Health ${worst.healthScore}/100` }]
        : []),
      ...top5.slice(0, 3).map((b) => ({
        label: b.name,
        path: b.path,
        metric: `Risk ${b.riskScore}/100`,
      })),
    ],
  };
}
