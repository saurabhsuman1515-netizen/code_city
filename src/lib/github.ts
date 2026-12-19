export interface ParsedGitHubUrl {
  owner: string;
  repo: string;
  canonicalUrl: string;
}

export class GitHubApiError extends Error {
  status: number;
  code:
    | 'INVALID_URL'
    | 'NOT_FOUND'
    | 'PRIVATE_OR_FORBIDDEN'
    | 'RATE_LIMITED'
    | 'NETWORK_ERROR'
    | 'EMPTY_REPO';
  resetAt?: string;

  constructor(
    message: string,
    status: number,
    code: GitHubApiError['code'],
    resetAt?: string
  ) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.code = code;
    this.resetAt = resetAt;
  }
}

export function parseGitHubRepoUrl(input: string): ParsedGitHubUrl | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Accept shorthand "owner/repo"
  const shorthandMatch = trimmed.match(
    /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/
  );
  if (shorthandMatch) {
    const owner = shorthandMatch[1];
    const repo = shorthandMatch[2];
    if (isValidSlug(owner) && isValidSlug(repo)) {
      return {
        owner,
        repo,
        canonicalUrl: `https://github.com/${owner}/${repo}`,
      };
    }
  }

  let parsed: URL;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    parsed = new URL(withProtocol);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    return null;
  }

  const segments = parsed.pathname
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length < 2) return null;

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');

  if (!isValidSlug(owner) || !isValidSlug(repo)) {
    return null;
  }

  return {
    owner,
    repo,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
  };
}

function isValidSlug(value: string): boolean {
  return (
    value.length > 0 &&
    value.length <= 100 &&
    value !== '.' &&
    value !== '..' &&
    /^[A-Za-z0-9_.-]+$/.test(value)
  );
}

const GITHUB_API_BASE = 'https://api.github.com';

export interface GitHubHeadersOptions {
  token?: string;
}

function buildHeaders(options?: GitHubHeadersOptions): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'CodeCity-Analyzer/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = options?.token || process.env.GITHUB_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function githubFetchJson<T>(
  path: string,
  options?: GitHubHeadersOptions
): Promise<{ data: T; remaining: number | null; resetAt: string | null }> {
  const url = path.startsWith('http') ? path : `${GITHUB_API_BASE}${path}`;
  let response: Response;

  try {
    const token = options?.token || process.env.GITHUB_TOKEN;
    response = await fetch(url, {
      headers: buildHeaders(options),
      ...(token ? { cache: 'no-store' as const } : { next: { revalidate: 300 } }),
    });
  } catch {
    throw new GitHubApiError(
      'Unable to reach GitHub right now. Check your connection and try again.',
      502,
      'NETWORK_ERROR'
    );
  }

  const remainingHeader = response.headers.get('x-ratelimit-remaining');
  const resetHeader = response.headers.get('x-ratelimit-reset');
  const remaining = remainingHeader ? Number(remainingHeader) : null;
  const resetAt = resetHeader
    ? new Date(Number(resetHeader) * 1000).toISOString()
    : null;

  if (response.status === 404) {
    throw new GitHubApiError(
      'Repository not found. If it is private, connect GitHub OAuth to authorize access.',
      404,
      'NOT_FOUND'
    );
  }

  if (response.status === 403) {
    if (remaining === 0) {
      const resetNote = resetAt
        ? ` Limit resets around ${new Date(resetAt).toLocaleTimeString()}.`
        : '';
      throw new GitHubApiError(
        `GitHub API rate limit reached for unauthenticated requests.${resetNote} Add a server-side GITHUB_TOKEN or try again shortly.`,
        429,
        'RATE_LIMITED',
        resetAt ?? undefined
      );
    }
    throw new GitHubApiError(
      'Access denied by GitHub. Private repositories require authenticated GitHub OAuth with repo read access.',
      403,
      'PRIVATE_OR_FORBIDDEN'
    );
  }

  if (response.status === 429) {
    throw new GitHubApiError(
      'GitHub API temporarily rate-limited this request. Please wait a moment and retry.',
      429,
      'RATE_LIMITED',
      resetAt ?? undefined
    );
  }

  if (response.status === 409) {
    throw new GitHubApiError(
      'This repository appears to be empty and has no commits to analyze.',
      400,
      'EMPTY_REPO'
    );
  }

  if (!response.ok) {
    throw new GitHubApiError(
      `GitHub API returned an unexpected status (${response.status}).`,
      response.status,
      'NETWORK_ERROR'
    );
  }

  const data = (await response.json()) as T;
  return { data, remaining, resetAt };
}

export interface GitHubRepoResponse {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  default_branch: string;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  language: string | null;
  private: boolean;
  pushed_at: string;
  owner: {
    login: string;
    avatar_url: string;
  };
}

export interface GitHubTreeItem {
  path: string;
  mode: string;
  type: 'blob' | 'tree';
  sha: string;
  size?: number;
}

export interface GitHubTreeResponse {
  sha: string;
  tree: GitHubTreeItem[];
  truncated: boolean;
}

export interface GitHubCommitListItem {
  sha: string;
  commit: {
    message: string;
    author: {
      name: string;
      date: string;
    };
  };
  author: {
    login: string;
  } | null;
}

export interface GitHubCommitDetail {
  sha: string;
  commit: {
    message: string;
    author: {
      name: string;
      date: string;
    };
  };
  author: { login: string } | null;
  files?: Array<{
    filename: string;
    additions: number;
    deletions: number;
    changes: number;
    status: string;
  }>;
}

export async function fetchRawFileContent(
  owner: string,
  repo: string,
  branch: string,
  filePath: string,
  token?: string
): Promise<string | null> {
  try {
    if (token) {
      const encoded = filePath.split('/').map(encodeURIComponent).join('/');
      const res = await fetch(
        `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/${encoded}?ref=${encodeURIComponent(branch)}`,
        {
          headers: {
            ...buildHeaders({ token }),
            Accept: 'application/vnd.github.raw+json',
          },
          cache: 'no-store',
        }
      );
      if (!res.ok) return null;
      return await res.text();
    }

    const encoded = filePath.split('/').map(encodeURIComponent).join('/');
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${encoded}`;
    const res = await fetch(rawUrl, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const text = await res.text();
    // Guard against huge minified blobs
    if (text.length > 200_000) return text.slice(0, 200_000);
    return text;
  } catch {
    return null;
  }
}
