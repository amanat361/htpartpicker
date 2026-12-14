import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { ConvexClientProvider } from '@/lib/auth/provider'
import { SiteFooter } from '@/components/shell/site-footer'
import { SiteShell } from '@/components/shell/site-shell'
import { THEME_COLORS, THEME_SCRIPT } from '@/components/shell/theme-script'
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

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  icons: { icon: '/icon.svg' },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    locale: 'en_US',
    url: '/',
  },
  twitter: {
    card: 'summary',
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
}

export const viewport: Viewport = {
  // The app is dark unless the visitor picks light, so the bar starts dark whatever the OS says.
  // THEME_SCRIPT and ThemeSync update the meta tag when the light theme is applied.
  themeColor: THEME_COLORS.dark,
  colorScheme: 'dark light',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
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
