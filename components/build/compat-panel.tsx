'use client'

/**
 * The compatibility verdict at the top of a build: one line ("No problems
 * found", "2 problems, 1 thing to check"), the issues with the parts involved
 * and a guide link, and what was checked (collapsed).
 */
import { BookOpen, ChevronDown, CircleCheck, CircleX, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import NextLink from 'next/link'
import { useId, useState } from 'react'
import { isCompleteness, type Issue, type Severity } from '@/lib/compat'
import { SLOTS } from '@/lib/catalog/types'
import { guideHref } from '@/lib/routes'
import { cn } from '@/lib/ui/cn'
import type { BuildLine } from './model'

const SEVERITY: Record<Severity, { icon: LucideIcon; tone: string; label: string }> = {
  error: { icon: CircleX, tone: 'text-err', label: 'Problem' },
  warning: { icon: TriangleAlert, tone: 'text-warn', label: 'Check this' },
  note: { icon: Info, tone: 'text-info', label: 'Note' },
  ok: { icon: CircleCheck, tone: 'text-ok', label: 'Checked' },
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const RANK: Record<Severity, number> = { error: 0, warning: 1, note: 2, ok: 3 }

/**
 * What the panel lists: real conflicts first (worst first), then the empty slots folded into one
 * line. The slot list already shows each empty slot as "Choose X", so five "No center / No
 * surrounds..." rows would only bury the problems that matter.
 */
export function displayIssues(issues: readonly Issue[]): Issue[] {
  const byRank = (a: Issue, b: Issue) => RANK[a.severity] - RANK[b.severity]
  const conflicts = issues.filter((i) => i.severity === 'ok' || !isCompleteness(i)).sort(byRank)
  const missing = issues.filter((i) => i.severity !== 'ok' && isCompleteness(i)).sort(byRank)
  if (missing.length < 2) return [...conflicts, ...missing].sort(byRank)
  const slots = [...new Set(missing.flatMap((i) => i.slots))]
  const folded: Issue = {
    id: 'layout-slots-empty',
    severity: missing[0].severity,
    title: `${slots.length} ${slots.length === 1 ? 'slot' : 'slots'} left to fill`,
    detail: 'Choose parts for these slots to finish the layout.',
    slots,
    productIds: [],
  }
  return [...conflicts, folded].sort(byRank)
}

export function verdictOf(all: readonly Issue[]): { severity: Severity; text: string } {
  const issues = displayIssues(all)
  const errors = issues.filter((i) => i.severity === 'error').length
  const warnings = issues.filter((i) => i.severity === 'warning').length
  const notes = issues.filter((i) => i.severity === 'note').length
  const parts: string[] = []
  if (errors) parts.push(plural(errors, 'problem', 'problems'))
  if (warnings) parts.push(plural(warnings, 'thing to check', 'things to check'))
  if (parts.length === 0) {
    return { severity: notes ? 'note' : 'ok', text: notes ? `No problems found, ${plural(notes, 'note', 'notes')}` : 'No problems found' }
  }
  // Every open item is counted, so the header matches the list it expands to.
  if (notes) parts.push(plural(notes, 'note', 'notes'))
  return { severity: errors ? 'error' : 'warning', text: parts.join(', ') }
}

export function CompatPanel({
  issues,
  lines,
  empty,
}: {
  issues: readonly Issue[]
  lines: readonly BuildLine[]
  /** No parts yet: nothing to check. */
  empty: boolean
}) {
  const shown = displayIssues(issues)
  const open = shown.filter((i) => i.severity !== 'ok')
  const checked = shown.filter((i) => i.severity === 'ok')
  const verdict = verdictOf(issues)
  const hasProblems = verdict.severity === 'error' || verdict.severity === 'warning'
  const [expanded, setExpanded] = useState<boolean | null>(null)
  const isOpen = expanded ?? hasProblems
  const [showChecked, setShowChecked] = useState(false)
  const listId = useId()
  const names = new Map(lines.map((l) => [l.product._id as string, l.product.name]))

  if (empty) {
    return (
      <section aria-label="Compatibility" className="rounded-xl border border-border bg-panel px-4 py-3 shadow-card">
        <p className="flex items-center gap-2.5 text-sm/6 text-fg-muted">
          <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-fg-subtle" strokeWidth={2} />
          Add parts to check they work together.
        </p>
      </section>
    )
  }

  const V = SEVERITY[verdict.severity]
  const canExpand = open.length > 0 || checked.length > 0

  return (
    <section aria-label="Compatibility" className="rounded-xl border border-border bg-panel shadow-card">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={listId}
        disabled={!canExpand}
        onClick={() => setExpanded(!isOpen)}
        className="flex w-full items-center gap-2.5 rounded-xl px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <V.icon aria-hidden="true" className={cn('size-[1.125rem] shrink-0', V.tone)} strokeWidth={2} />
        <span className="min-w-0 flex-1 text-sm/6 font-semibold text-fg">{verdict.text}</span>
        {canExpand && (
          <span className="flex shrink-0 items-center gap-1 text-xs/5 text-fg-subtle">
            <span className="max-sm:hidden">{isOpen ? 'Hide details' : open.length > 0 ? 'Show details' : 'What we checked'}</span>
            <ChevronDown
              aria-hidden="true"
              className={cn('size-4 transition-transform duration-200', isOpen && 'rotate-180')}
              strokeWidth={1.75}
            />
          </span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={listId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            {open.length > 0 && (
              <ul className="divide-y divide-border border-t border-border">
                {open.map((issue) => (
                  <IssueRow key={issue.id} issue={issue} names={names} />
                ))}
              </ul>
            )}
            {checked.length > 0 && (
              <div className="border-t border-border">
                <button
                  type="button"
                  aria-expanded={showChecked || open.length === 0}
                  onClick={() => setShowChecked((s) => !s)}
                  className={cn(
                    'flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs/5 font-medium text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                    open.length === 0 && 'hidden'
                  )}
                >
                  <ChevronDown
                    aria-hidden="true"
                    className={cn('size-3.5 transition-transform duration-200', !showChecked && '-rotate-90')}
                    strokeWidth={2}
                  />
                  What we checked
                  <span className="tabular-nums text-fg-subtle">{checked.length}</span>
                </button>
                {(showChecked || open.length === 0) && (
                  <ul className={cn('grid gap-x-6 gap-y-1.5 px-4 pb-3 sm:grid-cols-2', open.length === 0 && 'pt-3')}>
                    {checked.map((issue) => (
                      <li key={issue.id} className="flex min-w-0 items-start gap-2 text-sm/5 text-fg-muted">
                        <CircleCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-ok" strokeWidth={2} />
                        <span className="min-w-0">{issue.title}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function IssueRow({ issue, names }: { issue: Issue; names: Map<string, string> }) {
  const guide = guideHref(issue.guide)
  const S = SEVERITY[issue.severity]
  const involved = issue.productIds.map((id) => names.get(id)).filter((n): n is string => !!n)
  const slotLabels = involved.length === 0 ? issue.slots.map((s) => SLOTS[s].label) : []
  return (
    <li className="flex gap-3 px-4 py-3">
      <S.icon aria-label={S.label} className={cn('mt-0.5 size-4 shrink-0', S.tone)} strokeWidth={2} />
      <div className="min-w-0 flex-1">
        <p className="text-sm/5 font-medium text-fg">{issue.title}</p>
        <p className="mt-0.5 text-sm/5 text-pretty text-fg-muted">{issue.detail}</p>
        {(involved.length > 0 || slotLabels.length > 0 || guide) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {[...involved, ...slotLabels].map((n) => (
              <span key={n} className="inline-flex h-5 max-w-full items-center truncate rounded bg-fg/6 px-1.5 text-xs/5 text-fg-muted">
                {n}
              </span>
            ))}
            {guide && (
              <NextLink
                href={guide}
                className="ml-0.5 inline-flex items-center gap-1 rounded text-xs/5 font-medium text-accent-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <BookOpen aria-hidden="true" className="size-3.5" strokeWidth={2} />
                Read the guide
              </NextLink>
            )}
          </div>
        )}
      </div>
    </li>
  )
}
