import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { analyzeGitHubRepository } from '@/lib/analyzer';
import { GitHubApiError, parseGitHubRepoUrl } from '@/lib/github';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { persistCityAnalysis } from '@/lib/repository-persistence';
import type { CityAnalysis } from '@/lib/types';

const analyzeBodySchema = z.object({
  url: z.string().min(3).max(300),
  weights: z
    .object({
      complexity: z.number().min(0).max(100),
      churn: z.number().min(0).max(100),
      size: z.number().min(0).max(100),
      bugHistory: z.number().min(0).max(100),
      dependency: z.number().min(0).max(100),
    })
    .optional(),
});

// Simple in-memory sliding window rate limit per IP (resets per serverless instance)
const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const limit = Number(process.env.ANALYZE_RATE_LIMIT_PER_MIN || 12);
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= limit) {
    ipHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return true;
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: 'Too many scan requests. Please wait a minute before scanning again.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = analyzeBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide a valid GitHub repository URL (e.g. https://github.com/facebook/react).' },
      { status: 400 }
    );
  }

  const repoRef = parseGitHubRepoUrl(parsed.data.url);
  if (!repoRef) {
    return NextResponse.json(
      { error: 'Could not recognize a GitHub repository URL. Try https://github.com/owner/repo or owner/repo.' },
      { status: 400 }
    );
  }

  // Optional GitHub OAuth session token for private repositories (kept strictly server-side)
  let oauthToken: string | undefined;
  let githubOAuthUser = false;
  let supabaseClient: Awaited<ReturnType<typeof createSupabaseServerClient>> = null;
  try {
    supabaseClient = await createSupabaseServerClient();
    if (supabaseClient) {
      const { data } = await supabaseClient.auth.getSession();
      githubOAuthUser = data.session?.user.app_metadata?.provider === 'github';
      if (data.session?.provider_token) {
        oauthToken = data.session.provider_token;
      }
    }
  } catch {
    // Continue with unauthenticated/server token scan for public repositories
  }

  const persistForSignedInUser = async (analysis: CityAnalysis) => {
    if (!supabaseClient) return analysis;
    try {
      await persistCityAnalysis(supabaseClient, analysis);
    } catch (error) {
      console.error('Could not save repository analysis to the signed-in account.', error);
      analysis.warnings.push(
        'The scan completed, but could not be saved to your account. Check the Supabase repositories and analysis_snapshots tables.'
      );
    }
    return analysis;
  };

  const withPrivateAccessHint = (error: GitHubApiError) => {
    if (
      githubOAuthUser &&
      !oauthToken &&
      (error.code === 'NOT_FOUND' || error.code === 'PRIVATE_OR_FORBIDDEN')
    ) {
      return {
        error: `${error.message} Your GitHub session no longer has a provider token. Verify the repository URL or reconnect private-repository access in Settings.`,
        code: error.code,
        status: error.status,
        resetAt: error.resetAt,
        reconnectGitHub: true,
      };
    }
    return {
      error: error.message,
      code: error.code,
      status: error.status,
      resetAt: error.resetAt,
    };
  };

  const streamProgress = req.headers.get('accept')?.includes('text/event-stream');
  if (streamProgress) {
    const encoder = new TextEncoder();
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (event: string, data: unknown) => {
          if (cancelled) return;
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        };

        void analyzeGitHubRepository({
          owner: repoRef.owner,
          repo: repoRef.repo,
          token: oauthToken,
          weights: parsed.data.weights,
          onProgress: (stage) => send('progress', { stage }),
        })
          .then(persistForSignedInUser)
          .then((analysis) => send('complete', analysis))
          .catch((err: unknown) => {
            if (err instanceof GitHubApiError) {
              send('error', withPrivateAccessHint(err));
              return;
            }
            send('error', {
              error: 'Unexpected error while analyzing the repository.',
              status: 500,
            });
          })
          .finally(() => {
            if (!cancelled) controller.close();
          });
      },
      cancel() {
        cancelled = true;
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'private, no-store',
      },
    });
  }

  try {
    const analysis = await analyzeGitHubRepository({
      owner: repoRef.owner,
      repo: repoRef.repo,
      token: oauthToken,
      weights: parsed.data.weights,
    });
    await persistForSignedInUser(analysis);

    return NextResponse.json(analysis, {
      status: 200,
      headers: {
        // Prevent shared CDN / service worker caching of potentially private repo scans
        'Cache-Control': analysis.repository.isPrivate
          ? 'private, no-store'
          : 'private, max-age=60',
      },
    });
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return NextResponse.json(
        withPrivateAccessHint(err),
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: 'Unexpected error while analyzing the repository.' },
      { status: 500 }
    );
  }
}
