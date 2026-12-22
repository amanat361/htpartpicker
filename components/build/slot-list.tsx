'use client'

/**
 * The build list: one row per slot the layout uses. Aligned rows on wide screens (slot, part,
 * quantity, price, actions), stacked rows on phones. Read-only on shared builds.
 */
import * as Headless from '@headlessui/react'
import { CircleCheck, CircleX, ExternalLink, Plus, TriangleAlert, X } from 'lucide-react'
import NextLink from 'next/link'
import { Fragment } from 'react'
import type { Issue } from '@/lib/compat'
import { SLOTS, type Category, type Slot } from '@/lib/catalog/types'
import { Checkbox } from '@/components/catalyst/checkbox'
import { retailerInfo } from '@/components/retailer/retailer'
import { RetailerMark } from '@/components/retailer/retailer-mark'
import { Price } from '@/components/ui/price'
import { lineCost, lineUnits, priceOf } from '@/lib/build/cost'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/ui/cn'
import { formatPrice } from '@/lib/ui/format'
import { FinishLabel, FinishPicker } from './finish-picker'
import { builtInHeightNames, chooseHref, chooseLabel, isMissing, slotCategories, slotRows, soldAsOf, type BuildLine, type SlotRow } from './model'
import type { Owned } from './owned'
import { IconButton, ProductThumb, QtyStepper, SpecChips } from './parts'

export type SlotListActions = {
  setQty(line: BuildLine, qty: number): void
  remove(line: BuildLine): void
  setFinish(line: BuildLine, finish: string): void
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
  return slotRows(layout, lines).rows.find(isMissing)?.slot ?? null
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
  const visibleRows = readOnly ? rows.filter((r) => r.lines.length > 0 || r.covered) : rows
  const nextSlot = visibleRows.find(isMissing)?.slot
  const builtInTo = builtInHeightNames(lines)

  return (
    <div className="@container">
      {/* Wide enough for columns */}
      <table className="w-full table-fixed border-collapse text-sm/5 @max-3xl:hidden">
        <colgroup>
          <col className="w-32" />
          <col />
          {!readOnly && <col className="w-28" />}
          <col className="w-32" />
          {owned && <col className="w-[4.5rem]" />}
          {!readOnly && <col className="w-32" />}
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
            {owned && (
              <th scope="col" className="pb-2 text-right font-medium">
                Own it
              </th>
            )}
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
              {row.covered && row.lines.length === 0 ? (
                <CoveredRow row={row} readOnly={readOnly} builtInTo={builtInTo} />
              ) : row.lines.length === 0 ? (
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
      <ul className="divide-y divide-border border-y border-border @3xl:hidden">
        {visibleRows.map((row) =>
          row.lines.length === 0 ? (
            <li key={row.slot} className="flex min-h-14 items-center justify-between gap-3 py-2.5">
              <SlotLabel row={row} />
              {row.covered ? (
                <BuiltIn name={builtInTo} className="justify-end text-right" />
              ) : (
                !readOnly && <ChooseLinks slot={row.slot} compact next={row.slot === nextSlot} />
              )}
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
        <span className="text-xs/4 text-fg-subtle tabular-nums">
          {row.builtIn > 0 ? `${row.target} more, ${row.builtIn} built in` : `${row.target} speakers`}
        </span>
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
      <td colSpan={readOnly ? 2 : 5} className="py-3.5">
        {readOnly ? <span className="text-fg-subtle">None</span> : <ChooseLinks slot={row.slot} next={next} />}
      </td>
    </tr>
  )
}

/** Heights the speakers in the build already carry: done, with nothing to choose. */
function BuiltIn({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2 text-sm/5 text-fg-muted', className)}>
      <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-ok" strokeWidth={2} />
      <span className="min-w-0">Built into the {name}</span>
    </span>
  )
}

function CoveredRow({ row, readOnly, builtInTo }: { row: SlotRow; readOnly: boolean; builtInTo: string }) {
  return (
    <tr className="border-b border-border">
      <td className="py-3.5 pr-4 align-middle">
        <SlotLabel row={row} />
      </td>
      <td colSpan={readOnly ? 2 : 5} className="py-3.5">
        <BuiltIn name={builtInTo} />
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
      <td colSpan={5} className="py-2">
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

/** "$249 each", "$499 a pair", "MSRP": what the line's price is made of, when it isn't obvious. */
function unitText(row: SlotRow, line: BuildLine, readOnly: boolean): string | null {
  const price = priceOf(line.product)
  const bits: string[] = []
  if (readOnly && line.qty > 1) bits.push(SLOTS[row.slot].qtyIsSpeakers ? `${line.qty} speakers` : `× ${line.qty}`)
  if (price !== null && lineUnits(line) > 1) bits.push(`${formatPrice(price, 'whole')} ${soldAsOf(line.product) === 'pair' ? 'a pair' : 'each'}`)
  if (line.product.bestPrice === null && line.product.msrp !== null) bits.push('MSRP')
  return bits.length ? bits.join(' · ') : null
}

/** The cheapest store, straight to its page for the part. */
function StoreLink({ line }: { line: BuildLine }) {
  const { bestRetailer, bestUrl, brand, name } = line.product
  if (!bestRetailer) return null
  const store = retailerInfo(bestRetailer, bestUrl ?? null, brand)
  const body = (
    <>
      <RetailerMark info={store} size="xs" />
      <span className="min-w-0 truncate">{store.name}</span>
    </>
  )
  if (!bestUrl) return <span className="flex max-w-full items-center gap-1.5 text-xs/4 text-fg-subtle">{body}</span>
  return (
    <a
      href={bestUrl}
      target="_blank"
      rel="noopener"
      className="mt-0.5 flex max-w-full items-center gap-1.5 rounded-sm text-xs/5 font-medium text-fg-muted transition-colors hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-accent"
    >
      {body}
      <ExternalLink aria-hidden="true" className="size-3 shrink-0" strokeWidth={2} />
      <span className="sr-only">: buy {name} (opens in a new tab)</span>
    </a>
  )
}

function qtyHint(row: SlotRow, line: BuildLine): string | null {
  if (!SLOTS[row.slot].qtyIsSpeakers) return null
  const units = lineUnits(line)
  if (row.covered) return 'Layout needs none'
  if (row.target > 0 && line.qty !== row.target) return `Layout ${row.builtIn > 0 ? 'needs' : 'uses'} ${row.target}`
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
        <>
          {sub && <span className="max-w-full truncate text-xs/4 text-fg-subtle tabular-nums">{sub}</span>}
          <StoreLink line={line} />
        </>
      )}
    </span>
  )
}

function ProductCell({ line, actions }: { line: BuildLine; actions?: SlotListActions }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductThumb product={line.product} finish={line.finish} />
      <div className="min-w-0">
        <NextLink
          href={`/product/${line.product.slug}`}
          className="line-clamp-2 rounded font-medium text-fg hover:text-accent-ink focus-visible:outline-2 focus-visible:outline-accent"
        >
          {line.product.name}
        </NextLink>
        <SpecChips product={line.product} className="mt-0.5 h-5 overflow-hidden" />
        {actions ? (
          <FinishPicker product={line.product} finish={line.finish} onChange={(f) => actions.setFinish(line, f)} />
        ) : (
          line.finish && <FinishLabel product={line.product} finish={line.finish} />
        )}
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

function OwnedCheckbox({ line, owned, labelled }: { line: BuildLine; owned: Owned; labelled?: boolean }) {
  return (
    <Checkbox
      checked={owned.has(line.product._id)}
      onChange={() => owned.toggle(line.product._id)}
      aria-label={labelled ? undefined : `I already own ${line.product.name}`}
    />
  )
}

function RowActions({ line, actions }: { line: BuildLine; actions: SlotListActions }) {
  return (
    <span className="flex items-center justify-end gap-1">
      {!SLOTS[line.slot].multi && (
        <NextLink
          href={chooseHref(line.slot, line.product.category)}
          aria-label={`Change ${line.product.name}`}
          className="inline-flex h-9 items-center rounded-lg bg-panel px-3 text-[0.8125rem]/5 font-medium text-fg-muted ring-1 ring-border-strong transition-colors duration-150 ring-inset hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent sm:h-8"
        >
          Change
        </NextLink>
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
        <ProductCell line={line} actions={actions} />
      </td>
      {actions && (
        <td className="py-3 pr-4">
          <Qty row={row} line={line} actions={actions} />
        </td>
      )}
      <td className="py-3 align-middle">
        <LinePrice row={row} line={line} readOnly={!actions} isOwned={isOwned} />
      </td>
      {owned && (
        <td className="py-3 align-middle">
          <span className="flex justify-end pr-2.5">
            <OwnedCheckbox line={line} owned={owned} />
          </span>
        </td>
      )}
      {actions && (
        <td className="py-3 pl-2 align-middle">
          <RowActions line={line} actions={actions} />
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
          <ProductCell line={line} actions={actions} />
        </div>
        <LinePrice row={row} line={line} readOnly={!actions} isOwned={isOwned} />
      </div>
      {actions && (
        <div className="mt-2.5 flex items-center gap-3">
          {meta.maxQty > 1 && <Qty row={row} line={line} actions={actions} />}
          {owned && (
            <Headless.Field className="flex min-h-9 items-center gap-2">
              <OwnedCheckbox line={line} owned={owned} labelled />
              <Headless.Label className="text-[0.8125rem]/5 whitespace-nowrap text-fg-muted select-none">Own it</Headless.Label>
            </Headless.Field>
          )}
          <span className="ml-auto">
            <RowActions line={line} actions={actions} />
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
