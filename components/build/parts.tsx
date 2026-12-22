'use client'

/** Small pieces the build list is made of: thumbnail, spec chips, qty stepper, icon button. */
import { Minus, Plus } from 'lucide-react'
import NextLink from 'next/link'
import { ProductImage } from '@/components/browse/product-image'
import { Spec } from '@/components/ui/spec'
import { Tooltip } from '@/components/ui/tooltip'
import { resolveFinish } from '@/lib/catalog/finish'
import { cn } from '@/lib/ui/cn'
import { keySpecs, type LeanProduct } from './model'

/** The product photo tile in the chosen finish, shared with the browse tables (components/browse/product-image). */
export function ProductThumb({
  product,
  finish,
  className,
}: {
  product: Pick<LeanProduct, 'imageUrl' | 'category' | 'name' | 'specs' | 'finishes'>
  finish?: string
  className?: string
}) {
  return <ProductImage src={resolveFinish(product, finish).imageUrl} alt="" category={product.category} specs={product.specs} size="xs" className={className} />
}

export function SpecChips({ product, className }: { product: Pick<LeanProduct, 'category' | 'specs'>; className?: string }) {
  const chips = keySpecs(product)
  if (chips.length === 0) return null
  return (
    <span className={cn('flex flex-wrap gap-x-2 whitespace-nowrap', className)}>
      {chips.map((c, i) => (
        <span
          key={i}
          className="inline-flex h-5 items-center text-xs/5 text-fg-muted not-first:before:mr-2 not-first:before:text-fg-subtle/70 not-first:before:content-['·']"
        >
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

/** Square icon button with a tooltip, for secondary row actions. Quiet until hovered or pressed. */
export function IconButton({
  label,
  onClick,
  href,
  children,
  tone = 'default',
  pressed,
  className,
}: {
  label: string
  onClick?: () => void
  href?: string
  children: React.ReactNode
  tone?: 'default' | 'danger'
  /** A toggle: shows its on state and reports aria-pressed. */
  pressed?: boolean
  className?: string
}) {
  const cls = cn(
    'inline-flex size-9 items-center justify-center rounded-lg text-fg-subtle transition-colors duration-150 sm:size-8',
    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
    tone === 'danger' ? 'hover:bg-err-soft hover:text-err' : 'hover:bg-raised hover:text-fg',
    pressed && 'bg-ok-soft text-ok hover:bg-ok-soft hover:text-ok',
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
        <button type="button" aria-label={label} aria-pressed={pressed} onClick={onClick} className={cls}>
          {children}
        </button>
      )}
    </Tooltip>
  )
}
