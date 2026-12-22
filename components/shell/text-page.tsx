import type { ReactNode } from 'react'

/** A plain reading page (About, Privacy): title, one line under it, then titled sections. */
export function TextPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 lg:px-8 lg:pt-14">
      <article className="max-w-2xl">
        <h1 className="text-3xl/9 font-semibold tracking-[-0.025em] text-fg sm:text-4xl/10">{title}</h1>
        <p className="mt-3 text-base/7 text-pretty text-fg-muted">{intro}</p>
        {children}
      </article>
    </div>
  )
}

export function TextSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl/8 font-semibold tracking-[-0.02em] text-fg">{title}</h2>
      <div className="mt-2 space-y-4 text-base/7 text-pretty text-fg-muted [&_a]:rounded-sm [&_a]:font-medium [&_a]:text-accent-ink [&_a]:underline-offset-4 [&_a:hover]:underline">
        {children}
      </div>
    </section>
  )
}
