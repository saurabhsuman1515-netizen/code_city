import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET() {
  const githubTokenConfigured = Boolean(process.env.GITHUB_TOKEN);
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const stripeConfigured = Boolean(
    supabaseConfigured &&
      process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_WEBHOOK_SECRET &&
      process.env.STRIPE_PRO_PRICE_ID &&
      process.env.STRIPE_TEAM_PRICE_ID
  );

  let authenticated = false;
  let userEmail: string | null = null;
  let savedRepositories: unknown[] = [];

  if (supabaseConfigured) {
    try {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          authenticated = true;
          userEmail = user.email ?? null;
          const { data } = await supabase
            .from('repositories')
            .select('id, full_name, url, overall_health, total_files, total_loc, updated_at')
            .order('updated_at', { ascending: false })
            .limit(20);
          savedRepositories = data ?? [];
        }
      }
    } catch {
      // Non-fatal
    }
  }

  return NextResponse.json(
    {
      integrations: {
        githubServerToken: githubTokenConfigured,
        geminiAi: geminiConfigured,
        supabaseAuth: supabaseConfigured,
        stripeBilling: stripeConfigured,
      },
      session: {
        authenticated,
        userEmail,
      },
      savedRepositories,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
