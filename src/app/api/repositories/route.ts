import { NextRequest, NextResponse } from 'next/server';
import { cityAnalysisSchema } from '@/lib/city-analysis-schema';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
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
      if (!supabase) throw new Error('Supabase is configured but its server client is unavailable.');
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      const analysisId = request.nextUrl.searchParams.get('analysisId');
      if (analysisId && !user) {
        return NextResponse.json({ error: 'Sign in to access saved analysis.' }, { status: 401 });
      }
      if (user) {
        authenticated = true;
        userEmail = user.email ?? null;
        if (analysisId) {
          const { data, error } = await supabase
            .from('repositories')
            .select('analysis_summary')
            .eq('analysis_summary->>id', analysisId)
            .maybeSingle();
          if (error) throw error;
          if (!data) {
            return NextResponse.json({ error: 'Saved analysis not found.' }, { status: 404 });
          }
          const parsed = cityAnalysisSchema.safeParse(data.analysis_summary);
          if (!parsed.success) {
            return NextResponse.json({ error: 'Saved analysis data is invalid.' }, { status: 500 });
          }
          return NextResponse.json(
            { analysis: parsed.data },
            { headers: { 'Cache-Control': 'private, no-store' } }
          );
        }

        const { data, error } = await supabase
          .from('repositories')
          .select('id, full_name, url, description, is_private, overall_health, total_files, total_loc, updated_at')
          .order('updated_at', { ascending: false })
          .limit(20);
        if (error) throw error;
        savedRepositories = data ?? [];
      }
    } catch (error) {
      console.error('Could not load repository account data.', error);
      return NextResponse.json(
        { error: 'Could not load your saved repositories. Check Supabase configuration and try again.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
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
