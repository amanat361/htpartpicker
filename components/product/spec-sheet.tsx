import { Check, CircleHelp } from 'lucide-react'
import { Tooltip } from '@/components/ui/tooltip'
import { projectorResolution } from '@/lib/catalog/display'
import { cn } from '@/lib/ui/cn'
import { formatHz, formatNumber, formatPrice } from '@/lib/ui/format'
import { SPEC_SECTIONS, type SpecRow, type SpecSection } from './spec-sections'
import type { FullProduct } from './types'

type Specs = Record<string, unknown>

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

function Unit({ children }: { children: React.ReactNode }) {
  return <span className="ml-0.5 text-[0.82em] font-normal text-fg-subtle">{children}</span>
}

/** A number with its unit muted beside it. */
function Value({ n, unit, decimals = 0 }: { n: number; unit?: string; decimals?: number }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {formatNumber(n, decimals)}
      {unit && <Unit>{` ${unit}`}</Unit>}
    </span>
  )
}

function Dims({ specs, keys }: { specs: Specs; keys: readonly string[] }) {
  const values = keys.map((k) => num(specs[k]))
  if (values.every((v) => v === null)) return null
  if (values.some((v) => v === null)) {
    // Partial: label what we have so "9.4 x 40" never reads as width x height when it is width x depth.
    const short = { widthIn: 'W', heightIn: 'H', depthIn: 'D' } as Record<string, string>
    return (
      <span className="tabular-nums">
        {keys.map((k, i) =>
          values[i] === null ? null : (
            <span key={k} className="ml-2 first:ml-0 whitespace-nowrap">
              <span className="text-fg-subtle">{short[k]}</span> {formatNumber(values[i], 1)}
            </span>
          )
        )}
        <Unit>{' in'}</Unit>
      </span>
    )
  }
  return (
    <span className="whitespace-nowrap tabular-nums">
      {values.map((v, i) => (
        <span key={keys[i]}>
          {i > 0 && <span className="px-1 text-fg-subtle">x</span>}
          {formatNumber(v, 1)}
        </span>
      ))}
      <Unit>{' in'}</Unit>
    </span>
  )
}

/** Renders one spec value; null means "Not listed". */
function renderValue(row: SpecRow, specs: Specs): React.ReactNode | null {
  const raw = specs[row.key]
  switch (row.format) {
    case 'int':
    case 'decimal': {
      const n = num(raw)
      return n === null ? null : <Value n={n} unit={row.unit} decimals={row.format === 'int' ? 0 : (row.decimals ?? 2)} />
    }
    case 'text':
    case 'mono': {
      if (row.key === 'nativeResolution') return projectorResolution(specs)
      if (typeof raw !== 'string' || raw.trim() === '') return null
      const text = row.labels?.[raw] ?? raw
      return <span className={cn(row.format === 'mono' && 'font-mono text-[0.95em]')}>{text}</span>
    }
    case 'bool':
      if (typeof raw !== 'boolean') return null
      return raw ? (
        <span className="inline-flex items-center gap-1.5">
          <Check aria-hidden="true" className="size-3.5 text-ok" strokeWidth={2.25} />
          Yes
        </span>
      ) : (
        <span className="text-fg-muted">No</span>
      )
    case 'list': {
      if (!Array.isArray(raw)) return null
      const items = raw.filter((x): x is string => typeof x === 'string' && x.length > 0)
      if (items.length === 0) return row.emptyList === 'unlisted' ? null : <span className="text-fg-muted">None</span>
      return items.join(', ')
    }
    case 'throw': {
      const lo = num(specs.throwRatioMin)
      const hi = num(specs.throwRatioMax)
      if (lo === null && hi === null) return null
      const text =
        lo !== null && hi !== null && Math.abs(hi - lo) > 0.001
          ? `${formatNumber(lo)}–${formatNumber(hi)}`
          : formatNumber(lo ?? hi)
      return (
        <span className="whitespace-nowrap tabular-nums">
          {text}
          <Unit>:1</Unit>
        </span>
      )
    }
    case 'freqRange': {
      const lo = formatHz(num(specs.freqLowHz))
      const hi = formatHz(num(specs.freqHighHz))
      if (!lo && !hi) return null
      if (lo && hi) {
        return (
          <span className="whitespace-nowrap tabular-nums">
            {lo.value}
            <Unit>{` ${lo.unit}`}</Unit>
            <span className="px-1 text-fg-subtle">to</span>
            {hi.value}
            <Unit>{` ${hi.unit}`}</Unit>
          </span>
        )
      }
      const one = (lo ?? hi)!
      return (
        <span className="whitespace-nowrap tabular-nums">
          <span className="text-fg-subtle">{lo ? 'Down to ' : 'Up to '}</span>
          {one.value}
          <Unit>{` ${one.unit}`}</Unit>
        </span>
      )
    }
    case 'powerRange': {
      const lo = num(specs.powerMinW)
      const hi = num(specs.powerMaxW)
      if (lo === null && hi === null) return null
      if (lo !== null && hi !== null && lo > 0) {
        return (
          <span className="whitespace-nowrap tabular-nums">
            {formatNumber(lo, 0)}
            <span className="px-1 text-fg-subtle">to</span>
            {formatNumber(hi, 0)}
            <Unit>{' W'}</Unit>
          </span>
        )
      }
      return (
        <span className="whitespace-nowrap tabular-nums">
          <span className="text-fg-subtle">{hi !== null ? 'Up to ' : 'From '}</span>
          {formatNumber(hi ?? lo, 0)}
          <Unit>{' W'}</Unit>
        </span>
      )
    }
    case 'dims2':
      return <Dims specs={specs} keys={['widthIn', 'heightIn']} />
    case 'dims3':
      return <Dims specs={specs} keys={['widthIn', 'heightIn', 'depthIn']} />
  }
}

function Hint({ label, hint }: { label: string; hint: string }) {
  return (
    <Tooltip content={hint} align="start">
      <button
        type="button"
        aria-label={`About ${label.toLowerCase()}`}
        className="-my-1 inline-flex size-6 items-center justify-center rounded-md text-fg-subtle transition-colors hover:text-fg-muted"
      >
        <CircleHelp aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
      </button>
    </Tooltip>
  )
}

function SpecList({ rows }: { rows: { label: string; hint?: string; value: React.ReactNode | null }[] }) {
  return (
    <dl className="text-sm/6">
      {rows.map((r) => (
        <div
          key={r.label}
          className="flex items-baseline justify-between gap-x-6 border-t border-border py-2 first:border-t-0 first:pt-0"
        >
          <dt className="flex shrink-0 items-center gap-0.5 text-fg-muted">
            {r.label}
            {r.hint && <Hint label={r.label} hint={r.hint} />}
          </dt>
          <dd className="min-w-0 text-right text-pretty text-fg">
            {r.value ?? <span className="text-fg-subtle">Not listed</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="border-b border-border pb-2 text-sm/6 font-semibold text-fg">{title}</h3>
      <div className="pt-2.5">{children}</div>
    </section>
  )
}

/**
 * Every spec, grouped into sections for the category. Flat on the page: section headings with
 * hairline rows, label left, value right. Unknown values read "Not listed".
 */
export function SpecSheet({ product }: { product: FullProduct }) {
  const specs = product.specs as Specs
  const sections: SpecSection[] = SPEC_SECTIONS[product.category]
  const general = [
    { label: 'Brand', value: product.brand },
    { label: 'Model', value: <span className="font-mono text-[0.95em] break-all">{product.model}</span> },
    { label: 'Release year', value: product.releaseYear === null ? null : <span className="tabular-nums">{product.releaseYear}</span> },
    {
      label: 'MSRP',
      value: product.msrp === null ? null : <span className="tabular-nums">{formatPrice(product.msrp, 'whole')}</span>,
    },
  ]
  return (
    <div className="grid gap-x-12 gap-y-9 md:grid-cols-2">
      <Section title="General">
        <SpecList rows={general} />
      </Section>
      {sections.map((s) => (
        <Section key={s.title} title={s.title}>
          <SpecList rows={s.rows.map((r) => ({ label: r.label, hint: r.hint, value: renderValue(r, specs) }))} />
        </Section>
      ))}
    </div>
  )
}
