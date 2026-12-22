import type { createSupabaseServerClient } from '@/lib/supabase/server';
import type { CityAnalysis } from '@/lib/types';

type AuthenticatedSupabaseClient = NonNullable<
  Awaited<ReturnType<typeof createSupabaseServerClient>>
>;

export async function persistCityAnalysis(
  supabase: AuthenticatedSupabaseClient,
  analysis: CityAnalysis
): Promise<boolean> {
  if (analysis.repository.isDemo) return false;

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) return false;

  const { data: repository, error: repositoryError } = await supabase
    .from('repositories')
    .upsert(
      {
        user_id: authData.user.id,
        slug: analysis.repository.fullName.toLowerCase(),
        owner: analysis.repository.owner,
        name: analysis.repository.name,
        full_name: analysis.repository.fullName,
        url: analysis.repository.url,
        description: analysis.repository.description,
        default_branch: analysis.repository.defaultBranch,
        is_private: analysis.repository.isPrivate,
        stars: analysis.repository.stars,
        primary_language: analysis.repository.primaryLanguage,
        overall_health: analysis.summary.overallHealth,
        total_files: analysis.summary.totalFiles,
        total_directories: analysis.summary.totalDirectories,
        total_loc: analysis.summary.totalLoc,
        high_risk_files:
          analysis.summary.highRiskFiles + analysis.summary.criticalFiles,
        analysis_summary: analysis,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,full_name' }
    )
    .select('id')
    .single();

  if (repositoryError) throw repositoryError;

  const { error: snapshotError } = await supabase
    .from('analysis_snapshots')
    .insert({
      repository_id: repository.id,
      overall_health: analysis.summary.overallHealth,
      metrics: { analysis },
      districts: analysis.districts,
    });

  if (snapshotError) throw snapshotError;
  return true;
}
