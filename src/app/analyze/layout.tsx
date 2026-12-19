import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Analyze a GitHub repository',
  description: 'Scan a GitHub repository and explore its deterministic 3D architecture city.',
  alternates: { canonical: '/analyze' },
};

export default function AnalyzeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
