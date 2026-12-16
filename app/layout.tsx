import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { ConvexClientProvider } from '@/lib/auth/provider'
import { SiteFooter } from '@/components/shell/site-footer'
import { SiteShell } from '@/components/shell/site-shell'
import { THEME_COLORS, THEME_SCRIPT } from '@/components/shell/theme-script'
import { JsonLd, siteJsonLd } from '@/lib/seo'
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/site'
import { Providers } from './providers'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

/**
 * Site-wide metadata. openGraph and twitter carry only what's the same on every page: Next copies
 * a page's title and description into them only when they're missing, so a title or url here
 * would leak onto every page that sets only `title` (it did: every share read "HT Part Picker"
 * and pointed at the home page). Pages add their canonical and og:url with pageMetadata
 * (lib/seo.tsx); images come from the opengraph-image files.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME}: build your home theater like a PC`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
  },
  formatDetection: { telephone: false, address: false, email: false },
}

export const viewport: Viewport = {
  // Match the default palette until the inline script applies a saved preference.
  themeColor: THEME_COLORS.light,
  colorScheme: 'light dark',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <JsonLd data={siteJsonLd()} />
      </head>
      <body>
        {/* Client-only auth provider: no cookie read here, so routes keep a static shell. */}
        <ConvexClientProvider>
          <Providers>
            <SiteShell footer={<SiteFooter />}>{children}</SiteShell>
          </Providers>
        </ConvexClientProvider>
      </body>
    </html>
  )
}
