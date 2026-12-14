import NextLink from 'next/link'
import { Logo } from './logo'
import { CATEGORIES, NAV_LINKS, categoryHref } from './nav'

const linkClass = 'text-sm/6 text-fg-muted transition-colors duration-150 hover:text-fg'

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
      heading: 'Learn',
      links: [
        ...NAV_LINKS.filter((l) => l.href === '/builds' || l.href === '/guides'),
        { label: 'My builds', href: '/account' },
      ],
    },
  ]

  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-12 pb-10 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)] lg:px-8">
        <div className="max-w-xs">
          <NextLink href="/" className="inline-flex items-center rounded-md">
            <Logo />
          </NextLink>
          <p className="mt-3 text-sm/6 text-fg-muted">
            Pick the parts for your home theater, check they work together and see the best price.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.heading}>
            <h2 className="text-sm/6 font-medium text-fg">{col.heading}</h2>
            <ul className="mt-2 space-y-1">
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
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-5 text-xs/5 text-fg-subtle sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <p>Prices are snapshots from retailers and change often. Check the store before you buy.</p>
          <p className="tabular-nums">© 2026 HT Part Picker</p>
        </div>
      </div>
    </footer>
  )
}
