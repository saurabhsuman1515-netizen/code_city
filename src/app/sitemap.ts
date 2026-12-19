import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://codecity-wheat.vercel.app';
  const routes = [
    '',
    '/analyze',
    '/dashboard',
    '/privacy',
    '/terms',
    '/city/demo--living-arch',
    '/analytics/demo--living-arch',
    '/assistant/demo--living-arch',
    '/reports/demo--living-arch',
  ];

  return routes.map((route) => ({
    url: `${baseUrl.replace(/\/$/, '')}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : 0.6,
  }));
}
