import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ repositoryId: string }>;
}): Promise<Metadata> {
  const { repositoryId } = await params;
  const repository = repositoryId.replace('--', '/');
  return {
    title: `${repository} AI City Architect`,
    description: `Ask evidence-grounded architecture questions about ${repository}.`,
    alternates: { canonical: `/assistant/${repositoryId}` },
  };
}

export default function AssistantLayout({ children }: { children: React.ReactNode }) {
  return children;
}
