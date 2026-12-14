import NextLink from 'next/link'
import { LogoMark } from '@/components/shell/logo'

/**
 * The sign-in and sign-up frame: Catalyst's auth layout (a centered panel with depth on large
 * screens, flat on phones), sized to sit under the site header instead of filling the viewport.
 */
export function AuthFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col px-2 py-2 sm:px-4 sm:py-6 lg:px-8 lg:py-10">
      <div className="flex grow items-center justify-center px-4 py-8 sm:px-6 lg:rounded-xl lg:bg-panel lg:p-14 lg:shadow-card lg:ring-1 lg:ring-border">
        <div className="w-full max-w-sm">
          <NextLink href="/" aria-label="HT Part Picker home" className="inline-flex rounded-md text-fg">
            <LogoMark className="h-7 w-8" />
          </NextLink>
          <h1 className="mt-8 text-2xl/8 font-semibold tracking-[-0.02em] text-fg">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm/6 text-pretty text-fg-muted">{subtitle}</p>}
          {children}
        </div>
      </div>
    </main>
  )
}
