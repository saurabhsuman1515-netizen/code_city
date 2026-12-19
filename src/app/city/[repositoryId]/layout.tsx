import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ repositoryId: string }>;
}): Promise<Metadata> {
  const { repositoryId } = await params;
  const repository = repositoryId.replace('--', '/');
  return {
    title: `${repository} 3D city`,
    description: `Explore the interactive CodeCity architecture map for ${repository}.`,
    alternates: { canonical: `/city/${repositoryId}` },
  };
}

export default function CityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
