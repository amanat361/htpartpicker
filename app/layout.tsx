import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Suspense } from 'react'
import { ConvexAuthNextjsServerProvider } from '@/lib/convexAuth'
import { SiteFooter } from '@/components/shell/site-footer'
import { SiteShell } from '@/components/shell/site-shell'
import { ShellFallback } from '@/components/shell/shell-fallback'
import { THEME_SCRIPT } from '@/components/shell/theme-script'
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
  title: {
    default: 'HT Part Picker',
    template: '%s · HT Part Picker',
  },
  description:
    'Build your home theater like you would build a PC. Pick a display, receiver, speakers and subwoofers, check they work together and find the best price.',
  icons: { icon: '/icon.svg' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#121110' },
    { media: '(prefers-color-scheme: light)', color: '#f5f3f0' },
  ],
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
        {/* The auth provider reads cookies, so with Cache Components it renders inside Suspense. */}
        <Suspense fallback={<ShellFallback />}>
          <ConvexAuthNextjsServerProvider>
            <Providers>
              <SiteShell footer={<SiteFooter />}>{children}</SiteShell>
            </Providers>
          </ConvexAuthNextjsServerProvider>
        </Suspense>
      </body>
    </html>
  )
}
