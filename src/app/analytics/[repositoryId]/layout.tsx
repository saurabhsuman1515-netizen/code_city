import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ repositoryId: string }>;
}): Promise<Metadata> {
  const { repositoryId } = await params;
  const repository = repositoryId.replace('--', '/');
  return {
    title: `${repository} analytics`,
    description: `Review health scores, risk hotspots, commit activity, and language analytics for ${repository}.`,
    alternates: { canonical: `/analytics/${repositoryId}` },
  };
}

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
