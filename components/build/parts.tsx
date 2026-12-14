'use client'

/** Small pieces the build list is made of: thumbnail, spec chips, qty stepper, icon button. */
import { Minus, Plus } from 'lucide-react'
import NextLink from 'next/link'
import { ProductImage } from '@/components/browse/product-image'
import { Spec } from '@/components/ui/spec'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/ui/cn'
import { keySpecs, type LeanProduct } from './model'

/** The product photo tile, shared with the browse tables (components/browse/product-image). */
export function ProductThumb({
  product,
  className,
}: {
  product: Pick<LeanProduct, 'imageUrl' | 'category' | 'name' | 'specs'>
  className?: string
}) {
  return <ProductImage src={product.imageUrl} alt="" category={product.category} specs={product.specs} size="xs" className={className} />
}

export function SpecChips({ product, className }: { product: Pick<LeanProduct, 'category' | 'specs'>; className?: string }) {
  const chips = keySpecs(product)
  if (chips.length === 0) return null
  return (
    <span className={cn('flex flex-wrap gap-1', className)}>
      {chips.map((c, i) => (
        <span key={i} className="inline-flex h-5 items-center rounded bg-fg/6 px-1.5 text-xs/5 text-fg-muted">
          {/* Inch marks hug the number (65"), other units get the thin space (120 Hz). */}
          <Spec value={c.value} unit={c.unit} unitClassName={c.unit === '"' ? 'ml-0 text-[1em] text-fg-muted' : undefined} />
        </span>
      ))}
    </span>
  )
}

export function QtyStepper({
  value,
  min = 1,
  max,
  onChange,
  label,
  partName,
  disabled,
}: {
  value: number
  min?: number
  max: number
  onChange: (next: number) => void
  /** Accessible name, naming the part: "Klipsch RP-600M II quantity, Front L/R". */
  label: string
  /** The part, for the button names ("Fewer Klipsch RP-600M II"). */
  partName?: string
  disabled?: boolean
}) {
  const btn =
    'inline-flex size-7 items-center justify-center text-fg-muted transition-colors hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-35 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-accent rounded-[5px]'
  return (
    <span
      role="group"
      aria-label={label}
      className="inline-flex h-8 items-center rounded-md border border-border-strong bg-panel p-px shadow-card"
      onKeyDown={(e) => {
        if (disabled) return
        if ((e.key === 'ArrowUp' || e.key === 'ArrowRight') && value < max) {
          e.preventDefault()
          onChange(value + 1)
        } else if ((e.key === 'ArrowDown' || e.key === 'ArrowLeft') && value > min) {
          e.preventDefault()
          onChange(value - 1)
        }
      }}
    >
      <button
        type="button"
        className={btn}
        aria-label={partName ? `Decrease ${partName} quantity` : 'Decrease quantity'}
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus aria-hidden="true" className="size-3.5" strokeWidth={2} />
      </button>
      <output aria-live="polite" className="w-7 text-center text-sm font-medium tabular-nums text-fg">
        {value}
      </output>
      <button
        type="button"
        className={btn}
        aria-label={partName ? `Increase ${partName} quantity` : 'Increase quantity'}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus aria-hidden="true" className="size-3.5" strokeWidth={2} />
      </button>
    </span>
  )
}

/** Square icon button with a tooltip, for secondary row actions. */
export function IconButton({
  label,
  onClick,
  href,
  children,
  tone = 'default',
  className,
}: {
  label: string
  onClick?: () => void
  href?: string
  children: React.ReactNode
  tone?: 'default' | 'danger'
  className?: string
}) {
  const cls = cn(
    'inline-flex size-8 items-center justify-center rounded-md border border-border bg-panel text-fg-subtle shadow-card transition-colors duration-150',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    tone === 'danger' ? 'hover:border-err/40 hover:text-err' : 'hover:border-border-strong hover:text-fg',
    '*:size-4',
    className
  )
  return (
    <Tooltip content={label}>
      {href ? (
        <NextLink href={href} aria-label={label} className={cls}>
          {children}
        </NextLink>
      ) : (
        <button type="button" aria-label={label} onClick={onClick} className={cls}>
          {children}
        </button>
      )}
    </Tooltip>
  )
}
