import type { MetadataRoute } from 'next';

export const dynamic = 'force-dynamic';

function siteBaseUrl(): string {
  const raw =
    process.env.AUTH_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    'https://carzbot-demo.vercel.app';
  return raw.replace(/\/+$/, '');
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = siteBaseUrl();
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin',
        '/admin/',
        '/api',
        '/api/',
        '/account',
        '/account/',
        '/history',
        '/login',
        '/register',
        '/reset',
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
