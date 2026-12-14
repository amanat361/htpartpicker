'use client'

import { useState } from 'react'
import { CategoryIcon } from '@/components/shell/category-icon'
import { CATEGORY_BY_KEY, isCategory } from '@/lib/catalog'
import { cn } from '@/lib/ui/cn'

const SIZES = {
  /** Compare tray chips. */
  '2xs': 'size-8 rounded-md p-0.5',
  /** Table rows. */
  xs: 'size-10 rounded-md p-1',
  sm: 'size-12 rounded-md p-1',
  md: 'size-20 rounded-lg p-2',
  lg: 'size-32 rounded-lg p-3',
  /** Full width of its container: pass an aspect ratio class (aspect-[4/3]). */
  fill: 'w-full rounded-lg p-4',
} as const

const ICON_SIZES = { '2xs': 'size-3.5', xs: 'size-4', sm: 'size-5', md: 'size-7', lg: 'size-9', fill: 'size-10' } as const

/**
 * A product photo in a fixed box: object-contain on a soft panel so white-background and cut-out
 * shots sit alike. Lazy loads, fades in when ready (no pop), and falls back to the category icon
 * when there is no image or it fails to load. Image hosts are many, so this is a plain <img>.
 */
export function ProductImage({
  src,
  alt,
  category,
  size = 'sm',
  className,
  priority = false,
}: {
  src: string | null | undefined
  /** Usually the product name. */
  alt: string
  category: string
  size?: keyof typeof SIZES
  className?: string
  /** Load eagerly (above-the-fold hero images). */
  priority?: boolean
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null)
  const meta = isCategory(category) ? CATEGORY_BY_KEY[category] : null
  const showImage = !!src && failedSrc !== src
  const loaded = showImage && loadedSrc === src

  return (
    <span
      className={cn(
        'relative isolate flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-border ring-inset',
        // Product shots are mostly on white, so a photo gets a near-white tile in both themes and
        // multiplies into it; the icon fallback sits on the regular raised panel.
        showImage ? 'bg-[color-mix(in_oklch,white_90%,var(--color-raised))]' : 'bg-raised',
        SIZES[size],
        className
      )}
    >
      {(!showImage || !loaded) && meta && (
        <CategoryIcon
          name={meta.icon}
          className={cn(
            'absolute transition-opacity duration-150',
            ICON_SIZES[size],
            showImage ? 'text-[color-mix(in_oklch,black_35%,white)]' : 'text-fg-subtle'
          )}
        />
      )}
      {showImage && (
        // eslint-disable-next-line @next/next/no-img-element -- many third-party hosts; see doc comment
        <img
          key={src}
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedSrc(src)}
          onError={() => setFailedSrc(src)}
          ref={(el) => {
            // Cached images can finish before hydration attaches onLoad.
            if (el?.complete && el.naturalWidth > 0 && loadedSrc !== src) setLoadedSrc(src)
          }}
          className={cn(
            'relative size-full object-contain mix-blend-multiply transition-opacity duration-200 ease-out',
            loaded ? 'opacity-100' : 'opacity-0'
          )}
        />
      )}
    </span>
  )
}
