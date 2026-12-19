import { NextRequest, NextResponse } from 'next/server';
import type { CityAnalysis } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { analysis?: CityAnalysis };
    const analysis = body.analysis;
    if (!analysis?.repository?.fullName) {
      return NextResponse.json(
        { error: 'Repository analysis data is required to generate a report.' },
        { status: 400 }
      );
    }

    const worstDistricts = [...analysis.districts]
      .sort((a, b) => (a.healthScore ?? 100) - (b.healthScore ?? 100))
      .slice(0, 5);

    const hotspots = [...analysis.buildings]
      .filter((b) => b.riskScore !== null)
      .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))
      .slice(0, 8);

    const onboarding = [...analysis.buildings]
      .filter((b) => b.isImportant || b.metrics.inboundDependencies > 0)
      .sort((a, b) => b.metrics.inboundDependencies - a.metrics.inboundDependencies)
      .slice(0, 5);

    return NextResponse.json(
      {
        generatedAt: new Date().toISOString(),
        repository: analysis.repository,
        summary: analysis.summary,
        languages: analysis.languages,
        worstDistricts,
        hotspots,
        onboarding,
        recommendations: hotspots.slice(0, 5).map((file, idx) => ({
          priority: idx + 1,
          path: file.path,
          riskScore: file.riskScore,
          rationale:
            file.riskReasons[0] ??
            'Elevated combined score across complexity, size, and commit churn.',
          action:
            (file.metrics.complexity ?? 0) >= 65
              ? 'Decompose nested branching into smaller focused functions with clear unit boundaries.'
              : (file.metrics.churn ?? 0) >= 65
              ? 'Stabilize frequently changing contracts and verify regression test coverage.'
              : 'Review module responsibilities and outbound dependencies.',
        })),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Failed to assemble codebase report.' },
      { status: 400 }
    );
  }
}
