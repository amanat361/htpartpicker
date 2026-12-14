'use client'

/**
 * Planner inputs: a feet + inches (or meters) length field, a whole-number
 * field, a two- or three-way segmented control and the screen size slider.
 * Fields keep the person's typed text and report a parsed value as they type;
 * an unparseable value is reported as NaN so the page can flag it and keep
 * drawing the last good room.
 */
import * as Headless from '@headlessui/react'
import { useEffect, useId, useRef, useState } from 'react'
import { Input } from '@/components/catalyst/input'
import { cn } from '@/lib/ui/cn'
import { ftToM, joinFeet, parseMeters, splitFeet, type UnitSystem } from '@/lib/planner/units'

// ---------------------------------------------------------------------------
// Field shell
// ---------------------------------------------------------------------------

export function FieldShell({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string
  htmlFor?: string
  error?: string
  hint?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={htmlFor} className="block text-sm/5 font-medium text-fg">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p className="mt-1.5 text-xs/4 text-err" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs/4 text-fg-subtle">{hint}</p>
      ) : null}
    </div>
  )
}

/** A Catalyst input with a unit suffix inside its right edge. */
function SuffixInput({
  suffix,
  className,
  ...props
}: { suffix: string; className?: string } & Omit<React.ComponentProps<typeof Input>, 'className'>) {
  return (
    <span className={cn('relative block min-w-0', className)}>
      <Input {...props} className="[&_input]:pr-9 [&_input]:tabular-nums sm:[&_input]:pr-8" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-3 z-10 flex items-center text-sm/5 text-fg-subtle sm:right-2.5 sm:text-xs/4"
      >
        {suffix}
      </span>
    </span>
  )
}

// ---------------------------------------------------------------------------
// Length
// ---------------------------------------------------------------------------

function draftsFor(ft: number, units: UnitSystem): [string, string] {
  if (!Number.isFinite(ft)) return ['', '']
  if (units === 'metric') return [String(Math.round(ftToM(ft) * 100) / 100), '']
  const { feet, inches } = splitFeet(ft)
  return [String(feet), inches === 0 ? '0' : String(inches)]
}

/**
 * Feet and inches side by side, or one meters field. Remount it (key) when
 * the unit system changes.
 */
export function LengthField({
  label,
  valueFt,
  onChange,
  units,
  error,
  hint,
}: {
  label: string
  valueFt: number
  onChange: (ft: number) => void
  units: UnitSystem
  error?: string
  hint?: React.ReactNode
}) {
  const id = useId()
  const [drafts, setDrafts] = useState<[string, string]>(() => draftsFor(valueFt, units))
  const emitted = useRef(valueFt)

  // Follow outside changes (a saved room loading, a reset), not our own echoes.
  useEffect(() => {
    const same = Number.isNaN(valueFt) ? Number.isNaN(emitted.current) : Math.abs(valueFt - emitted.current) < 1e-6
    if (!same) {
      emitted.current = valueFt
      setDrafts(draftsFor(valueFt, units))
    }
  }, [valueFt, units])

  const emit = (a: string, b: string) => {
    setDrafts([a, b])
    const ft = units === 'metric' ? parseMeters(a) : joinFeet(a, b)
    const value = ft === null ? Number.NaN : ft
    emitted.current = value
    onChange(value)
  }

  const invalid = Boolean(error)
  return (
    <FieldShell label={label} htmlFor={id} error={error} hint={hint}>
      {units === 'metric' ? (
        <SuffixInput
          id={id}
          suffix="m"
          inputMode="decimal"
          autoComplete="off"
          value={drafts[0]}
          invalid={invalid}
          onChange={(e) => emit(e.target.value, '')}
        />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <SuffixInput
            id={id}
            suffix="ft"
            inputMode="numeric"
            autoComplete="off"
            aria-label={`${label}, feet`}
            value={drafts[0]}
            invalid={invalid}
            onChange={(e) => emit(e.target.value, drafts[1])}
          />
          <SuffixInput
            suffix="in"
            inputMode="decimal"
            autoComplete="off"
            aria-label={`${label}, inches`}
            value={drafts[1]}
            invalid={invalid}
            onChange={(e) => emit(drafts[0], e.target.value)}
          />
        </div>
      )}
    </FieldShell>
  )
}

// ---------------------------------------------------------------------------
// Whole numbers
// ---------------------------------------------------------------------------

export function CountField({
  label,
  value,
  onChange,
  min,
  max,
  suffix,
  error,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  min: number
  max: number
  suffix?: string
  error?: string
}) {
  const id = useId()
  const [draft, setDraft] = useState(() => (Number.isFinite(value) ? String(value) : ''))
  const emitted = useRef(value)
  useEffect(() => {
    const same = Number.isNaN(value) ? Number.isNaN(emitted.current) : value === emitted.current
    if (!same) {
      emitted.current = value
      setDraft(Number.isFinite(value) ? String(value) : '')
    }
  }, [value])

  const emit = (text: string) => {
    setDraft(text)
    const t = text.trim()
    const n = t === '' ? Number.NaN : Number(t)
    emitted.current = n
    onChange(n)
  }
  const step = (d: number) => {
    const base = Number.isFinite(value) ? value : min
    emit(String(Math.min(Math.max(Math.round(base) + d, min), max)))
  }

  return (
    <FieldShell label={label} htmlFor={id} error={error}>
      <SuffixInput
        id={id}
        suffix={suffix ?? ''}
        inputMode="numeric"
        autoComplete="off"
        value={draft}
        invalid={Boolean(error)}
        onChange={(e) => emit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            step(1)
          } else if (e.key === 'ArrowDown') {
            e.preventDefault()
            step(-1)
          }
        }}
      />
    </FieldShell>
  )
}

// ---------------------------------------------------------------------------
// Segmented control
// ---------------------------------------------------------------------------

export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  hideLabel,
  className,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  options: readonly { value: T; label: string }[]
  hideLabel?: boolean
  className?: string
}) {
  return (
    <Headless.RadioGroup value={value} onChange={onChange} aria-label={hideLabel ? label : undefined} className={cn('min-w-0', className)}>
      {!hideLabel && <Headless.Label className="block text-sm/5 font-medium text-fg">{label}</Headless.Label>}
      <div
        className={cn(
          'relative flex rounded-lg border border-border-strong bg-panel p-0.5 shadow-card',
          !hideLabel && 'mt-1.5'
        )}
      >
        {options.map((o) => (
          <Headless.Radio
            key={o.value}
            value={o.value}
            className={cn(
              'relative flex min-h-10 flex-1 cursor-default items-center justify-center rounded-md px-3 text-sm/5 font-medium whitespace-nowrap transition-colors duration-150 select-none sm:min-h-8',
              'text-fg-muted data-hover:text-fg',
              'data-checked:bg-raised data-checked:text-fg data-checked:shadow-card data-checked:ring-1 data-checked:ring-border-strong',
              'focus:outline-hidden data-focus:outline-2 data-focus:outline-offset-1 data-focus:outline-accent'
            )}
          >
            {o.label}
          </Headless.Radio>
        ))}
      </div>
    </Headless.RadioGroup>
  )
}

// ---------------------------------------------------------------------------
// Screen size
// ---------------------------------------------------------------------------

export function SizeField({
  value,
  onChange,
  min,
  max,
  hint,
}: {
  value: number
  onChange: (n: number) => void
  min: number
  max: number
  hint?: React.ReactNode
}) {
  const id = useId()
  const [draft, setDraft] = useState(String(value))
  const emitted = useRef(value)
  useEffect(() => {
    if (value !== emitted.current) {
      emitted.current = value
      setDraft(String(value))
    }
  }, [value])

  const commit = (n: number) => {
    const v = Math.min(Math.max(Math.round(n), min), max)
    emitted.current = v
    setDraft(String(v))
    onChange(v)
  }

  return (
    <FieldShell label="Screen size" htmlFor={id} hint={hint}>
      <div className="flex items-center gap-3">
        <input
          type="range"
          aria-label="Screen size slider"
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(e) => commit(Number(e.target.value))}
          className="h-6 min-w-0 flex-1 cursor-pointer accent-accent"
        />
        <SuffixInput
          id={id}
          suffix="in"
          inputMode="numeric"
          autoComplete="off"
          className="w-24 shrink-0"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            const n = Number(e.target.value)
            if (e.target.value.trim() !== '' && Number.isFinite(n) && n >= min && n <= max) {
              emitted.current = Math.round(n)
              onChange(Math.round(n))
            }
          }}
          onBlur={() => {
            const n = Number(draft)
            commit(Number.isFinite(n) && draft.trim() !== '' ? n : value)
          }}
        />
      </div>
    </FieldShell>
  )
}
