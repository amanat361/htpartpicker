'use client'

/**
 * The build list: one row per slot the layout uses. Aligned rows on wide screens (slot, part,
 * quantity, price, actions), stacked rows on phones. Read-only on shared builds.
 */
import { ArrowLeftRight, CircleX, PackageCheck, Plus, TriangleAlert, X } from 'lucide-react'
import NextLink from 'next/link'
import { Fragment } from 'react'
import type { Issue } from '@/lib/compat'
import { SLOTS, type Category, type Slot } from '@/lib/catalog/types'
import { Price } from '@/components/ui/price'
import { lineCost, lineUnits, priceOf } from '@/lib/build/cost'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/ui/cn'
import { formatPrice } from '@/lib/ui/format'
import { chooseHref, chooseLabel, slotCategories, slotRows, soldAsOf, type BuildLine, type SlotRow } from './model'
import type { Owned } from './owned'
import { IconButton, ProductThumb, QtyStepper, SpecChips } from './parts'

export type SlotListActions = {
  setQty(line: BuildLine, qty: number): void
  remove(line: BuildLine): void
}

type Props = {
  layout: string
  lines: readonly BuildLine[]
  issues: readonly Issue[]
  /** Omit for a read-only list (shared builds). */
  actions?: SlotListActions
  owned?: Owned
}

/** The first slot the layout still needs, for the page's one next step. */
export function nextEmptySlot(layout: string, lines: readonly BuildLine[]): Slot | null {
  return slotRows(layout, lines).rows.find((r) => r.lines.length === 0 && !r.unused)?.slot ?? null
}

/** The worst open issue touching a slot, for the row marker. */
function slotIssue(issues: readonly Issue[], slot: Slot): Issue | undefined {
  return (
    issues.find((i) => i.severity === 'error' && i.slots.includes(slot)) ??
    issues.find((i) => i.severity === 'warning' && i.slots.includes(slot))
  )
}

export function SlotList({ layout, lines, issues, actions, owned }: Props) {
  const { rows, addable } = slotRows(layout, lines)
  const readOnly = !actions
  const visibleRows = readOnly ? rows.filter((r) => r.lines.length > 0) : rows
  const nextSlot = visibleRows.find((r) => r.lines.length === 0 && !r.unused)?.slot

  return (
    <div>
      {/* Wide screens */}
      <table className="w-full table-fixed border-collapse text-sm/5 max-md:hidden">
        <colgroup>
          <col className="w-32 lg:w-36" />
          <col />
          {!readOnly && <col className="w-28" />}
          <col className="w-32" />
          {!readOnly && <col className="w-28" />}
        </colgroup>
        <thead>
          <tr className="text-left text-xs/5 font-medium text-fg-subtle">
            <th scope="col" className="pb-2 font-medium">
              Part
            </th>
            <th scope="col" className="pb-2 font-medium">
              <span className="sr-only">Product</span>
            </th>
            {!readOnly && (
              <th scope="col" className="pb-2 font-medium">
                Qty
              </th>
            )}
            <th scope="col" className="pb-2 text-right font-medium">
              Price
            </th>
            {!readOnly && (
              <th scope="col" className="pb-2">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="border-t border-border">
          {visibleRows.map((row) => (
            <Fragment key={row.slot}>
              {row.lines.length === 0 ? (
                <EmptyRow row={row} readOnly={readOnly} next={row.slot === nextSlot} />
              ) : (
                row.lines.map((line, i) => (
                  <LineRow
                    key={line.product._id}
                    row={row}
                    line={line}
                    first={i === 0}
                    issue={i === 0 ? slotIssue(issues, row.slot) : undefined}
                    actions={actions}
                    owned={owned}
                  />
                ))
              )}
              {!readOnly && SLOTS[row.slot].multi && row.lines.length > 0 && <AddAnotherRow row={row} />}
            </Fragment>
          ))}
        </tbody>
      </table>

      {/* Phones */}
      <ul className="divide-y divide-border border-y border-border md:hidden">
        {visibleRows.map((row) =>
          row.lines.length === 0 ? (
            <li key={row.slot} className="flex min-h-14 items-center justify-between gap-3 py-2.5">
              <SlotLabel row={row} />
              {!readOnly && <ChooseLinks slot={row.slot} compact next={row.slot === nextSlot} />}
            </li>
          ) : (
            <Fragment key={row.slot}>
              {row.lines.map((line, i) => (
                <MobileLine
                  key={line.product._id}
                  row={row}
                  line={line}
                  first={i === 0}
                  issue={i === 0 ? slotIssue(issues, row.slot) : undefined}
                  actions={actions}
                  owned={owned}
                />
              ))}
              {!readOnly && SLOTS[row.slot].multi && (
                <li className="py-2">
                  <NextLink
                    href={chooseHref(row.slot)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded text-sm/5 font-medium text-accent-ink focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
                    Add another {row.slot === 'subwoofer' ? 'subwoofer' : 'source'}
                  </NextLink>
                </li>
              )}
            </Fragment>
          )
        )}
      </ul>

      {!readOnly && addable.length > 0 && <AddMore slots={addable} />}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function SlotLabel({ row, issue, hidden }: { row: SlotRow; issue?: Issue; hidden?: boolean }) {
  if (hidden) return <span className="sr-only">{SLOTS[row.slot].label}</span>
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="flex items-center gap-1.5 text-sm/5 font-medium whitespace-nowrap text-fg">
        {SLOTS[row.slot].label}
        {issue && (
          <Tooltip content={issue.title}>
            <span tabIndex={0} className="inline-flex rounded-sm focus-visible:outline-2 focus-visible:outline-accent">
              {issue.severity === 'error' ? (
                <CircleX aria-label={issue.title} className="size-3.5 text-err" strokeWidth={2} />
              ) : (
                <TriangleAlert aria-label={issue.title} className="size-3.5 text-warn" strokeWidth={2} />
              )}
            </span>
          </Tooltip>
        )}
      </span>
      {row.unused && <span className="text-xs/4 whitespace-nowrap text-warn">Not in this layout</span>}
      {!row.unused && row.lines.length === 0 && row.target > 1 && SLOTS[row.slot].qtyIsSpeakers && (
        <span className="text-xs/4 text-fg-subtle tabular-nums">{row.target} speakers</span>
      )}
    </span>
  )
}

function ChooseLinks({ slot, compact, next }: { slot: Slot; compact?: boolean; next?: boolean }) {
  const cats = slotCategories(slot) as Category[]
  const primary = cn(
    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm/5 font-semibold whitespace-nowrap transition-colors duration-150 sm:h-8 sm:text-[0.8125rem]/5',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    next
      ? 'bg-accent text-accent-fg shadow-card hover:bg-accent-hover'
      : 'bg-panel text-fg-muted ring-1 ring-border-strong ring-inset hover:text-fg'
  )
  return (
    <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 md:justify-start">
      <NextLink href={chooseHref(slot, cats[0])} className={primary}>
        <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
        {chooseLabel(slot, cats[0])}
      </NextLink>
      {cats.slice(1).map((c) => (
        <NextLink
          key={c}
          href={chooseHref(slot, c)}
          className="rounded text-[0.8125rem]/5 font-medium whitespace-nowrap text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
        >
          {compact ? 'or projector' : `or ${chooseLabel(slot, c).replace('Choose a ', 'a ')}`}
        </NextLink>
      ))}
    </span>
  )
}

function EmptyRow({ row, readOnly, next }: { row: SlotRow; readOnly: boolean; next: boolean }) {
  return (
    <tr className="border-b border-border">
      <td className="py-3.5 pr-4 align-middle">
        <SlotLabel row={row} />
      </td>
      <td colSpan={readOnly ? 2 : 4} className="py-3.5">
        {readOnly ? <span className="text-fg-subtle">None</span> : <ChooseLinks slot={row.slot} next={next} />}
      </td>
    </tr>
  )
}

function AddAnotherRow({ row }: { row: SlotRow }) {
  const count = row.lines.reduce((n, l) => n + l.qty, 0)
  const short = row.slot === 'subwoofer' && row.target > count
  return (
    <tr className="border-b border-border">
      <td />
      <td colSpan={4} className="py-2">
        <NextLink
          href={chooseHref(row.slot)}
          className="inline-flex items-center gap-1.5 rounded text-[0.8125rem]/5 font-medium text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Plus aria-hidden="true" className="size-3.5" strokeWidth={2} />
          Add another {row.slot === 'subwoofer' ? 'subwoofer' : 'source'}
        </NextLink>
        {short && (
          <span className="ml-3 text-xs/5 text-warn tabular-nums">
            Layout calls for {row.target}, you have {count}
          </span>
        )}
      </td>
    </tr>
  )
}

/** "$249 each at Amazon", "$499 a pair", "MSRP": the line under a line's price. */
function unitText(row: SlotRow, line: BuildLine, readOnly: boolean): string | null {
  const price = priceOf(line.product)
  const pair = soldAsOf(line.product) === 'pair'
  const where = line.product.bestRetailer
  const bits: string[] = []
  if (readOnly && line.qty > 1) bits.push(SLOTS[row.slot].qtyIsSpeakers ? `${line.qty} speakers` : `× ${line.qty}`)
  if (price !== null && (pair || lineUnits(line) > 1)) bits.push(`${formatPrice(price, 'whole')} ${pair ? 'a pair' : 'each'}`)
  if (where) bits.push(where)
  else if (line.product.bestPrice === null && line.product.msrp !== null) bits.push('MSRP')
  return bits.length ? bits.join(' · ') : null
}

function qtyHint(row: SlotRow, line: BuildLine): string | null {
  if (!SLOTS[row.slot].qtyIsSpeakers) return null
  const units = lineUnits(line)
  if (row.target > 0 && line.qty !== row.target) return `Layout uses ${row.target}`
  return soldAsOf(line.product) === 'pair' ? `${units} ${units === 1 ? 'pair' : 'pairs'}` : null
}

function LinePrice({ row, line, readOnly, isOwned, align = 'end' }: { row: SlotRow; line: BuildLine; readOnly: boolean; isOwned: boolean; align?: 'end' | 'start' }) {
  const sub = unitText(row, line, readOnly)
  return (
    <span className={cn('flex min-w-0 flex-col', align === 'end' ? 'items-end text-right' : 'items-start')}>
      {isOwned ? (
        <span className="text-sm/5 font-semibold text-ok">Owned</span>
      ) : (
        <Price value={lineCost(line)} style="whole" className="text-sm/5 font-semibold text-fg" />
      )}
      {isOwned ? (
        <Price value={lineCost(line)} style="whole" className="text-xs/4 text-fg-subtle line-through" />
      ) : (
        sub && <span className="max-w-full truncate text-xs/4 text-fg-subtle tabular-nums">{sub}</span>
      )}
    </span>
  )
}

function ProductCell({ line }: { line: BuildLine }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductThumb product={line.product} />
      <div className="min-w-0">
        <NextLink
          href={`/product/${line.product.slug}`}
          className="block truncate rounded font-medium text-fg hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-accent"
        >
          {line.product.name}
        </NextLink>
        <SpecChips product={line.product} className="mt-0.5" />
      </div>
    </div>
  )
}

type LineProps = {
  row: SlotRow
  line: BuildLine
  first: boolean
  issue?: Issue
  actions?: SlotListActions
  owned?: Owned
}

function RowActions({ line, actions, owned }: { line: BuildLine; actions: SlotListActions; owned?: Owned }) {
  const meta = SLOTS[line.slot]
  const isOwned = owned?.has(line.product._id) ?? false
  return (
    <span className="flex items-center justify-end gap-0.5">
      {owned && (
        <IconButton
          label={isOwned ? `Count ${line.product.name} as a purchase` : `I own ${line.product.name}`}
          pressed={isOwned}
          onClick={() => owned.toggle(line.product._id)}
        >
          <PackageCheck aria-hidden="true" strokeWidth={1.75} />
        </IconButton>
      )}
      {!meta.multi && (
        <IconButton label={`Swap ${line.product.name}`} href={chooseHref(line.slot, line.product.category)}>
          <ArrowLeftRight aria-hidden="true" strokeWidth={1.75} />
        </IconButton>
      )}
      <IconButton label={`Remove ${line.product.name}`} tone="danger" onClick={() => actions.remove(line)}>
        <X aria-hidden="true" strokeWidth={1.75} />
      </IconButton>
    </span>
  )
}

function Qty({ row, line, actions }: { row: SlotRow; line: BuildLine; actions: SlotListActions }) {
  const meta = SLOTS[row.slot]
  if (meta.maxQty <= 1) return <span className="pl-3 text-fg-muted tabular-nums">{line.qty}</span>
  const hint = qtyHint(row, line)
  return (
    <span className="flex flex-col items-start gap-1">
      <QtyStepper
        value={line.qty}
        max={meta.maxQty}
        label={`${line.product.name} quantity, ${meta.label}`}
        partName={line.product.name}
        onChange={(q) => actions.setQty(line, q)}
      />
      {hint && <span className={cn('text-xs/4', hint.startsWith('Layout') ? 'text-warn' : 'text-fg-subtle')}>{hint}</span>}
    </span>
  )
}

function LineRow({ row, line, first, issue, actions, owned }: LineProps) {
  const isOwned = owned?.has(line.product._id) ?? false
  return (
    <tr className="border-b border-border transition-colors duration-150 hover:bg-raised/60">
      <td className="py-3 pr-4 align-middle">
        <SlotLabel row={row} issue={issue} hidden={!first} />
      </td>
      <td className="py-3 pr-4">
        <ProductCell line={line} />
      </td>
      {actions && (
        <td className="py-3 pr-4">
          <Qty row={row} line={line} actions={actions} />
        </td>
      )}
      <td className="py-3 align-middle">
        <LinePrice row={row} line={line} readOnly={!actions} isOwned={isOwned} />
      </td>
      {actions && (
        <td className="py-3 pl-2 align-middle">
          <RowActions line={line} actions={actions} owned={owned} />
        </td>
      )}
    </tr>
  )
}

function MobileLine({ row, line, first, issue, actions, owned }: LineProps) {
  const meta = SLOTS[row.slot]
  const isOwned = owned?.has(line.product._id) ?? false
  return (
    <li className="py-3.5">
      {first && (
        <div className="mb-2 text-xs/5">
          <SlotLabel row={row} issue={issue} />
        </div>
      )}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <ProductCell line={line} />
        </div>
        <LinePrice row={row} line={line} readOnly={!actions} isOwned={isOwned} />
      </div>
      {actions && (
        <div className="mt-2.5 flex items-center gap-3">
          {meta.maxQty > 1 ? <Qty row={row} line={line} actions={actions} /> : <span />}
          <span className="ml-auto">
            <RowActions line={line} actions={actions} owned={owned} />
          </span>
        </div>
      )}
    </li>
  )
}

function AddMore({ slots }: { slots: Slot[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 text-sm/5">
      <span className="text-fg-subtle">Optional</span>
      {slots.map((s) => (
        <NextLink
          key={s}
          href={chooseHref(s)}
          className="inline-flex min-h-9 items-center gap-1 rounded text-sm/5 font-medium text-fg-muted transition-colors hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-0"
        >
          <Plus aria-hidden="true" className="size-3.5" strokeWidth={2} />
          {SLOTS[s].label.replace(/s$/, '')}
        </NextLink>
      ))}
    </div>
  )
}
