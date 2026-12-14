import * as Headless from '@headlessui/react'
import clsx from 'clsx'
import type React from 'react'

export function CheckboxGroup({ className, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  return (
    <div
      data-slot="control"
      {...props}
      className={clsx(
        className,
        // Basic groups
        'space-y-3',
        // With descriptions
        'has-data-[slot=description]:space-y-6 has-data-[slot=description]:**:data-[slot=label]:font-medium'
      )}
    />
  )
}

export function CheckboxField({
  className,
  ...props
}: { className?: string } & Omit<Headless.FieldProps, 'as' | 'className'>) {
  return (
    <Headless.Field
      data-slot="field"
      {...props}
      className={clsx(
        className,
        // Base layout
        'grid grid-cols-[1.125rem_1fr] gap-x-4 gap-y-1 sm:grid-cols-[1rem_1fr]',
        // Control layout
        '*:data-[slot=control]:col-start-1 *:data-[slot=control]:row-start-1 *:data-[slot=control]:mt-0.75 sm:*:data-[slot=control]:mt-1',
        // Label layout
        '*:data-[slot=label]:col-start-2 *:data-[slot=label]:row-start-1',
        // Description layout
        '*:data-[slot=description]:col-start-2 *:data-[slot=description]:row-start-2',
        // With description
        'has-data-[slot=description]:**:data-[slot=label]:font-medium'
      )}
    />
  )
}

const base = [
  // Basic layout
  'relative isolate flex size-4.5 items-center justify-center rounded-[0.3125rem] sm:size-4',
  // Background color + shadow applied to inset pseudo element
  'before:absolute before:inset-0 before:-z-10 before:rounded-[calc(0.3125rem-1px)] before:bg-panel before:shadow-card',
  // Background color when checked or indeterminate
  'group-data-checked:before:bg-(--checkbox-checked-bg) group-data-indeterminate:before:bg-(--checkbox-checked-bg)',
  // Border
  'border border-fg/28 group-data-checked:border-transparent group-data-indeterminate:border-transparent group-data-hover:group-data-checked:border-transparent group-data-hover:group-data-indeterminate:border-transparent group-data-hover:border-fg/45 group-data-checked:bg-(--checkbox-checked-border) group-data-indeterminate:bg-(--checkbox-checked-border)',
  // Inner highlight shadow
  'after:absolute after:inset-0 after:hidden after:rounded-[calc(0.3125rem-1px)] after:shadow-[inset_0_1px_0_0_oklch(1_0_0/0.18)] group-data-checked:after:block group-data-indeterminate:after:block',
  // Focus ring
  'group-data-focus:outline-2 group-data-focus:outline-offset-2 group-data-focus:outline-accent',
  // Disabled state
  'group-data-disabled:opacity-50',
  'group-data-disabled:border-border group-data-disabled:bg-fg/5 group-data-disabled:[--checkbox-check:var(--color-fg-subtle)] group-data-disabled:before:bg-transparent group-data-disabled:after:hidden',
  // Forced colors mode
  'forced-colors:[--checkbox-check:HighlightText] forced-colors:[--checkbox-checked-bg:Highlight] forced-colors:group-data-disabled:[--checkbox-check:Highlight]',
]

const colors = {
  accent:
    '[--checkbox-check:var(--color-accent-fg)] [--checkbox-checked-bg:var(--color-accent)] [--checkbox-checked-border:color-mix(in_oklch,var(--color-accent)_70%,black)]',
  neutral:
    '[--checkbox-check:var(--color-bg)] [--checkbox-checked-bg:var(--color-fg)] [--checkbox-checked-border:var(--color-fg)]',
}

type Color = keyof typeof colors

export function Checkbox({
  color = 'accent',
  className,
  ...props
}: {
  color?: Color
  className?: string
} & Omit<Headless.CheckboxProps, 'as' | 'className'>) {
  return (
    <Headless.Checkbox
      data-slot="control"
      {...props}
      className={clsx(className, 'group inline-flex focus:outline-hidden')}
    >
      <span className={clsx([base, colors[color]])}>
        <svg
          className="size-4 stroke-(--checkbox-check) opacity-0 group-data-checked:opacity-100 group-data-indeterminate:opacity-100 sm:h-3.5 sm:w-3.5"
          viewBox="0 0 14 14"
          fill="none"
        >
          {/* Checkmark icon */}
          <path
            className="opacity-100 group-data-indeterminate:opacity-0"
            d="M3 8L6 11L11 3.5"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Indeterminate icon */}
          <path
            className="opacity-0 group-data-indeterminate:opacity-100"
            d="M3 7H11"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </Headless.Checkbox>
  )
}
