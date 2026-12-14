'use client'

/**
 * The build list: one row per slot the layout uses, PCPartPicker style. A flat
 * table on wide screens, flat card-rows on phones. Read-only on shared builds.
 */
import { ArrowLeftRight, CircleX, Plus, TriangleAlert, X } from 'lucide-react'
import NextLink from 'next/link'
import { Fragment } from 'react'
import type { Issue } from '@/lib/compat'
import { SLOTS, type Category, type Slot } from '@/lib/catalog/types'
import { Price } from '@/components/ui/price'
import { lineCost, lineUnits, priceOf } from '@/lib/build/cost'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/ui/cn'
import { formatPrice } from '@/lib/ui/format'
import {
  chooseHref,
  chooseLabel,
  slotCategories,
  slotRows,
  soldAsOf,
  type BuildLine,
  type SlotRow,
} from './model'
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
}

/** The worst open issue touching a slot, for the row marker. */
function slotIssue(issues: readonly Issue[], slot: Slot): Issue | undefined {
  return (
    issues.find((i) => i.severity === 'error' && i.slots.includes(slot)) ??
    issues.find((i) => i.severity === 'warning' && i.slots.includes(slot))
  )
}

export function SlotList({ layout, lines, issues, actions }: Props) {
  const { rows, addable } = slotRows(layout, lines)
  const readOnly = !actions
  const visibleRows = readOnly ? rows.filter((r) => r.lines.length > 0) : rows
  // Amber is for the one next step: only the first empty slot gets it, the rest stay quiet.
  const nextSlot = visibleRows.find((r) => r.lines.length === 0 && !r.unused)?.slot

  return (
    <div>
      {/* Wide screens: flat table */}
      <table className="w-full border-collapse text-sm/5 max-md:hidden">
        <thead>
          <tr className="border-b border-border-strong text-left text-xs/5 font-medium text-fg-subtle">
            <th scope="col" className="w-36 py-2 pr-3 font-medium">
              Part
            </th>
            <th scope="col" className="py-2 pr-3 font-medium">
              Product
            </th>
            {!readOnly && (
              <th scope="col" className="w-28 py-2 pr-3 font-medium">
                Qty
              </th>
            )}
            <th scope="col" className="w-28 py-2 pr-3 text-right font-medium">
              Price
            </th>
            <th scope="col" className="w-28 py-2 pr-3 font-medium max-lg:hidden">
              Where
            </th>
            <th scope="col" className="w-28 py-2 pr-3 text-right font-medium">
              Total
            </th>
            {!readOnly && (
              <th scope="col" className="w-20 py-2">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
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
                  />
                ))
              )}
              {!readOnly && SLOTS[row.slot].multi && row.lines.length > 0 && <AddAnotherRow row={row} />}
            </Fragment>
          ))}
        </tbody>
      </table>

      {/* Phones: flat card-rows */}
      <ul className="divide-y divide-border border-y border-border md:hidden">
        {visibleRows.map((row) =>
          row.lines.length === 0 ? (
            <li key={row.slot} className="flex items-center justify-between gap-3 py-3">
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
                />
              ))}
              {!readOnly && SLOTS[row.slot].multi && (
                <li className="py-2.5">
                  <NextLink
                    href={chooseHref(row.slot)}
                    className="inline-flex items-center gap-1.5 rounded text-sm/5 font-medium text-accent-ink focus-visible:outline-2 focus-visible:outline-accent"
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
      <span className="flex items-center gap-1.5 font-medium whitespace-nowrap text-fg-muted">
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
    </span>
  )
}

function ChooseLinks({ slot, compact, next }: { slot: Slot; compact?: boolean; next?: boolean }) {
  const cats = slotCategories(slot) as Category[]
  const primary = cn(
    'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[0.8125rem]/5 whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    next
      ? 'border-accent/35 bg-accent-soft font-semibold text-accent-ink hover:border-accent/55 hover:bg-accent/22'
      : 'border-border-strong bg-panel font-medium text-fg-muted hover:text-fg'
  )
  return (
    <span className="flex flex-wrap items-center gap-2">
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
          {compact ? 'Projector' : `or ${chooseLabel(slot, c).replace('Choose a ', 'a ')}`}
        </NextLink>
      ))}
    </span>
  )
}

function EmptyRow({ row, readOnly, next }: { row: SlotRow; readOnly: boolean; next: boolean }) {
  return (
    <tr className="border-b border-border">
      <td className="py-3 pr-3 align-middle">
        <SlotLabel row={row} />
      </td>
      <td colSpan={readOnly ? 4 : 6} className="py-3 pr-3">
        {readOnly ? <span className="text-fg-subtle">None</span> : <ChooseLinks slot={row.slot} next={next} />}
        {!readOnly && row.target > 1 && SLOTS[row.slot].qtyIsSpeakers && (
          <span className="ml-3 text-xs/5 text-fg-subtle tabular-nums">{row.target} speakers</span>
        )}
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
      <td colSpan={6} className="py-2 pr-3">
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

function PriceCell({ line }: { line: BuildLine }) {
  const pair = soldAsOf(line.product) === 'pair'
  const price = priceOf(line.product)
  // One unit for the whole column: speakers read per speaker, a pair's own price underneath.
  return (
    <span className="inline-flex flex-col items-end">
      <Price value={pair && price !== null ? price / 2 : price} style="whole" className="text-fg-muted" />
      {pair && price !== null && <span className="text-xs/4 whitespace-nowrap text-fg-subtle">pair {formatPrice(price, 'whole')}</span>}
    </span>
  )
}

function Retailer({ line }: { line: BuildLine }) {
  const { bestRetailer, bestPrice, msrp } = line.product
  if (bestRetailer) return <span className="truncate text-fg-muted">{bestRetailer}</span>
  if (bestPrice === null && msrp !== null) return <span className="text-fg-subtle">MSRP</span>
  return <span className="text-fg-subtle">–</span>
}

function qtyHint(row: SlotRow, line: BuildLine): string | null {
  const meta = SLOTS[row.slot]
  if (meta.qtyIsSpeakers) {
    const units = lineUnits(line)
    const pair = soldAsOf(line.product) === 'pair'
    if (row.target > 0 && line.qty !== row.target) return `Layout uses ${row.target}`
    return pair ? `${units} ${units === 1 ? 'pair' : 'pairs'}` : null
  }
  return null
}

/** Read-only quantity under a line total: speakers are counted as speakers, so a $399 pair reads "2 speakers", not "× 2". */
function readOnlyQty(row: SlotRow, line: BuildLine): string | null {
  if (line.qty <= 1) return null
  return SLOTS[row.slot].qtyIsSpeakers ? `${line.qty} speakers` : `× ${line.qty}`
}

function ProductCell({ line }: { line: BuildLine }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductThumb product={line.product} />
      <div className="min-w-0">
        <NextLink
          href={`/product/${line.product.slug}`}
          className="block truncate rounded font-medium text-fg hover:underline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {line.product.name}
        </NextLink>
        <SpecChips product={line.product} className="mt-1" />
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
}

function RowActions({ line, actions }: { line: BuildLine; actions: SlotListActions }) {
  const meta = SLOTS[line.slot]
  return (
    <span className="flex items-center justify-end gap-1.5">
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

function LineRow({ row, line, first, issue, actions }: LineProps) {
  const meta = SLOTS[row.slot]
  const hint = qtyHint(row, line)
  return (
    <tr className="group border-b border-border transition-colors duration-150 hover:bg-raised/60">
      <td className="py-3 pr-3 align-middle">
        <SlotLabel row={row} issue={issue} hidden={!first} />
      </td>
      <td className="max-w-0 py-3 pr-3">
        <ProductCell line={line} />
      </td>
      {actions && (
        <td className="py-3 pr-3">
          {meta.maxQty > 1 ? (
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
          ) : (
            <span className="pl-3 text-fg-muted tabular-nums">{line.qty}</span>
          )}
        </td>
      )}
      <td className="py-3 pr-3 text-right align-middle">
        <PriceCell line={line} />
      </td>
      <td className="max-w-28 py-3 pr-3 align-middle max-lg:hidden">
        <Retailer line={line} />
      </td>
      <td className="py-3 pr-3 text-right align-middle">
        <Price value={lineCost(line)} style="whole" className="font-semibold text-fg" />
        {!actions && readOnlyQty(row, line) && <span className="block text-xs/4 text-fg-subtle tabular-nums">{readOnlyQty(row, line)}</span>}
      </td>
      {actions && (
        <td className="py-3 align-middle">
          <RowActions line={line} actions={actions} />
        </td>
      )}
    </tr>
  )
}

function MobileLine({ row, line, first, issue, actions }: LineProps) {
  const meta = SLOTS[row.slot]
  const hint = qtyHint(row, line)
  return (
    <li className="py-3">
      <div className="flex items-baseline justify-between gap-3 text-xs/5">
        {first ? <SlotLabel row={row} issue={issue} /> : <span />}
        <Price value={lineCost(line)} style="whole" className="text-sm/5 font-semibold text-fg" />
      </div>
      <div className="mt-1.5">
        <ProductCell line={line} />
      </div>
      <div className="mt-2.5 flex items-center gap-3">
        {actions && meta.maxQty > 1 && (
          <QtyStepper
            value={line.qty}
            max={meta.maxQty}
            label={`${line.product.name} quantity, ${meta.label}`}
            partName={line.product.name}
            onChange={(q) => actions.setQty(line, q)}
          />
        )}
        <span className="min-w-0 flex-1 truncate text-xs/5 text-fg-subtle">
          {!actions && readOnlyQty(row, line) && <span>{readOnlyQty(row, line)} · </span>}
          {hint && <span className={cn(hint.startsWith('Layout') && 'text-warn')}>{hint} · </span>}
          <Price value={priceOf(line.product)} style="whole" className="text-fg-muted" />
          {soldAsOf(line.product) === 'pair' ? ' per pair' : ''}
          {line.product.bestRetailer ? ` at ${line.product.bestRetailer}` : ''}
        </span>
        {actions && <RowActions line={line} actions={actions} />}
      </div>
    </li>
  )
}

function AddMore({ slots }: { slots: Slot[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm/5">
      <span className="text-fg-subtle">Add more</span>
      {slots.map((s) => (
        <NextLink
          key={s}
          href={chooseHref(s)}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-border-strong bg-panel px-2 text-[0.8125rem]/5 font-medium text-fg-muted shadow-card transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Plus aria-hidden="true" className="size-3.5" strokeWidth={2} />
          {SLOTS[s].label.replace(/s$/, '')}
        </NextLink>
      ))}
    </div>
  )
}

