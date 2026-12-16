'use client'

import * as Headless from '@headlessui/react'
import { LogOut, X } from 'lucide-react'
import NextLink from 'next/link'
import { cn } from '@/lib/ui/cn'
import { accountLinks, useSignOut } from './account-menu'
import { CategoryIcon } from './category-icon'
import { Logo } from './logo'
import { CATEGORIES, NAV_LINKS, categoryHref } from './nav'
import { ThemeSegmented } from './theme'
import { useViewer } from './use-viewer'

const mobileLinks = [
  ...NAV_LINKS.filter(({ href }) => href === '/guided'),
  ...NAV_LINKS.filter(({ href }) => href !== '/guided'),
]

const rowClass =
  'flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-[15px]/6 font-medium text-fg transition-colors duration-150 hover:bg-raised focus-visible:bg-raised focus-visible:outline-hidden'

/**
 * The phone and tablet navigation sheet. Slides in from the left, scrolls on its own, closes on
 * Esc, the close button, a backdrop tap or any link tap.
 */
export function MobileNav({
  open,
  onClose,
  pathname,
}: {
  open: boolean
  onClose: () => void
  pathname: string
}) {
  const viewer = useViewer()
  const signOut = useSignOut()
  const { signedIn, links } = accountLinks(viewer)

  return (
    <Headless.Dialog open={open} onClose={onClose} className="relative z-50 lg:hidden">
      <Headless.DialogBackdrop
        transition
        className="fixed inset-0 bg-scrim transition duration-200 ease-out data-closed:opacity-0 data-leave:duration-150"
      />
      <Headless.DialogPanel
        transition
        className="fixed inset-y-0 left-0 flex w-full max-w-[22rem] flex-col bg-panel shadow-pop ring-1 ring-border-strong transition duration-220 ease-out data-closed:-translate-x-full data-leave:duration-180 data-leave:ease-in"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border pr-2 pl-4">
          <Headless.CloseButton as={NextLink} href="/" className="flex items-center rounded-md">
            <Logo />
          </Headless.CloseButton>
          <Headless.CloseButton
            aria-label="Close menu"
            className="inline-flex size-10 items-center justify-center rounded-lg text-fg-muted hover:bg-raised hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </Headless.CloseButton>
        </div>

        <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-3 pb-6">
          <ul>
            {mobileLinks.map(({ label, href, icon: Icon }) => {
              const current = pathname === href || pathname.startsWith(`${href}/`)
              return (
                <li key={href}>
                  <Headless.CloseButton
                    as={NextLink}
                    href={href}
                    aria-current={current ? 'page' : undefined}
                    className={cn(rowClass, href === '/guided' ? 'bg-accent-soft text-accent-ink' : current && 'bg-raised')}
                  >
                    <Icon aria-hidden="true" strokeWidth={1.75} className={cn('size-[18px] shrink-0', current || href === '/guided' ? 'text-accent-ink' : 'text-fg-subtle')} />
                    {label}
                  </Headless.CloseButton>
                </li>
              )
            })}
          </ul>

          <div className="mx-2.5 my-3 h-px bg-border" />

          <Headless.CloseButton
            as={NextLink}
            href="/build"
            className="mb-3 flex items-center justify-center rounded-lg bg-accent px-3 py-2.5 text-[15px]/6 font-semibold text-accent-fg shadow-card transition-colors duration-150 hover:bg-accent-hover"
          >
            Start a build
          </Headless.CloseButton>
          <p className="px-2.5 pb-1 text-xs/6 font-medium text-fg-subtle">Browse parts</p>
          <ul>
            {CATEGORIES.map((c) => {
              const href = categoryHref(c.slug)
              const current = pathname.startsWith(href)
              return (
                <li key={c.key}>
                  <Headless.CloseButton
                    as={NextLink}
                    href={href}
                    aria-current={current ? 'page' : undefined}
                    className={cn(rowClass, current && 'bg-raised')}
                  >
                    <CategoryIcon name={c.icon} className={cn('size-[18px] shrink-0', current ? 'text-accent-ink' : 'text-fg-subtle')} />
                    {c.plural}
                  </Headless.CloseButton>
                </li>
              )
            })}
          </ul>

          <div className="mx-2.5 my-3 h-px bg-border" />

          <ul>
            {links.map(({ label, href, icon: Icon }) => (
              <li key={href}>
                <Headless.CloseButton as={NextLink} href={href} className={rowClass}>
                  <Icon aria-hidden="true" strokeWidth={1.75} className="size-[18px] shrink-0 text-fg-subtle" />
                  {label}
                </Headless.CloseButton>
              </li>
            ))}
            {signedIn && (
              <li>
                <Headless.CloseButton
                  className={cn(rowClass, 'w-full')}
                  onClick={() => {
                    void signOut()
                  }}
                >
                  <LogOut aria-hidden="true" strokeWidth={1.75} className="size-[18px] shrink-0 text-fg-subtle" />
                  Sign out
                </Headless.CloseButton>
              </li>
            )}
          </ul>
        </nav>

        <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <ThemeSegmented />
        </div>
      </Headless.DialogPanel>
    </Headless.Dialog>
  )
}
