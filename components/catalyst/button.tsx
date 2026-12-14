import * as Headless from '@headlessui/react'
import clsx from 'clsx'
import React, { forwardRef } from 'react'
import { Link } from './link'

const styles = {
  base: [
    // Base
    'relative isolate inline-flex items-baseline justify-center gap-x-2 rounded-lg border text-base/6 font-semibold whitespace-nowrap',
    // Sizing
    'px-[calc(--spacing(3.5)-1px)] py-[calc(--spacing(2.5)-1px)] sm:px-[calc(--spacing(3)-1px)] sm:py-[calc(--spacing(1.5)-1px)] sm:text-sm/6',
    // Motion
    'transition-[background-color,border-color,color,box-shadow,scale] duration-150 ease-out data-active:scale-[0.98]',
    // Focus
    'focus:not-data-focus:outline-hidden data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-accent',
    // Disabled
    'data-disabled:opacity-50 data-disabled:data-active:scale-100',
    // Icon
    '*:data-[slot=icon]:-mx-0.5 *:data-[slot=icon]:my-0.5 *:data-[slot=icon]:size-5 *:data-[slot=icon]:shrink-0 *:data-[slot=icon]:self-center *:data-[slot=icon]:text-(--btn-icon) sm:*:data-[slot=icon]:my-1 sm:*:data-[slot=icon]:size-4 forced-colors:[--btn-icon:ButtonText] forced-colors:data-hover:[--btn-icon:ButtonText]',
  ],
  solid: [
    'border-(color:--btn-border) bg-(--btn-bg) text-(--btn-fg) shadow-card',
    // Inner highlight
    'after:pointer-events-none after:absolute after:inset-0 after:-z-10 after:rounded-[calc(var(--radius-lg)-1px)] after:shadow-[inset_0_1px_0_0_oklch(1_0_0/0.16)]',
    'data-hover:bg-(--btn-bg-hover) data-active:bg-(--btn-bg-hover)',
    'data-disabled:shadow-none',
  ],
  outline: [
    'border-border-strong bg-panel text-fg shadow-card data-active:bg-raised data-hover:bg-raised data-hover:border-border-strong',
    '[--btn-icon:var(--color-fg-subtle)] data-active:[--btn-icon:var(--color-fg-muted)] data-hover:[--btn-icon:var(--color-fg-muted)]',
  ],
  plain: [
    'border-transparent text-fg data-active:bg-raised data-hover:bg-raised',
    '[--btn-icon:var(--color-fg-subtle)] data-active:[--btn-icon:var(--color-fg-muted)] data-hover:[--btn-icon:var(--color-fg-muted)]',
  ],
  colors: {
    /** The one primary action on a surface. */
    accent: [
      '[--btn-bg:var(--color-accent)] [--btn-bg-hover:var(--color-accent-hover)] [--btn-fg:var(--color-accent-fg)] [--btn-border:color-mix(in_oklch,var(--color-accent)_70%,black)]',
      '[--btn-icon:color-mix(in_oklch,var(--color-accent-fg)_75%,transparent)]',
    ],
    /** A strong but non-primary solid button. */
    neutral: [
      '[--btn-bg:var(--color-fg)] [--btn-bg-hover:color-mix(in_oklch,var(--color-fg)_88%,var(--color-bg))] [--btn-fg:var(--color-bg)] [--btn-border:var(--color-fg)]',
      '[--btn-icon:color-mix(in_oklch,var(--color-bg)_70%,transparent)]',
    ],
    /** Destructive. */
    err: [
      '[--btn-bg:var(--color-err)] [--btn-bg-hover:color-mix(in_oklch,var(--color-err)_88%,black)] [--btn-fg:var(--color-bg)] [--btn-border:color-mix(in_oklch,var(--color-err)_75%,black)]',
      '[--btn-icon:color-mix(in_oklch,var(--color-bg)_75%,transparent)]',
    ],
  },
}

export type ButtonColor = keyof typeof styles.colors

type ButtonProps = (
  | { color?: ButtonColor; outline?: never; plain?: never }
  | { color?: never; outline: true; plain?: never }
  | { color?: never; outline?: never; plain: true }
) & { className?: string; children: React.ReactNode } & (
    | ({ href?: never } & Omit<Headless.ButtonProps, 'as' | 'className'>)
    | ({ href: string } & Omit<React.ComponentPropsWithoutRef<typeof Link>, 'className'>)
  )

export const Button = forwardRef(function Button(
  { color, outline, plain, className, children, ...props }: ButtonProps,
  ref: React.ForwardedRef<HTMLElement>
) {
  let classes = clsx(
    className,
    styles.base,
    outline ? styles.outline : plain ? styles.plain : clsx(styles.solid, styles.colors[color ?? 'accent'])
  )

  return typeof props.href === 'string' ? (
    <Link {...props} className={classes} ref={ref as React.ForwardedRef<HTMLAnchorElement>}>
      <TouchTarget>{children}</TouchTarget>
    </Link>
  ) : (
    <Headless.Button {...props} className={clsx(classes, 'cursor-default')} ref={ref}>
      <TouchTarget>{children}</TouchTarget>
    </Headless.Button>
  )
})

/**
 * Expand the hit area to at least 44×44px on touch devices
 */
export function TouchTarget({ children }: { children: React.ReactNode }) {
  return (
    <>
      <span
        className="absolute top-1/2 left-1/2 size-[max(100%,2.75rem)] -translate-x-1/2 -translate-y-1/2 pointer-fine:hidden"
        aria-hidden="true"
      />
      {children}
    </>
  )
}
