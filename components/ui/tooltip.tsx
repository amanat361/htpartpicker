'use client'

import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/lib/ui/cn'

type Side = 'top' | 'bottom'
type Align = 'center' | 'start' | 'end'

const OPEN_DELAY = 350
const SKIP_DELAY_WINDOW = 400
let lastClosedAt = 0

/**
 * A small label for an icon-only control or a dense value. Opens on hover after a short delay
 * (instant when moving between tooltips) and on keyboard focus; closes on Esc, blur or leave.
 * The trigger must be a single element that accepts ref-less props (onFocus, aria-describedby...).
 */
export function Tooltip({
  content,
  side = 'top',
  align = 'center',
  className,
  children,
}: {
  content: React.ReactNode
  side?: Side
  align?: Align
  className?: string
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clear = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  const show = useCallback((immediate: boolean) => {
    clear()
    if (immediate || Date.now() - lastClosedAt < SKIP_DELAY_WINDOW) setOpen(true)
    else timer.current = setTimeout(() => setOpen(true), OPEN_DELAY)
  }, [])
  const hide = useCallback(() => {
    clear()
    setOpen((was) => {
      if (was) lastClosedAt = Date.now()
      return false
    })
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, hide])

  useEffect(() => clear, [])

  // Children handed over from a server component can arrive as a lazy reference during SSR and
  // a real element on the client. Keep the same wrapper either way so hydration matches.
  if (!isValidElement(children)) return <span className="relative inline-flex">{children}</span>

  const trigger = cloneElement(children, {
    'aria-describedby': open ? id : undefined,
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      children.props.onPointerEnter?.(e)
      if (e.pointerType === 'mouse') show(false)
    },
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => {
      children.props.onPointerLeave?.(e)
      hide()
    },
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      children.props.onFocus?.(e)
      if (e.currentTarget.matches(':focus-visible')) show(true)
    },
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      children.props.onBlur?.(e)
      hide()
    },
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      children.props.onPointerDown?.(e)
      hide()
    },
  } as React.HTMLAttributes<HTMLElement>)

  return (
    <span className="relative inline-flex">
      {trigger}
      {open && (
        <span
          id={id}
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-50 w-max max-w-64 rounded-md bg-fg px-2 py-1 text-xs/5 font-medium text-pretty text-bg shadow-pop',
            'transition-[opacity,translate,scale] duration-140 ease-out-quint starting:opacity-0 motion-safe:starting:scale-98',
            side === 'top'
              ? 'bottom-full mb-1.5 motion-safe:starting:translate-y-[3px]'
              : 'top-full mt-1.5 motion-safe:starting:-translate-y-[3px]',
            align === 'center' && 'left-1/2 -translate-x-1/2',
            align === 'start' && 'left-0',
            align === 'end' && 'right-0',
            className
          )}
        >
          {content}
        </span>
      )}
    </span>
  )
}
