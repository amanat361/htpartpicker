'use client'

import { Plus, X } from 'lucide-react'
import { useId, useState } from 'react'
import { Input } from '@/components/catalyst/input'
import { Select } from '@/components/catalyst/select'
import { cn } from '@/lib/ui/cn'
import type { SpecDraftValue, SpecField } from './spec-fields'

/**
 * Inputs for the admin editor. Each field renders its label, the control and its error, and
 * carries an id (`field-<path>`) so the error summary can jump to it.
 */
export function fieldId(path: string) {
  return `field-${path.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}

export function FieldShell({
  path,
  label,
  unit,
  hint,
  error,
  required,
  className,
  children,
}: {
  path: string
  label: string
  unit?: string
  hint?: string
  error?: string
  required?: boolean
  className?: string
  children: (props: { id: string; describedBy: string | undefined; invalid: boolean }) => React.ReactNode
}) {
  const id = fieldId(path)
  const hintId = `${id}-hint`
  const errId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className="flex items-baseline gap-1.5 text-sm/6 font-medium text-fg">
        <span className="truncate">{label}</span>
        {unit && <span className="shrink-0 text-xs font-normal text-fg-subtle">{unit}</span>}
        {required && (
          <span className="shrink-0 text-xs font-normal text-fg-subtle" aria-hidden="true">
            required
          </span>
        )}
      </label>
      {hint && (
        <p id={hintId} className="text-xs/5 text-fg-subtle">
          {hint}
        </p>
      )}
      <div className="mt-1.5">{children({ id, describedBy, invalid: !!error })}</div>
      {error && (
        <p id={errId} className="mt-1.5 text-sm/5 text-err">
          {error}
        </p>
      )}
    </div>
  )
}

/** Yes / No / Unknown as one segmented control (Unknown only when null is allowed). */
export function TriState({
  id,
  value,
  nullable,
  onChange,
  describedBy,
}: {
  id: string
  value: boolean | null
  nullable: boolean
  onChange: (v: boolean | null) => void
  describedBy?: string
}) {
  const options: { v: boolean | null; label: string }[] = [
    { v: true, label: 'Yes' },
    { v: false, label: 'No' },
    ...(nullable ? [{ v: null, label: 'Unknown' }] : []),
  ]
  const name = useId()
  return (
    <div
      id={id}
      role="radiogroup"
      aria-describedby={describedBy}
      className="inline-flex rounded-lg bg-panel p-0.5 shadow-card ring-1 ring-border-strong"
    >
      {options.map((o) => {
        const selected = value === o.v
        return (
          <label
            key={String(o.v)}
            className={cn(
              'relative cursor-pointer rounded-md px-3 py-1.5 text-sm/5 transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-accent sm:py-1',
              selected ? 'bg-raised font-medium text-fg shadow-card ring-1 ring-border-strong' : 'text-fg-muted hover:text-fg'
            )}
          >
            <input
              type="radio"
              name={name}
              checked={selected}
              onChange={() => onChange(o.v)}
              className="sr-only"
            />
            {o.label}
          </label>
        )
      })}
    </div>
  )
}

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'rounded-md px-2.5 py-1 text-sm/5 ring-1 transition-colors duration-150',
        pressed ? 'bg-accent-soft font-medium text-accent-ink ring-accent/40' : 'bg-panel text-fg-muted ring-border-strong hover:text-fg'
      )}
    >
      {children}
    </button>
  )
}

/** Toggle chips for a list of enum values. null = unknown, [] = none. */
export function EnumListInput({
  id,
  value,
  options,
  nullable,
  onChange,
}: {
  id: string
  value: string[] | null
  options: string[]
  nullable: boolean
  onChange: (v: string[] | null) => void
}) {
  return (
    <div id={id} className="flex flex-wrap items-center gap-1.5">
      {options.map((o) => {
        const on = value?.includes(o) ?? false
        return (
          <Chip
            key={o}
            pressed={on}
            onClick={() => {
              const base = value ?? []
              // Keep the schema's order so saved lists read the same everywhere.
              const next = on ? base.filter((x) => x !== o) : options.filter((x) => x === o || base.includes(x))
              onChange(next)
            }}
          >
            {o}
          </Chip>
        )
      })}
      {nullable && (
        <Chip pressed={value === null} onClick={() => onChange(value === null ? [] : null)}>
          Unknown
        </Chip>
      )}
      <span className="text-xs/5 text-fg-subtle">{value === null ? '' : value.length === 0 ? 'Saved as none' : ''}</span>
    </div>
  )
}

/** Free-text tags (streaming services, finishes). Enter or comma adds one. */
export function TextListInput({
  id,
  value,
  nullable,
  onChange,
  placeholder = 'Add and press Enter',
}: {
  id: string
  value: string[] | null
  nullable: boolean
  onChange: (v: string[] | null) => void
  placeholder?: string
}) {
  const [text, setText] = useState('')
  const list = value ?? []
  const add = () => {
    const parts = text
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !list.includes(s))
    if (parts.length > 0) onChange([...list, ...parts])
    setText('')
  }
  return (
    <div>
      {list.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {list.map((item) => (
            <li key={item} className="inline-flex items-center gap-1 rounded-md bg-fg/7 py-0.5 pr-0.5 pl-2 text-sm/6 text-fg">
              {item}
              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() => onChange(list.filter((x) => x !== item))}
                className="inline-flex size-6 items-center justify-center rounded text-fg-subtle hover:text-fg"
              >
                <X aria-hidden="true" className="size-3.5" strokeWidth={2} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-2">
        <Input
          id={id}
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              add()
            }
          }}
          onBlur={add}
        />
        {nullable && (
          <Chip pressed={value === null} onClick={() => onChange(value === null ? [] : null)}>
            Unknown
          </Chip>
        )}
      </div>
    </div>
  )
}

/** One generated spec input. */
export function SpecInput({
  field,
  value,
  error,
  onChange,
}: {
  field: SpecField
  value: SpecDraftValue
  error?: string
  onChange: (v: SpecDraftValue) => void
}) {
  const path = `specs.${field.key}`
  const wide = field.kind === 'enumList' || field.kind === 'textList'
  return (
    <FieldShell
      path={path}
      label={field.label}
      unit={field.unit}
      hint={field.hint}
      error={error}
      required={!field.nullable}
      className={wide ? 'sm:col-span-2' : undefined}
    >
      {({ id, describedBy, invalid }) => {
        switch (field.kind) {
          case 'number':
            return (
              <Input
                id={id}
                aria-describedby={describedBy}
                invalid={invalid}
                inputMode={field.integer ? 'numeric' : 'decimal'}
                autoComplete="off"
                className="font-mono"
                placeholder={field.nullable ? 'Unknown' : undefined}
                value={typeof value === 'string' ? value : ''}
                onChange={(e) => onChange(e.target.value)}
              />
            )
          case 'text':
            return (
              <Input
                id={id}
                aria-describedby={describedBy}
                invalid={invalid}
                autoComplete="off"
                placeholder={field.pattern ? '5.1.2' : field.nullable ? 'Unknown' : undefined}
                className={field.pattern ? 'font-mono' : undefined}
                value={typeof value === 'string' ? value : ''}
                onChange={(e) => onChange(e.target.value)}
              />
            )
          case 'enum':
            return (
              <Select
                id={id}
                aria-describedby={describedBy}
                invalid={invalid}
                value={typeof value === 'string' ? value : ''}
                onChange={(e) => onChange(e.target.value)}
              >
                <option value="">{field.nullable ? 'Unknown' : 'Choose'}</option>
                {field.options.map((o) => (
                  <option key={o} value={o}>
                    {field.optionLabels[o] ?? o}
                  </option>
                ))}
              </Select>
            )
          case 'boolean':
            return (
              <TriState
                id={id}
                describedBy={describedBy}
                value={typeof value === 'boolean' ? value : null}
                nullable={field.nullable}
                onChange={onChange}
              />
            )
          case 'enumList':
            return (
              <EnumListInput
                id={id}
                value={Array.isArray(value) ? value : null}
                options={field.options}
                nullable={field.nullable}
                onChange={onChange}
              />
            )
          case 'textList':
            return <TextListInput id={id} value={Array.isArray(value) ? value : null} nullable={field.nullable} onChange={onChange} />
        }
      }}
    </FieldShell>
  )
}

/** A list of short lines (highlights) with add and remove. */
export function LinesInput({
  id,
  value,
  max,
  errors,
  onChange,
}: {
  id: string
  value: string[]
  max: number
  errors: (i: number) => string | undefined
  onChange: (v: string[]) => void
}) {
  return (
    <div id={id} className="space-y-2">
      {value.map((line, i) => (
        <div key={i}>
          <div className="flex items-center gap-2">
            <span className="w-4 shrink-0 text-right text-xs text-fg-subtle tabular-nums">{i + 1}</span>
            <Input
              aria-label={`Highlight ${i + 1}`}
              value={line}
              invalid={!!errors(i)}
              onChange={(e) => onChange(value.map((x, n) => (n === i ? e.target.value : x)))}
            />
            <button
              type="button"
              aria-label={`Remove highlight ${i + 1}`}
              onClick={() => onChange(value.filter((_, n) => n !== i))}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-panel text-fg-subtle shadow-card hover:bg-raised hover:text-fg sm:size-8"
            >
              <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
          </div>
          {errors(i) && <p className="mt-1 ml-6 text-sm/5 text-err">{errors(i)}</p>}
        </div>
      ))}
      {value.length < max && (
        <button
          type="button"
          onClick={() => onChange([...value, ''])}
          className="inline-flex items-center gap-1.5 rounded-md py-1 text-sm/6 font-medium text-accent-ink hover:text-fg"
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
          Add highlight
        </button>
      )}
    </div>
  )
}
