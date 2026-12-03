import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.mangaltmt.in';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/careers'],
        disallow: ['/app/', '/api/', '/verify/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
