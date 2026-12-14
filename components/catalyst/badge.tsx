import * as Headless from '@headlessui/react'
import clsx from 'clsx'
import React, { forwardRef } from 'react'
import { TouchTarget } from './button'
import { Link } from './link'

const colors = {
  neutral: 'bg-fg/7 text-fg-muted group-data-hover:bg-fg/12',
  accent: 'bg-accent-soft text-accent-ink group-data-hover:bg-accent/22',
  ok: 'bg-ok-soft text-ok group-data-hover:bg-ok/22',
  warn: 'bg-warn-soft text-warn group-data-hover:bg-warn/24',
  err: 'bg-err-soft text-err group-data-hover:bg-err/22',
  info: 'bg-info-soft text-info group-data-hover:bg-info/22',
}

export type BadgeColor = keyof typeof colors

type BadgeProps = { color?: BadgeColor }

export function Badge({ color = 'neutral', className, ...props }: BadgeProps & React.ComponentPropsWithoutRef<'span'>) {
  return (
    <span
      {...props}
      className={clsx(
        className,
        'inline-flex items-center gap-x-1.5 rounded-md px-1.5 py-0.5 text-sm/5 font-medium whitespace-nowrap sm:text-xs/5 forced-colors:outline',
        '*:data-[slot=icon]:size-3.5 *:data-[slot=icon]:shrink-0',
        colors[color]
      )}
    />
  )
}

export const BadgeButton = forwardRef(function BadgeButton(
  {
    color = 'neutral',
    className,
    children,
    ...props
  }: BadgeProps & { className?: string; children: React.ReactNode } & (
      | ({ href?: never } & Omit<Headless.ButtonProps, 'as' | 'className'>)
      | ({ href: string } & Omit<React.ComponentPropsWithoutRef<typeof Link>, 'className'>)
    ),
  ref: React.ForwardedRef<HTMLElement>
) {
  let classes = clsx(
    className,
    'group relative inline-flex rounded-md focus:not-data-focus:outline-hidden data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-accent'
  )

  return typeof props.href === 'string' ? (
    <Link {...props} className={classes} ref={ref as React.ForwardedRef<HTMLAnchorElement>}>
      <TouchTarget>
        <Badge color={color}>{children}</Badge>
      </TouchTarget>
    </Link>
  ) : (
    <Headless.Button {...props} className={classes} ref={ref}>
      <TouchTarget>
        <Badge color={color}>{children}</Badge>
      </TouchTarget>
    </Headless.Button>
  )
})
