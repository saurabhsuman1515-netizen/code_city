import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(num: number | null | undefined): string {
  if (num === null || num === undefined || !Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('en-US').format(Math.round(num));
}

export function formatCompact(num: number | null | undefined): string {
  if (num === null || num === undefined || !Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(num);
}

export function formatRelativeDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Unknown';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;
  return `${Math.floor(diffMonths / 12)}y ago`;
}

export function deterministicHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function languageColor(language: string): string {
  const palette: Record<string, string> = {
    TypeScript: '#34A3B8',
    JavaScript: '#D4B453',
    Python: '#4A9D76',
    Rust: '#C97A4A',
    Go: '#4BA6A8',
    Java: '#C46854',
    Kotlin: '#8C9B70',
    Swift: '#D4824E',
    Ruby: '#B8545A',
    PHP: '#7A8BA8',
    C: '#809196',
    'C++': '#6D929E',
    'C#': '#5DA178',
    CSS: '#548C9C',
    HTML: '#C97C56',
    JSON: '#8F9B82',
    Markdown: '#73827A',
    Shell: '#4F966D',
    SQL: '#A69861',
    YAML: '#948C78',
    Vue: '#39A874',
    Svelte: '#CC6A45',
  };
  return palette[language] ?? '#6D8277';
}

export function sanitizeRepoId(owner: string, name: string): string {
  return `${owner}--${name}`.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
}

export function normalizeGitHubRepoInput(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const shorthand = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/);
  if (shorthand && isValidRepoSlug(shorthand[1]) && isValidRepoSlug(shorthand[2])) {
    return `https://github.com/${shorthand[1]}/${shorthand[2]}`;
  }

  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (
      !['github.com', 'www.github.com'].includes(url.hostname.toLowerCase()) ||
      url.port ||
      url.username ||
      url.password
    ) {
      return null;
    }

    const [owner, rawRepo] = url.pathname.split('/').filter(Boolean);
    const repo = rawRepo?.replace(/\.git$/i, '');
    if (!owner || !repo || !isValidRepoSlug(owner) || !isValidRepoSlug(repo)) {
      return null;
    }

    return `https://github.com/${owner}/${repo}`;
  } catch {
    return null;
  }
}

function isValidRepoSlug(value: string): boolean {
  return value.length <= 100 && value !== '.' && value !== '..' && /^[A-Za-z0-9_.-]+$/.test(value);
}

export function detectLanguageFromPath(filePath: string): {
  extension: string;
  language: string;
  isSource: boolean;
} {
  const base = filePath.split('/').pop() ?? filePath;
  const dotIdx = base.lastIndexOf('.');
  const extension = dotIdx > -1 ? base.slice(dotIdx + 1).toLowerCase() : '';

  const map: Record<string, [string, boolean]> = {
    ts: ['TypeScript', true],
    tsx: ['TypeScript', true],
    mts: ['TypeScript', true],
    cts: ['TypeScript', true],
    js: ['JavaScript', true],
    jsx: ['JavaScript', true],
    mjs: ['JavaScript', true],
    cjs: ['JavaScript', true],
    py: ['Python', true],
    rs: ['Rust', true],
    go: ['Go', true],
    java: ['Java', true],
    kt: ['Kotlin', true],
    kts: ['Kotlin', true],
    swift: ['Swift', true],
    rb: ['Ruby', true],
    php: ['PHP', true],
    c: ['C', true],
    h: ['C', true],
    cc: ['C++', true],
    cpp: ['C++', true],
    hpp: ['C++', true],
    cs: ['C#', true],
    vue: ['Vue', true],
    svelte: ['Svelte', true],
    sql: ['SQL', true],
    sh: ['Shell', true],
    bash: ['Shell', true],
    css: ['CSS', false],
    scss: ['CSS', false],
    html: ['HTML', false],
    json: ['JSON', false],
    yaml: ['YAML', false],
    yml: ['YAML', false],
    md: ['Markdown', false],
    mdx: ['Markdown', false],
    toml: ['TOML', false],
  };

  const entry = map[extension];
  if (entry) {
    return { extension, language: entry[0], isSource: entry[1] };
  }
  return { extension: extension || 'file', language: 'Other', isSource: false };
}
