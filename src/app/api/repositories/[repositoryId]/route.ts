import { NextRequest, NextResponse } from 'next/server';
import { cityAnalysisSchema } from '@/lib/city-analysis-schema';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type RouteContext = { params: Promise<{ repositoryId: string }> };

async function getOwnedRepository(repositoryId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { response: NextResponse.json({ error: 'Sign-in is not configured.' }, { status: 503 }) };
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) {
    console.error('Could not verify repository access.', authError);
    return { response: NextResponse.json({ error: 'Could not verify your session.' }, { status: 401 }) };
  }
  if (!authData.user) {
    return { response: NextResponse.json({ error: 'Sign in to access saved repositories.' }, { status: 401 }) };
  }

  const { data: repository, error } = await supabase
    .from('repositories')
    .select('id, analysis_summary')
    .eq('id', repositoryId)
    .maybeSingle();

  if (error) {
    console.error('Could not load saved repository.', error);
    return { response: NextResponse.json({ error: 'Could not load this saved repository.' }, { status: 500 }) };
  }
  if (!repository) {
    return { response: NextResponse.json({ error: 'Saved repository not found.' }, { status: 404 }) };
  }

  return { supabase, repository };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { repositoryId } = await context.params;
  const result = await getOwnedRepository(repositoryId);
  if ('response' in result) return result.response;

  const parsedAnalysis = cityAnalysisSchema.safeParse(result.repository.analysis_summary);
  if (!parsedAnalysis.success) {
    return NextResponse.json(
      { error: 'This saved repository has no valid scan. Run a new analysis to refresh it.' },
      { status: 404 }
    );
  }

  const { data: snapshots, error } = await result.supabase
    .from('analysis_snapshots')
    .select('id, created_at, overall_health, metrics')
    .eq('repository_id', repositoryId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    console.error('Could not load analysis snapshots.', error);
    return NextResponse.json({ error: 'Could not load snapshot history.' }, { status: 500 });
  }

  const snapshotHistory = (snapshots ?? []).map((snapshot) => {
    const storedAnalysis =
      typeof snapshot.metrics === 'object' && snapshot.metrics !== null
        ? (snapshot.metrics as Record<string, unknown>).analysis
        : undefined;
    const parsedSnapshot = cityAnalysisSchema.safeParse(storedAnalysis);
    return {
      id: snapshot.id,
      scannedAt: snapshot.created_at,
      summary: parsedSnapshot.success ? parsedSnapshot.data.summary : null,
    };
  });

  return NextResponse.json(
    { analysis: parsedAnalysis.data, snapshots: snapshotHistory },
    { headers: { 'Cache-Control': 'private, no-store' } }
  );
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { repositoryId } = await context.params;
  const result = await getOwnedRepository(repositoryId);
  if ('response' in result) return result.response;

  const { data, error } = await result.supabase
    .from('repositories')
    .delete()
    .eq('id', repositoryId)
    .select('id')
    .maybeSingle();

  if (error) {
    console.error('Could not delete saved repository.', error);
    return NextResponse.json({ error: 'Could not delete this saved repository.' }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: 'Saved repository not found.' }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
