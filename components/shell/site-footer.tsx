import NextLink from 'next/link'
import { Logo } from './logo'
import { CATEGORIES, NAV_LINKS, categoryHref } from './nav'

const linkClass = 'rounded-sm text-sm/6 text-fg-muted transition-colors duration-150 hover:text-fg'

export function SiteFooter() {
  const columns: { heading: string; links: { label: string; href: string }[] }[] = [
    {
      heading: 'Parts',
      links: CATEGORIES.map((c) => ({ label: c.plural, href: categoryHref(c.slug) })),
    },
    {
      heading: 'Plan',
      links: [
        { label: 'Start a build', href: '/build' },
        ...NAV_LINKS.filter((l) => l.href === '/planner' || l.href === '/guided'),
        { label: 'Compare parts', href: '/compare' },
      ],
    },
    {
      heading: 'Community',
      links: [
        ...NAV_LINKS.filter((l) => l.href === '/builds' || l.href === '/guides'),
        { label: 'My builds', href: '/account' },
        { label: 'About', href: '/about' },
      ],
    },
  ]

  return (
    <footer className="mt-auto border-t border-border bg-panel">
      <div className="mx-auto grid max-w-7xl gap-x-8 gap-y-12 px-4 pt-14 pb-12 sm:px-6 md:grid-cols-[1.5fr_repeat(3,1fr)] lg:px-8 lg:pt-16">
        <div className="max-w-xs">
          <NextLink href="/" className="inline-flex items-center rounded-md" aria-label="HT Part Picker home">
            <Logo />
          </NextLink>
          <p className="mt-4 text-sm/6 text-fg-muted">
            Pick the parts for your home theater, check they work together and see the best price.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:contents">
          {columns.map((col) => (
            <div key={col.heading}>
              <h2 className="text-sm/6 font-semibold text-fg">{col.heading}</h2>
              <ul className="mt-3 space-y-2">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <NextLink href={l.href} className={linkClass}>
                      {l.label}
                    </NextLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 border-t border-border py-6 text-sm/6 text-fg-subtle md:flex-row md:items-center md:justify-between">
          <p>Prices are snapshots from retailers and change often. Check the store before you buy.</p>
          <p className="tabular-nums">
            <NextLink href="/privacy" className="rounded-sm font-medium text-fg-muted transition-colors hover:text-fg">
              Privacy
            </NextLink>
            <span aria-hidden="true"> · </span>© 2026 HT Part Picker. Made by{' '}
            <a
              href="https://www.firewave.dev"
              target="_blank"
              rel="noreferrer noopener"
              className="rounded-sm font-medium text-fg-muted transition-colors hover:text-fg"
            >
              Firewave
            </a>
            .
          </p>
        </div>
      </div>
    </footer>
  )
}
