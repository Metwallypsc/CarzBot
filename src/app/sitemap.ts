import type { MetadataRoute } from 'next';
import { listAllFamiliesLive } from '@/lib/search/families/live-catalog';

export const dynamic = 'force-dynamic';

function siteBaseUrl(): string {
  const raw =
    process.env.AUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    'https://carzbot-demo.vercel.app';
  return raw.replace(/\/+$/, '');
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteBaseUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/search`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/brands`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/families`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/ev`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/vin`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  try {
    const families = await listAllFamiliesLive();
    const familyRoutes: MetadataRoute.Sitemap = families.map(f => ({
      url: `${baseUrl}/families/${encodeURIComponent(f.slug)}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    }));
    return [...staticRoutes, ...familyRoutes];
  } catch {
    return staticRoutes;
  }
}
