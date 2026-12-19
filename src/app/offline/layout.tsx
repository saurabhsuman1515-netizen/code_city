import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Offline mode',
  description: 'Explore saved public CodeCity snapshots and the sample city while offline.',
  alternates: { canonical: '/offline' },
};

export default function OfflineLayout({ children }: { children: React.ReactNode }) {
  return children;
}
