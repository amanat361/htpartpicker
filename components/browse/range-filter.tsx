'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { RangeFacet } from '@/lib/catalog'
import { cn } from '@/lib/ui/cn'
import { formatNumber } from '@/lib/ui/format'
import type { RangeValue } from './model'

const thumb = [
  // WebKit
  '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full',
  '[&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-[color-mix(in_oklch,var(--color-accent)_70%,black)] [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:shadow-card',
  '[&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 active:[&::-webkit-slider-thumb]:scale-110',
  // Firefox
  '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border',
  '[&::-moz-range-thumb]:border-[color-mix(in_oklch,var(--color-accent)_70%,black)] [&::-moz-range-thumb]:bg-accent',
  '[&::-moz-range-track]:bg-transparent',
  // Focus ring on the thumb
  'focus-visible:outline-none focus-visible:[&::-webkit-slider-thumb]:outline-2 focus-visible:[&::-webkit-slider-thumb]:outline-offset-2 focus-visible:[&::-webkit-slider-thumb]:outline-accent',
  'focus-visible:[&::-moz-range-thumb]:outline-2 focus-visible:[&::-moz-range-thumb]:outline-offset-2 focus-visible:[&::-moz-range-thumb]:outline-accent',
].join(' ')

function fmt(facet: RangeFacet, n: number): string {
  if (facet.format === 'price') return `$${formatNumber(n, 0)}`
  if (facet.format === 'decimal') return n.toFixed(facet.decimals ?? 1)
  return formatNumber(n, 0) ?? String(n)
}

function clampStep(n: number, facet: RangeFacet, lo: number, hi: number): number {
  const stepped = Math.round(n / facet.step) * facet.step
  const fixed = Number(stepped.toFixed(facet.decimals ?? 4))
  return Math.min(hi, Math.max(lo, fixed))
}

/**
 * Two-handle slider plus min and max inputs for a numeric facet. Dragging updates a local draft
 * and commits after a short pause; the inputs commit on blur or Enter. A handle at the end of the
 * data range means "no limit" on that side, so the URL only carries real limits.
 */
export function RangeFilter({
  facet,
  bounds,
  value,
  onChange,
}: {
  facet: RangeFacet
  /** Data range for the category, snapped to the step. */
  bounds: { min: number; max: number }
  value: RangeValue | undefined
  onChange: (next: RangeValue) => void
}) {
  const id = useId()
  const lo = bounds.min
  const hi = bounds.max
  const ext = { min: value?.min ?? null, max: value?.max ?? null }
  const [draft, setDraft] = useState<{ min: number; max: number }>({ min: ext.min ?? lo, max: ext.max ?? hi })
  const lastSent = useRef<string>(`${ext.min}|${ext.max}`)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Follow outside changes (Clear all, back button) without fighting an in-flight drag.
  const extKey = `${ext.min}|${ext.max}`
  useEffect(() => {
    if (extKey === lastSent.current) return
    lastSent.current = extKey
    setDraft({ min: ext.min ?? lo, max: ext.max ?? hi })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extKey, lo, hi])

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const commit = (next: { min: number; max: number }, delay: number) => {
    if (timer.current) clearTimeout(timer.current)
    const send = () => {
      const out: RangeValue = { min: next.min <= lo ? null : next.min, max: next.max >= hi ? null : next.max }
      lastSent.current = `${out.min}|${out.max}`
      onChange(out)
    }
    if (delay === 0) send()
    else timer.current = setTimeout(send, delay)
  }

  const setMin = (n: number, delay = 180) => {
    const next = { min: Math.min(clampStep(n, facet, lo, hi), draft.max), max: draft.max }
    setDraft(next)
    commit(next, delay)
  }
  const setMax = (n: number, delay = 180) => {
    const next = { min: draft.min, max: Math.max(clampStep(n, facet, lo, hi), draft.min) }
    setDraft(next)
    commit(next, delay)
  }

  const span = hi - lo || 1
  const left = ((draft.min - lo) / span) * 100
  const right = 100 - ((draft.max - lo) / span) * 100
  const single = hi <= lo

  return (
    <div className="pt-1">
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-fg/12" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent"
          style={{ left: `${left}%`, right: `${right}%` }}
        />
        <input
          type="range"
          aria-label={`Minimum ${facet.label.toLowerCase()}`}
          min={lo}
          max={hi}
          step={facet.step}
          value={draft.min}
          disabled={single}
          onChange={(e) => setMin(Number(e.target.value))}
          className={cn('pointer-events-none absolute inset-0 h-5 w-full appearance-none bg-transparent', thumb, draft.min >= hi - facet.step && 'z-10')}
        />
        <input
          type="range"
          aria-label={`Maximum ${facet.label.toLowerCase()}`}
          min={lo}
          max={hi}
          step={facet.step}
          value={draft.max}
          disabled={single}
          onChange={(e) => setMax(Number(e.target.value))}
          className={cn('pointer-events-none absolute inset-0 h-5 w-full appearance-none bg-transparent', thumb)}
        />
      </div>
      <div className="mt-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <NumberBox
          id={`${id}-min`}
          label="Min"
          facet={facet}
          value={draft.min}
          placeholder={fmt(facet, lo)}
          onCommit={(n) => setMin(n ?? lo, 0)}
        />
        <span aria-hidden="true" className="text-fg-subtle">
          –
        </span>
        <NumberBox
          id={`${id}-max`}
          label="Max"
          facet={facet}
          value={draft.max}
          placeholder={fmt(facet, hi)}
          onCommit={(n) => setMax(n ?? hi, 0)}
        />
      </div>
    </div>
  )
}

function NumberBox({
  id,
  label,
  facet,
  value,
  placeholder,
  onCommit,
}: {
  id: string
  label: string
  facet: RangeFacet
  value: number
  placeholder: string
  onCommit: (n: number | null) => void
}) {
  const shown = facet.format === 'decimal' ? value.toFixed(facet.decimals ?? 1) : String(value)
  const [text, setText] = useState(shown)
  const [focused, setFocused] = useState(false)
  // While not editing, mirror the slider.
  const display = focused ? text : shown

  const commit = () => {
    const cleaned = text.replace(/[$,\s]/g, '')
    if (cleaned === '') return onCommit(null)
    const n = Number(cleaned)
    if (Number.isFinite(n)) onCommit(n)
  }

  return (
    <label
      htmlFor={id}
      className="relative flex h-8 items-center rounded-lg border border-border-strong bg-panel pr-2 pl-2 shadow-card focus-within:ring-2 focus-within:ring-accent"
    >
      <span className="sr-only">
        {label} {facet.label.toLowerCase()}
      </span>
      {facet.format === 'price' && <span className="mr-0.5 text-xs text-fg-subtle">$</span>}
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={display}
        placeholder={placeholder}
        onFocus={(e) => {
          setText(shown)
          setFocused(true)
          e.currentTarget.select()
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          setFocused(false)
          commit()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commit()
            e.currentTarget.blur()
          }
        }}
        className="w-full min-w-0 bg-transparent text-sm/5 text-fg tabular-nums outline-none placeholder:text-fg-subtle"
      />
      {facet.unit && <span className="ml-1 shrink-0 text-xs text-fg-subtle">{facet.unit}</span>}
    </label>
  )
}
