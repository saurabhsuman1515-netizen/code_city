import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { cityAnalysisSchema } from '@/lib/city-analysis-schema';
import { readBoundedJson } from '@/lib/bounded-json';
import { checkSharedRateLimit, getClientRateLimitKey } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  const limit = Number(process.env.REPORTS_RATE_LIMIT_PER_MIN ?? 8);
  let rateLimit;
  try {
    rateLimit = await checkSharedRateLimit(
      'reports',
      getClientRateLimitKey(req),
      limit
    );
  } catch (error) {
    console.error('Reports rate limiter is unavailable.', error);
    return NextResponse.json(
      { error: 'Reports are temporarily unavailable because shared rate limiting is not configured.' },
      { status: 503 }
    );
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many report requests. Please wait before generating another report.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  const bounded = await readBoundedJson(req, 2 * 1024 * 1024);
  if (!bounded.ok) {
    return NextResponse.json({ error: bounded.error }, { status: bounded.status });
  }
  const parsedBodySchema = z
    .object({ analysis: cityAnalysisSchema })
    .safeParse(bounded.value);
  if (!parsedBodySchema.success) {
    return NextResponse.json(
      { error: 'A complete, valid repository analysis is required to generate a report.' },
      { status: 400 }
    );
  }
  const analysis = parsedBodySchema.data.analysis;

  try {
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
  } catch (error) {
    console.error('Report generation failed.', error);
    return NextResponse.json(
      { error: 'Failed to assemble codebase report.' },
      { status: 500 }
    );
  }
}
