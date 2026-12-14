import type { MDXComponents } from 'mdx/types'
import NextLink from 'next/link'
import { Children, isValidElement } from 'react'
import { headingId } from '@/content/guides/text'
import { LIVE_ROUTES } from '@/lib/routes'
import { cn } from '@/lib/ui/cn'
import { HdmiPaths, HeightAngles, SpeakerAngles, SubPlacement, ThrowDiagram, ViewingAngle } from './diagrams'

/** Plain text of a heading's children, for its anchor id. */
function textOf(node: React.ReactNode): string {
  return Children.toArray(node)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') return String(child)
      if (isValidElement<{ children?: React.ReactNode }>(child)) return textOf(child.props.children)
      return ''
    })
    .join('')
}

/** Tool pages that may not be live yet; links to them render as text until they are. */
const GATED: Record<string, keyof typeof LIVE_ROUTES> = { '/planner': 'planner', '/guided': 'guided', '/guides': 'guides' }

function isLive(href: string): boolean {
  const path = href.split(/[?#]/)[0]
  const gate = GATED[path]
  // Guide-to-guide links are always live: this page exists. Only the planner and guided builder wait.
  if (!gate || gate === 'guides') return true
  return LIVE_ROUTES[gate]
}

const linkClass =
  'font-medium text-accent-ink underline decoration-accent-ink/35 decoration-1 underline-offset-[3px] transition-colors duration-150 hover:decoration-accent-ink rounded-sm'

function ProseLink({ href = '', children, ...rest }: React.ComponentPropsWithoutRef<'a'>) {
  if (href.startsWith('/')) {
    if (!isLive(href)) return <span className="font-medium text-fg">{children}</span>
    return (
      <NextLink href={href} className={linkClass}>
        {children}
      </NextLink>
    )
  }
  if (href.startsWith('#')) {
    return (
      <a href={href} className={linkClass} {...rest}>
        {children}
      </a>
    )
  }
  return (
    <a href={href} className={linkClass} target="_blank" rel="noreferrer" {...rest}>
      {children}
    </a>
  )
}

/** The summary at the top of every guide. */
function InShort({ children }: { children: React.ReactNode }) {
  return (
    <aside
      aria-labelledby="in-short"
      className="mb-10 rounded-xl border border-border bg-panel px-5 py-4 shadow-card sm:px-6 sm:py-5"
    >
      <h2 id="in-short" className="text-sm/6 font-semibold text-fg">
        In short
      </h2>
      <div className="mt-2 [&_strong]:font-semibold [&_strong]:text-fg [&_ul]:my-0 [&_ul]:text-[15px]/6">
        {children}
      </div>
    </aside>
  )
}

/**
 * Component map for guide bodies. Typography lives here rather than in a prose plugin so it
 * uses the theme tokens directly. Line length is capped by the article column (about 68ch).
 */
export const guideComponents: MDXComponents = {
  h2: ({ children }) => {
    const id = headingId(textOf(children))
    return (
      <h2 id={id} className="group mt-12 mb-4 scroll-mt-24 text-xl/8 font-semibold tracking-[-0.015em] text-fg first:mt-0 sm:text-[22px]/8">
        <a href={`#${id}`} className="rounded-sm">
          {children}
        </a>
      </h2>
    )
  },
  h3: ({ children }) => (
    <h3 id={headingId(textOf(children))} className="mt-8 mb-3 scroll-mt-24 text-base/7 font-semibold text-fg">
      {children}
    </h3>
  ),
  p: ({ children }) => <p className="my-4 text-[16px]/7 text-pretty text-fg-muted">{children}</p>,
  ul: ({ children }) => (
    <ul className="my-4 space-y-2 text-[16px]/7 text-fg-muted [&>li]:relative [&>li]:pl-5 [&>li]:before:absolute [&>li]:before:top-[calc(0.5lh-0.5px)] [&>li]:before:left-1 [&>li]:before:h-px [&>li]:before:w-2 [&>li]:before:bg-fg-subtle">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-4 list-decimal space-y-2 pl-6 text-[16px]/7 text-fg-muted marker:text-fg-subtle marker:tabular-nums">{children}</ol>
  ),
  li: ({ children }) => <li className="text-pretty [&>p]:my-0">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-fg">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  a: ProseLink,
  hr: () => <hr className="my-10 border-border" />,
  code: ({ children }) => <code className="rounded bg-raised px-1 py-0.5 font-mono text-[0.875em] text-fg">{children}</code>,
  blockquote: ({ children }) => <blockquote className="my-6 border-l-2 border-border-strong pl-4 text-fg-muted">{children}</blockquote>,
  // Flat data tables on the page: no outer border or header band, hairline rows, sentence case.
  table: ({ children }) => (
    <div className="my-6 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[28rem] border-collapse text-left text-sm/5 tabular-nums">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="border-b border-border-strong">{children}</thead>,
  tbody: ({ children }) => <tbody className="divide-y divide-border">{children}</tbody>,
  tr: ({ children }) => <tr>{children}</tr>,
  th: ({ children }) => (
    <th scope="col" className="py-2 pr-4 align-bottom text-[13px]/5 font-medium whitespace-nowrap text-fg-subtle last:pr-0">
      {children}
    </th>
  ),
  td: ({ children }) => <td className={cn('py-2.5 pr-4 align-top text-fg-muted last:pr-0 [&_strong]:text-fg')}>{children}</td>,
  InShort,
  SpeakerAngles,
  HeightAngles,
  ThrowDiagram,
  ViewingAngle,
  SubPlacement,
  HdmiPaths,
}
