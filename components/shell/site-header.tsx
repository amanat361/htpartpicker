'use client'

import { Menu, Search } from 'lucide-react'
import NextLink from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/ui/cn'
import { useCommandPalette } from '@/components/ui/command-palette'
import { Kbd } from '@/components/ui/kbd'
import { Tooltip } from '@/components/ui/tooltip'
import { AccountMenu } from './account-menu'
import { BrowseMenu } from './browse-menu'
import { Logo } from './logo'
import { MobileNav } from './mobile-nav'
import { MyBuildButton } from './my-build-button'
import { NAV_LINKS } from './nav'
import { ThemeMenu } from './theme'

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

const iconButton =
  'inline-flex size-9 items-center justify-center rounded-lg text-fg-muted transition-colors duration-150 hover:bg-raised hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

export function SiteHeader() {
  const pathname = usePathname() ?? '/'
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const palette = useCommandPalette()
  const [isMac, setIsMac] = useState(true)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    // Platform is only knowable in the browser; the server renders the Mac hint.
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent))
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b border-border bg-panel/85 backdrop-blur-xl backdrop-saturate-150 transition-shadow duration-200',
        scrolled && 'shadow-[0_8px_24px_-18px_oklch(0.28_0.04_265/0.35)]'
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          className={cn(iconButton, '-ml-2 lg:hidden')}
        >
          <Menu aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </button>

        <NextLink href="/" className="mr-4 flex shrink-0 items-center rounded-md xl:mr-6" aria-label="HT Part Picker home">
          <Logo compact />
        </NextLink>

        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          <BrowseMenu current={pathname.startsWith('/products') || pathname.startsWith('/product/')} />
          {NAV_LINKS.map(({ label, short, href }) => {
            const current = isCurrent(pathname, href)
            return (
              <NextLink
                key={href}
                href={href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'relative rounded-lg px-2.5 py-2 text-sm/5 font-semibold whitespace-nowrap xl:px-3 transition-colors duration-150 hover:bg-raised hover:text-fg',
                  current ? 'text-fg' : 'text-fg-muted'
                )}
              >
                {short ?? label}
                {current && (
                  <span aria-hidden="true" className="absolute inset-x-2.5 -bottom-[13px] h-0.5 rounded-full bg-accent xl:inset-x-3" />
                )}
              </NextLink>
            )
          })}
        </nav>

        <div className="flex-1" />

        <button
          type="button"
          onClick={palette.open}
          className="hidden h-9 w-56 items-center gap-2 rounded-lg border border-border-strong bg-bg pr-1.5 pl-2.5 text-sm text-fg-subtle transition-colors duration-150 hover:border-fg/25 hover:text-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:max-lg:flex xl:flex xl:w-64"
        >
          <Search aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
          <span className="flex-1 truncate text-left">Search parts</span>
          <Kbd keys={isMac ? ['⌘', 'K'] : ['Ctrl', 'K']} />
        </button>
        <Tooltip content="Search" side="bottom">
          <button type="button" onClick={palette.open} aria-label="Search" className={cn(iconButton, 'md:max-lg:hidden xl:hidden')}>
            <Search aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
          </button>
        </Tooltip>

        <div className="hidden items-center gap-0.5 lg:flex">
          <ThemeMenu />
          <AccountMenu />
        </div>

        <MyBuildButton className="ml-1" />
      </div>

      <MobileNav open={menuOpen} onClose={() => setMenuOpen(false)} pathname={pathname} />
    </header>
  )
}
