import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { askCityArchitect } from '@/lib/ai-architect';
import { cityAnalysisSchema } from '@/lib/city-analysis-schema';
import { readBoundedJson } from '@/lib/bounded-json';
import { checkSharedRateLimit, getClientRateLimitKey } from '@/lib/rate-limit';

const bodySchema = z.object({
  question: z.string().min(2).max(1000),
  analysis: cityAnalysisSchema,
});

export async function POST(req: NextRequest) {
  const limit = Number(process.env.ASSISTANT_RATE_LIMIT_PER_MIN ?? 10);
  let rateLimit;
  try {
    rateLimit = await checkSharedRateLimit(
      'assistant',
      getClientRateLimitKey(req),
      limit
    );
  } catch (error) {
    console.error('Assistant rate limiter is unavailable.', error);
    return NextResponse.json(
      { error: 'Assistant is temporarily unavailable because shared rate limiting is not configured.' },
      { status: 503 }
    );
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many assistant requests. Please wait before asking again.' },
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

  const parsed = bodySchema.safeParse(bounded.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please include a valid question and complete repository analysis context.' },
      { status: 400 }
    );
  }

  const reply = await askCityArchitect(parsed.data.question, parsed.data.analysis);
  return NextResponse.json(reply, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
