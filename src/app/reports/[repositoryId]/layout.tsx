import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ repositoryId: string }>;
}): Promise<Metadata> {
  const { repositoryId } = await params;
  const repository = repositoryId.replace('--', '/');
  return {
    title: `${repository} architecture report`,
    description: `View and export the CodeCity architecture report for ${repository}.`,
    alternates: { canonical: `/reports/${repositoryId}` },
  };
}

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
