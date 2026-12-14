'use client'

/**
 * The photos on a published build: one large, the rest as a strip (a single photo fills the row).
 * Any photo opens the lightbox: full-screen, arrow keys and swipe to move, Esc to close. The
 * lightbox always uses the dark tokens (data-theme="dark"), like a screening room.
 */
import * as Headless from '@headlessui/react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/ui/cn'

export type Photo = { key: string; url: string }

export function PhotoGallery({ photos, title }: { photos: readonly Photo[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null)
  if (photos.length === 0) return null
  const [first, ...rest] = photos
  const alt = (i: number) => `${title}, photo ${i + 1} of ${photos.length}`

  return (
    <section aria-label="Photos">
      <div className={cn('grid gap-2', rest.length > 0 && 'sm:grid-cols-[2fr_1fr]')}>
        <Thumb photo={first!} alt={alt(0)} onOpen={() => setOpen(0)} className="aspect-[16/10]" priority />
        {rest.length > 0 && (
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-2 sm:content-start">
            {rest.map((p, i) => (
              <Thumb key={p.key} photo={p} alt={alt(i + 1)} onOpen={() => setOpen(i + 1)} className="aspect-square sm:aspect-[4/3]" />
            ))}
          </div>
        )}
      </div>
      <Lightbox photos={photos} index={open} onIndex={setOpen} alt={alt} />
    </section>
  )
}

function Thumb({
  photo,
  alt,
  onOpen,
  className,
  priority = false,
}: {
  photo: Photo
  alt: string
  onOpen: () => void
  className?: string
  priority?: boolean
}) {
  const [loaded, setLoaded] = useState(false)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open ${alt}`}
      className={cn(
        'group relative overflow-hidden rounded-lg bg-raised ring-1 ring-border ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className
      )}
    >
      {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- Convex storage URLs */}
      <img
        src={photo.url}
        alt=""
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        ref={(el) => {
          if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true)
        }}
        className={cn(
          'absolute inset-0 size-full object-cover transition-[opacity,scale] duration-300 ease-out group-hover:scale-[1.03]',
          loaded ? 'opacity-100' : 'opacity-0'
        )}
      />
    </button>
  )
}

function Lightbox({
  photos,
  index,
  onIndex,
  alt,
}: {
  photos: readonly Photo[]
  index: number | null
  onIndex: (i: number | null) => void
  alt: (i: number) => string
}) {
  const reduce = useReducedMotion()
  const [dir, setDir] = useState(0)
  const last = useRef(index ?? 0)
  if (index !== null) last.current = index
  const shown = index ?? last.current
  const count = photos.length

  const go = useCallback(
    (step: number) => {
      if (index === null || count < 2) return
      setDir(step)
      onIndex((index + step + count) % count)
    },
    [index, count, onIndex]
  )

  useEffect(() => {
    if (index === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, go])

  const touch = useRef<number | null>(null)
  const photo = photos[shown]
  if (!photo) return null

  return (
    <Headless.Dialog open={index !== null} onClose={() => onIndex(null)} className="relative z-50" data-theme="dark">
      <Headless.DialogBackdrop
        transition
        className="fixed inset-0 bg-bg/95 backdrop-blur-sm transition duration-200 data-closed:opacity-0"
      />
      <div className="fixed inset-0 flex flex-col">
        <Headless.DialogPanel
          transition
          className="flex h-full flex-col transition duration-200 data-closed:opacity-0"
          onTouchStart={(e) => {
            touch.current = e.touches[0]?.clientX ?? null
          }}
          onTouchEnd={(e) => {
            const start = touch.current
            const end = e.changedTouches[0]?.clientX
            touch.current = null
            if (start === null || end === undefined) return
            if (Math.abs(end - start) > 48) go(end < start ? 1 : -1)
          }}
        >
          <div className="flex h-14 shrink-0 items-center justify-between px-4 pt-[env(safe-area-inset-top)] text-fg-muted">
            <Headless.DialogTitle className="text-sm/5 tabular-nums">
              <span className="sr-only">{alt(shown)}</span>
              <span aria-hidden="true">
                {shown + 1} / {count}
              </span>
            </Headless.DialogTitle>
            <LightboxButton label="Close" onClick={() => onIndex(null)}>
              <X />
            </LightboxButton>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-[max(env(safe-area-inset-bottom),1rem)] sm:px-16">
            <AnimatePresence initial={false} mode="popLayout" custom={dir}>
              <motion.img
                key={photo.key}
                src={photo.url}
                alt={alt(shown)}
                custom={dir}
                initial={{ opacity: 0, x: reduce ? 0 : dir * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: reduce ? 0 : dir * -24 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="max-h-full max-w-full rounded-md object-contain shadow-pop select-none"
                draggable={false}
              />
            </AnimatePresence>
            {count > 1 && (
              <>
                <LightboxButton label="Previous photo" onClick={() => go(-1)} className="absolute top-1/2 left-3 -translate-y-1/2 max-sm:hidden">
                  <ChevronLeft />
                </LightboxButton>
                <LightboxButton label="Next photo" onClick={() => go(1)} className="absolute top-1/2 right-3 -translate-y-1/2 max-sm:hidden">
                  <ChevronRight />
                </LightboxButton>
              </>
            )}
          </div>
        </Headless.DialogPanel>
      </div>
    </Headless.Dialog>
  )
}

function LightboxButton({
  label,
  onClick,
  className,
  children,
}: {
  label: string
  onClick: () => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-lg bg-panel text-fg ring-1 ring-border-strong transition-colors duration-150 ring-inset hover:bg-raised',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent *:size-5',
        className
      )}
    >
      {children}
    </button>
  )
}
