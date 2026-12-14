'use client'

/**
 * One small toast for build changes ("Added to Front L/R. View build", "Removed
 * SVS SB-1000 Pro. Undo"). There is no app-wide toaster, so every component
 * that can raise one renders <BuildToastPortal />; the first one mounted draws
 * it (portaled to <body>, fixed at the bottom) and the rest stay empty.
 */
import { Check, Info, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import NextLink from 'next/link'
import { useEffect, useId, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/ui/cn'

export type BuildToast = {
  message: string
  tone?: 'ok' | 'err'
  action?: { label: string; href: string } | { label: string; onClick: () => void }
}

type Shown = BuildToast & { key: number }

let current: Shown | null = null
let seq = 0
let timer: ReturnType<typeof setTimeout> | null = null
const hosts: string[] = []
const listeners = new Set<() => void>()
const emit = () => {
  for (const l of listeners) l()
}

export function showBuildToast(toast: BuildToast) {
  current = { ...toast, key: ++seq }
  if (timer) clearTimeout(timer)
  timer = setTimeout(dismissBuildToast, toast.tone === 'err' ? 6000 : 4500)
  emit()
}

export function dismissBuildToast() {
  if (timer) clearTimeout(timer)
  timer = null
  current = null
  emit()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function BuildToastPortal() {
  const id = useId()
  useEffect(() => {
    hosts.push(id)
    emit()
    return () => {
      const at = hosts.indexOf(id)
      if (at !== -1) hosts.splice(at, 1)
      emit()
    }
  }, [id])
  const isHost = useSyncExternalStore(subscribe, () => hosts[0] === id, () => false)
  const toast = useSyncExternalStore(subscribe, () => current, () => null)
  if (!isHost) return null
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] max-lg:bottom-16">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.key}
            role="status"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl bg-overlay py-2 pr-2 pl-3.5 text-sm/5 text-fg shadow-pop ring-1 ring-border-strong"
          >
            {toast.tone === 'err' ? (
              <Info aria-hidden="true" className="size-4 shrink-0 text-err" strokeWidth={2} />
            ) : (
              <Check aria-hidden="true" className="size-4 shrink-0 text-ok" strokeWidth={2.25} />
            )}
            <span className="min-w-0 flex-1 text-pretty">{toast.message}</span>
            {toast.action &&
              ('href' in toast.action ? (
                <NextLink
                  href={toast.action.href}
                  onClick={dismissBuildToast}
                  className="shrink-0 rounded-md px-2 py-1 font-semibold text-accent-ink hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {toast.action.label}
                </NextLink>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const a = toast.action as { onClick: () => void }
                    dismissBuildToast()
                    a.onClick()
                  }}
                  className="shrink-0 rounded-md px-2 py-1 font-semibold text-accent-ink hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {toast.action.label}
                </button>
              ))}
            <button
              type="button"
              onClick={dismissBuildToast}
              aria-label="Dismiss"
              className={cn(
                'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-raised hover:text-fg',
                'focus-visible:outline-2 focus-visible:outline-accent'
              )}
            >
              <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  )
}

/** A short message for a failed build write; ConvexError messages are written for people. */
export function errorMessage(error: unknown, fallback = 'That didn’t save. Try again.'): string {
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const data = (error as { data: unknown }).data
    if (typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string') {
      return data.message
    }
  }
  return fallback
}
