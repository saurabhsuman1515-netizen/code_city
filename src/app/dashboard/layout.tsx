import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Codebase dashboard',
  description: 'Review saved code cities, repository health, and architectural hotspots.',
  alternates: { canonical: '/dashboard' },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
