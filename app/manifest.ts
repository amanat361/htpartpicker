import type { MetadataRoute } from 'next'
import { THEME_COLORS } from '@/components/shell/theme-script'
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/site'

/** Lets phones and desktops install the site with its own icon and name. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: SITE_NAME,
    short_name: 'HT Picker',
    description: SITE_DESCRIPTION,
    start_url: '/',
    display: 'standalone',
    background_color: THEME_COLORS.light,
    theme_color: THEME_COLORS.light,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
