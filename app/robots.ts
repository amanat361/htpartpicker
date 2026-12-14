import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Personal and private surfaces: the editable build, the account and the catalog admin.
      // '/build$' and '/build/' rather than '/build', which would also block /builds.
      disallow: ['/admin', '/account', '/build$', '/build/', '/signin', '/signup', '/auth/'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
