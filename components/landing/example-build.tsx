import { CircleCheck, TriangleAlert } from 'lucide-react'
import NextLink from 'next/link'
import { Price } from '@/components/ui/price'
import type { Slot } from '@/lib/catalog/types'
import { cn } from '@/lib/ui/cn'

export type ExampleRow = {
  slot: Slot
  label: string
  slug: string
  name: string
  image: string | null
  qty: string | null
  cost: number | null
}

/**
 * Where each part stands on the stage, in percent of the stage box. The catalog photos are 800px
 * square cut-outs with transparent padding, so every box is square and sized to the product's
 * visible footprint. The receiver and height modules stay in the list: the wall reads better
 * without them. Rows arrive display first, so DOM order layers the floor parts over the screen;
 * no z-index, which would isolate each photo from the wall and break the multiply blend that
 * hides the light plates some cut-outs carry.
 */
const STAGE: Partial<Record<Slot, string>> = {
  display: 'left-[24%] top-[-12%] w-[52%]',
  front: 'left-[-1%] bottom-[-4%] w-[29%]',
  subwoofer: 'right-[1%] bottom-[-3%] w-[24%]',
  center: 'left-[34%] bottom-[-12%] w-[32%]',
}

/**
 * The hero's product figure: today's prices for a real 5.1.2 build from the catalog, with the parts
 * staged as a theater wall above the list. The stage is decoration; the list carries the names
 * and links.
 */
export function ExampleBuild({ rows }: { rows: ExampleRow[] }) {
  const priced = rows.filter((r) => r.cost !== null)
  const total = priced.reduce((sum, r) => sum + (r.cost ?? 0), 0)
  const staged = rows.filter((r) => r.image && STAGE[r.slot])

  return (
    <figure
      aria-label="Example build"
      className="relative mx-auto w-full max-w-xl overflow-hidden rounded-2xl bg-panel shadow-pop ring-1 ring-border-strong lg:mx-0 lg:justify-self-end"
    >
      {staged.length > 0 && <Stage rows={staged} />}

      <div className="flex items-baseline justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-base/6 font-semibold tracking-[-0.01em] text-fg">Living room 5.1.2</p>
          <p className="text-sm/5 text-fg-subtle tabular-nums">
            Example build, {rows.length} {rows.length === 1 ? 'part' : 'parts'}
          </p>
        </div>
        {priced.length > 0 && (
          <Price value={total} style="whole" className="text-xl/7 font-semibold tracking-[-0.02em] text-fg" />
        )}
      </div>

      <dl className="divide-y divide-border px-5 sm:px-6">
        {rows.map((row) => (
          <div key={row.slug} className="grid grid-cols-[5rem_1fr_auto] items-baseline gap-x-3 py-2 sm:grid-cols-[6rem_1fr_auto]">
            <dt className="text-sm/5 text-fg-subtle">{row.label}</dt>
            <dd className="min-w-0 truncate text-sm/5 font-medium text-fg">
              <NextLink href={`/product/${row.slug}`} className="rounded-sm transition-colors hover:text-accent-ink">
                {row.name}
              </NextLink>
              {row.qty && <span className="ml-1.5 font-normal text-fg-subtle">{row.qty}</span>}
            </dd>
            <dd className="text-sm/5 text-fg-muted">
              <Price value={row.cost} style="whole" />
            </dd>
          </div>
        ))}
      </dl>

      <div className="space-y-2 border-t border-border bg-raised/60 px-5 py-4 sm:px-6">
        <CompatLine tone="ok" text="Receiver powers all 7 channels of 5.1.2" />
        <CompatLine tone="warn" text="Pick surround speakers to finish the layout" />
      </div>
    </figure>
  )
}

/**
 * A wall of the build's own parts: the screen on top, speakers and sub on the floor line. Always
 * on the light palette, like the photo tiles elsewhere: the photos are shot for white.
 */
function Stage({ rows }: { rows: ExampleRow[] }) {
  return (
    <div data-theme="light" aria-hidden="true" className="relative isolate aspect-[16/9] overflow-hidden border-b border-border">
      {/* Wall and floor, from the theme's own surfaces */}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,var(--raised),var(--panel)_78%)]" />
      <div className="absolute inset-x-0 bottom-0 h-[16%] border-t border-border bg-[linear-gradient(to_bottom,var(--raised),transparent)]" />
      {/* The screen's light on the wall */}
      <div className="absolute top-[-10%] left-1/2 h-[90%] w-[75%] -translate-x-1/2 bg-[radial-gradient(closest-side,var(--glow),transparent)]" />
      <div className="absolute inset-[6%] sm:inset-x-[7%] sm:inset-y-[5%]">
        {rows.map((row) => {
          return (
            <div key={row.slug} className={cn('absolute aspect-square', STAGE[row.slot])}>
              {/* Contact shadow on the floor */}
              {row.slot !== 'display' && (
                <span
                  className={cn(
                    'absolute inset-x-[14%] h-[6%] rounded-[50%] bg-fg/25 blur-md',
                    // The center's photo floats mid-frame; the others stand near the bottom of theirs.
                    row.slot === 'center' ? 'bottom-[33%]' : 'bottom-[16%]'
                  )}
                />
              )}
              {/* eslint-disable-next-line @next/next/no-img-element -- catalog photos come from many hosts */}
              <img
                src={row.image!}
                alt=""
                width={800}
                height={800}
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                className="relative size-full object-contain mix-blend-multiply"
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function CompatLine({ tone, text }: { tone: 'ok' | 'warn'; text: string }) {
  const Icon = tone === 'ok' ? CircleCheck : TriangleAlert
  return (
    <p className="flex items-center gap-2.5 text-sm/5 text-fg-muted">
      <Icon aria-hidden="true" strokeWidth={1.75} className={cn('size-4 shrink-0', tone === 'ok' ? 'text-ok' : 'text-warn')} />
      <span className="min-w-0">{text}</span>
    </p>
  )
}
