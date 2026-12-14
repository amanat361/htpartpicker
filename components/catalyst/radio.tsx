import * as Headless from '@headlessui/react'
import clsx from 'clsx'

export function RadioGroup({
  className,
  ...props
}: { className?: string } & Omit<Headless.RadioGroupProps, 'as' | 'className'>) {
  return (
    <Headless.RadioGroup
      data-slot="control"
      {...props}
      className={clsx(
        className,
        // Basic groups
        'space-y-3 **:data-[slot=label]:font-normal',
        // With descriptions
        'has-data-[slot=description]:space-y-6 has-data-[slot=description]:**:data-[slot=label]:font-medium'
      )}
    />
  )
}

export function RadioField({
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
  'relative isolate flex size-4.75 shrink-0 rounded-full sm:size-4.25',
  // Background color + shadow applied to inset pseudo element
  'before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-panel before:shadow-card',
  // Background color when checked
  'group-data-checked:before:bg-(--radio-checked-bg)',
  // Border
  'border border-fg/28 group-data-checked:border-transparent group-data-hover:group-data-checked:border-transparent group-data-hover:border-fg/45 group-data-checked:bg-(--radio-checked-border)',
  // Inner highlight shadow
  'after:absolute after:inset-0 after:hidden after:rounded-full after:shadow-[inset_0_1px_0_0_oklch(1_0_0/0.18)] group-data-checked:after:block',
  // Indicator color (light mode)
  '[--radio-indicator:transparent] group-data-checked:[--radio-indicator:var(--radio-checked-indicator)] group-data-hover:group-data-checked:[--radio-indicator:var(--radio-checked-indicator)] group-data-hover:[--radio-indicator:var(--color-fg)]/12',
  // Focus ring
  'group-data-focus:outline group-data-focus:outline-2 group-data-focus:outline-offset-2 group-data-focus:outline-accent',
  // Disabled state
  'group-data-disabled:opacity-50',
  'group-data-disabled:border-border group-data-disabled:bg-fg/5 group-data-disabled:[--radio-checked-indicator:var(--color-fg-subtle)] group-data-disabled:before:bg-transparent group-data-disabled:after:hidden',
]

const colors = {
  accent:
    '[--radio-checked-bg:var(--color-accent)] [--radio-checked-border:color-mix(in_oklch,var(--color-accent)_70%,black)] [--radio-checked-indicator:var(--color-accent-fg)]',
  neutral:
    '[--radio-checked-bg:var(--color-fg)] [--radio-checked-border:var(--color-fg)] [--radio-checked-indicator:var(--color-bg)]',
}

type Color = keyof typeof colors

export function Radio({
  color = 'accent',
  className,
  ...props
}: { color?: Color; className?: string } & Omit<Headless.RadioProps, 'as' | 'className' | 'children'>) {
  return (
    <Headless.Radio
      data-slot="control"
      {...props}
      className={clsx(className, 'group inline-flex focus:outline-hidden')}
    >
      <span className={clsx([base, colors[color]])}>
        <span
          className={clsx(
            'size-full rounded-full border-[4.5px] border-transparent bg-(--radio-indicator) bg-clip-padding',
            // Forced colors mode
            'forced-colors:border-[Canvas] forced-colors:group-data-checked:border-[Highlight]'
          )}
        />
      </span>
    </Headless.Radio>
  )
}
