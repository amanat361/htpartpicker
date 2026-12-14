'use client'

import { CircleCheck, CircleX, Info, ListChecks, TriangleAlert, type LucideIcon } from 'lucide-react'
import NextLink from 'next/link'
import { useMemo, useState } from 'react'
import { Badge, type BadgeColor } from '@/components/catalyst/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useSlotForProduct } from '@/components/build/add-to-build'
import { useCurrentBuild } from '@/hooks/useCurrentBuild'
import { SLOTS, slotsForProduct, type Slot } from '@/lib/catalog/types'
import {
  checkCandidate,
  evaluateBuild,
  summarizeBuild,
  withCandidate,
  type BuildContext,
  type Issue,
  type Severity,
} from '@/lib/compat'
import { guideHref, LIVE_ROUTES } from '@/lib/routes'
import { cn } from '@/lib/ui/cn'
import { formatPrice } from '@/lib/ui/format'
import { asAddableProduct, asCompatProduct, speakerRoleOf, type CompatProduct, type PageProduct } from './types'

const SEVERITY: Record<Severity, { icon: LucideIcon; tone: string; label: string }> = {
  error: { icon: CircleX, tone: 'text-err', label: 'Problem' },
  warning: { icon: TriangleAlert, tone: 'text-warn', label: 'Warning' },
  note: { icon: Info, tone: 'text-info', label: 'Note' },
  ok: { icon: CircleCheck, tone: 'text-ok', label: 'Good' },
}

const STATUS: Record<'compatible' | 'warning' | 'incompatible' | 'in-build', { label: string; color: BadgeColor }> = {
  compatible: { label: 'Works with your build', color: 'ok' },
  warning: { label: 'Works, with warnings', color: 'warn' },
  incompatible: { label: 'Conflicts with your build', color: 'err' },
  'in-build': { label: 'In your build', color: 'accent' },
}

function idOf(product: unknown): string | null {
  if (typeof product === 'object' && product !== null && '_id' in product) {
    const id = (product as { _id: unknown })._id
    return typeof id === 'string' ? id : null
  }
  return null
}

function nameOf(product: unknown): string {
  if (typeof product === 'object' && product !== null && 'name' in product) {
    const n = (product as { name: unknown }).name
    if (typeof n === 'string') return n
  }
  return 'the current part'
}

const isProblem = (i: Issue) => i.severity === 'error' || i.severity === 'warning'

function IssueRow({ issue }: { issue: Issue }) {
  const guide = guideHref(issue.guide)
  const s = SEVERITY[issue.severity]
  const Icon = s.icon
  return (
    <li className="flex gap-3 py-2.5">
      <Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', s.tone)} strokeWidth={2} />
      <div className="min-w-0 flex-1">
        <p className="text-sm/5 font-medium text-fg">
          <span className="sr-only">{s.label}: </span>
          {issue.title}
        </p>
        <p className="mt-0.5 text-sm/5 text-pretty text-fg-muted">{issue.detail}</p>
        {guide && (
          <NextLink
            href={guide}
            className="mt-1 inline-block rounded-sm text-sm/5 font-medium text-accent-ink hover:underline hover:underline-offset-2"
          >
            Read the guide
          </NextLink>
        )}
      </div>
    </li>
  )
}

function Panel({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section aria-labelledby="with-build-heading" className="rounded-xl border border-border bg-panel shadow-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <h2 id="with-build-heading" className="text-sm/6 font-semibold text-fg">
          With your build
        </h2>
        {action}
      </div>
      <div className="px-4 py-3.5 sm:px-5">{children}</div>
    </section>
  )
}

function PanelSkeleton() {
  return (
    <Panel>
      <div role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">Checking your build</span>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-3 h-3.5 w-full" />
        <Skeleton className="mt-2 h-3.5 w-3/5" />
      </div>
    </Panel>
  )
}

/**
 * Runs the compat engine with this product against the visitor's current build: what it would
 * break, warn about or fix, what it replaces, and the new total. Visitors without a build get a
 * one-line invitation (the Add to build button sits in the price panel above).
 */
export function WithYourBuild({ product }: { product: PageProduct }) {
  const { build, isLoading } = useCurrentBuild()
  const candidate: CompatProduct = useMemo(() => asCompatProduct(product), [product])
  const addable = useMemo(() => asAddableProduct(product), [product])
  // Same default slot the Add to build button would use (open slots in the layout first).
  const { slot: suggested } = useSlotForProduct(addable)
  const eligible = useMemo(
    () => slotsForProduct({ category: product.category, speakerRole: speakerRoleOf(product) }),
    [product]
  )
  const [picked, setPicked] = useState<Slot | null>(null)

  const view = useMemo(() => {
    if (!build || build.lines.length === 0) return null
    const ctx: BuildContext = {
      layout: build.layout,
      lines: build.lines.map((l) => ({ slot: l.slot, qty: l.qty, product: l.product as unknown as CompatProduct })),
      room: (build.room ?? undefined) as BuildContext['room'],
    }
    const inBuild = ctx.lines.find((l) => idOf(l.product) === product._id) ?? null
    const slot: Slot =
      picked ??
      inBuild?.slot ??
      suggested ??
      eligible[0] ??
      'display'

    if (inBuild) {
      const issues = evaluateBuild(ctx).filter((i) => i.productIds.includes(product._id) && i.severity !== 'ok')
      return { kind: 'in-build' as const, slot, issues, resolved: [] as Issue[], replaces: null, delta: null, total: null }
    }

    const result = checkCandidate(ctx, candidate, slot)
    const multi = SLOTS[slot].multi
    const replaced = multi ? null : (ctx.lines.find((l) => l.slot === slot) ?? null)
    const nextCtx = withCandidate(ctx, candidate, slot)
    const after = new Set(evaluateBuild(nextCtx).map((i) => i.id))
    const resolved = evaluateBuild(ctx).filter((i) => isProblem(i) && !after.has(i.id))
    const before = summarizeBuild(ctx).total
    const total = summarizeBuild(nextCtx).total
    return {
      kind: result.status,
      slot,
      issues: result.issues.filter((i) => i.severity !== 'ok'),
      resolved,
      replaces: replaced ? nameOf(replaced.product) : null,
      delta: before !== null && total !== null ? total - before : null,
      total,
    }
  }, [build, candidate, eligible, picked, product._id, suggested])

  if (isLoading || build === undefined) return <PanelSkeleton />

  if (view === null) {
    return (
      <Panel>
        <div className="flex gap-3">
          <ListChecks aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-subtle" strokeWidth={1.75} />
          <p className="text-sm/6 text-fg-muted">
            {build
              ? 'Your build is empty. Add this part and we check every part after it against the rest.'
              : 'Add this part to start a build, and we check every part you add against the rest.'}
            {LIVE_ROUTES.guided && (
              <>
                {' '}
                <NextLink href="/guided" className="rounded-sm font-medium text-fg underline-offset-2 hover:underline">
                  Or pick a full set with the guided builder.
                </NextLink>
              </>
            )}
          </p>
        </div>
      </Panel>
    )
  }

  const status = STATUS[view.kind]
  const showPicker = view.kind !== 'in-build' && eligible.length > 1

  return (
    <Panel
      action={
        <NextLink
          href="/build"
          className="shrink-0 rounded-sm text-sm/6 font-medium text-fg-muted transition-colors hover:text-fg"
        >
          View build
        </NextLink>
      }
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Badge color={status.color}>{status.label}</Badge>
        {view.kind === 'in-build' && (
          <span className="text-sm/6 text-fg-muted">{SLOTS[view.slot].label}</span>
        )}
      </div>

      {showPicker && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span id="check-as" className="text-xs/5 text-fg-subtle">
            Check as
          </span>
          <div role="group" aria-labelledby="check-as" className="flex flex-wrap gap-1">
            {eligible.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={s === view.slot}
                onClick={() => setPicked(s)}
                className={cn(
                  'rounded-md px-2 py-0.5 text-xs/5 font-medium transition-colors duration-150',
                  s === view.slot ? 'bg-accent-soft text-accent-ink' : 'bg-fg/7 text-fg-muted hover:text-fg'
                )}
              >
                {SLOTS[s].label}
              </button>
            ))}
          </div>
        </div>
      )}

      {(view.replaces || view.delta !== null) && (
        <p className="mt-3 text-sm/6 text-fg-muted">
          {view.replaces && (
            <>
              Replaces <span className="text-fg">{view.replaces}</span> in {SLOTS[view.slot].label}.{' '}
            </>
          )}
          {view.delta !== null && view.total !== null && (
            <span className="tabular-nums">
              Total {view.delta >= 0 ? 'goes up' : 'goes down'}{' '}
              <span className="text-fg">{formatPrice(Math.abs(view.delta), 'whole')}</span> to{' '}
              <span className="text-fg">{formatPrice(view.total, 'whole')}</span>.
            </span>
          )}
        </p>
      )}

      {view.issues.length > 0 ? (
        <ul className="mt-2 divide-y divide-border">
          {view.issues.map((i) => (
            <IssueRow key={i.id} issue={i} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 flex items-center gap-2 text-sm/6 text-fg-muted">
          <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-ok" strokeWidth={2} />
          No conflicts with the rest of your parts.
        </p>
      )}

      {view.resolved.length > 0 && (
        <div className="mt-3 border-t border-border pt-3">
          <h3 className="text-xs/5 font-medium text-fg-subtle">Fixes {view.resolved.length === 1 ? 'this issue' : `${view.resolved.length} issues`}</h3>
          <ul className="mt-1">
            {view.resolved.map((i) => (
              <li key={i.id} className="flex gap-3 py-1.5">
                <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ok" strokeWidth={2} />
                <span className="text-sm/5 text-fg">{i.title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  )
}
