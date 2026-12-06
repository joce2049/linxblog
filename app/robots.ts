import type { MetadataRoute } from 'next'
import { siteConfig } from '@/config/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/api/media', '/_next/static/'],
      disallow: [
        '/api/',
        '/_next/',
        '/admin/',
        '/private/',
        '/test/',
      ],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  }
}
