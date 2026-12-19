import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { askCityArchitect } from '@/lib/ai-architect';
import type { CityAnalysis } from '@/lib/types';

const bodySchema = z.object({
  question: z.string().min(2).max(1000),
  analysis: z.record(z.any()),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please include both a question and repository analysis context.' },
      { status: 400 }
    );
  }

  const analysis = parsed.data.analysis as unknown as CityAnalysis;
  if (!analysis?.repository?.fullName || !Array.isArray(analysis.buildings)) {
    return NextResponse.json(
      { error: 'Analysis payload is incomplete.' },
      { status: 400 }
    );
  }

  const reply = await askCityArchitect(parsed.data.question, analysis);
  return NextResponse.json(reply, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
