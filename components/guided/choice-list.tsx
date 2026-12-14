'use client'

/**
 * Flat choice rows for the wizard: one inset container, a row per option with
 * a plain icon, a label, one short line, and a radio dot or checkbox on the
 * right. Native inputs, so arrow keys move through a radio group and Space
 * toggles a checkbox.
 */
import { Check, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/ui/cn'

export function ChoiceList({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <fieldset className={cn('overflow-hidden rounded-xl border border-border bg-panel shadow-card', className)}>
      <legend className="sr-only">{label}</legend>
      <div className="divide-y divide-border">{children}</div>
    </fieldset>
  )
}

type RowProps = {
  type: 'radio' | 'checkbox'
  name: string
  checked: boolean
  onChange: (checked: boolean) => void
  icon?: LucideIcon
  title: React.ReactNode
  description?: React.ReactNode
  /** Shown at the right before the indicator ("Recommended"). */
  aside?: React.ReactNode
  /** Revealed under the row while it is checked. */
  children?: React.ReactNode
}

export function ChoiceRow({ type, name, checked, onChange, icon: Icon, title, description, aside, children }: RowProps) {
  return (
    <div className={cn('transition-colors duration-150', checked ? 'bg-accent-soft' : 'hover:bg-raised')}>
      <label className="flex cursor-pointer items-center gap-3 px-4 py-3.5 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent sm:py-3">
        <input
          type={type}
          name={name}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
        {Icon && (
          <Icon
            aria-hidden="true"
            className={cn('size-5 shrink-0', checked ? 'text-accent-ink' : 'text-fg-subtle')}
            strokeWidth={1.75}
          />
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-sm/6 font-medium text-fg">{title}</span>
          {description && <span className="block text-sm/5 text-pretty text-fg-muted">{description}</span>}
        </span>
        {aside && <span className="shrink-0">{aside}</span>}
        <Indicator type={type} checked={checked} />
      </label>
      {checked && children && <div className="px-4 pb-4 sm:pl-12">{children}</div>}
    </div>
  )
}

function Indicator({ type, checked }: { type: 'radio' | 'checkbox'; checked: boolean }) {
  if (type === 'radio') {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'flex size-4.5 shrink-0 items-center justify-center rounded-full border transition-colors duration-150',
          checked ? 'border-accent bg-accent' : 'border-border-strong bg-bg'
        )}
      >
        {checked && <span className="size-1.5 rounded-full bg-accent-fg" />}
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-4.5 shrink-0 items-center justify-center rounded-[5px] border transition-colors duration-150',
        checked ? 'border-accent bg-accent text-accent-fg' : 'border-border-strong bg-bg'
      )}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  )
}
