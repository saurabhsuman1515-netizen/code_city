import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const bodySchema = z.object({
  email: z.string().trim().email().max(254),
  plan: z.enum(['pro', 'team']),
});

const signupHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (signupHits.get(ip) ?? []).filter((timestamp) => now - timestamp < 60_000);
  if (recent.length >= 5) {
    signupHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  signupHits.set(ip, recent);
  return false;
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Enter a valid email address to join the waitlist.' },
      { status: 400 }
    );
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Too many waitlist attempts. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': '60' } }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        error:
          'Waitlist signup is not connected yet. Configure Supabase and run the waitlist table setup in supabase/schema.sql; your email has not been saved.',
      },
      { status: 503 }
    );
  }

  try {
    const { error } = await supabase.from('waitlist').insert({
      email: parsed.data.email.toLowerCase(),
      plan: parsed.data.plan,
    });

    if (error && error.code !== '23505') {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        return NextResponse.json(
          { error: 'The waitlist table is missing. Run supabase/schema.sql, then try again.' },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: 'The waitlist could not save your signup. Please try again later.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'The waitlist service could not be reached. Please try again later.' },
      { status: 502 }
    );
  }
}
