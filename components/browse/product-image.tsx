'use client'

import { useState } from 'react'
import { hasProductArt, ProductArt } from '@/components/product-art/product-art'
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
  fill: 'h-full w-full rounded-lg p-4',
} as const

/** Intrinsic box for the fixed sizes, so the browser reserves the slot before the image arrives. */
const PIXELS: Partial<Record<keyof typeof SIZES, number>> = { '2xs': 32, xs: 40, sm: 48, md: 80, lg: 128 }

/** Small tiles drop the fine detail (vents, LEDs, tweeter domes) so the silhouette stays crisp. */
const ART_DETAIL = { '2xs': 'low', xs: 'low', sm: 'low', md: 'high', lg: 'high', fill: 'high' } as const

const ICON_SIZES = { '2xs': 'size-3.5', xs: 'size-4', sm: 'size-5', md: 'size-7', lg: 'size-9', fill: 'size-10' } as const

/**
 * A product photo in a fixed box: object-contain on the image tile token so white-background and cut-out
 * shots sit alike. Lazy loads, fades in when ready (no pop), and falls back to the category icon
 * when there is no image or it fails to load. Image hosts are many, so this is a plain <img>.
 *
 * Without a usable photo, products whose `specs` can size a drawing get parametric product art
 * (components/product-art) on the same image tile, so a missing photo looks intentional; anything
 * else keeps the category icon.
 */
export function ProductImage({
  src,
  alt,
  category,
  size = 'sm',
  className,
  priority = false,
  specs,
}: {
  src: string | null | undefined
  /** Usually the product name. */
  alt: string
  category: string
  size?: keyof typeof SIZES
  className?: string
  /** Load eagerly (above-the-fold hero images). */
  priority?: boolean
  /** The product's specs, to draw product art when there is no photo. */
  specs?: unknown
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null)
  const meta = isCategory(category) ? CATEGORY_BY_KEY[category] : null
  const showImage = !!src && failedSrc !== src
  const loaded = showImage && loadedSrc === src
  const showArt = !showImage && hasProductArt(category, specs)

  return (
    <span
      className={cn(
        'relative isolate flex shrink-0 items-center justify-center overflow-hidden ring-1 ring-border ring-inset',
        // Product shots are mostly on white, so a photo gets the --image-tile token (off-white in
        // both themes) and multiplies into it; the icon fallback sits on the regular raised panel.
        showImage || showArt ? 'bg-image-tile' : 'bg-raised',
        SIZES[size],
        className
      )}
    >
      {showArt && (
        <ProductArt
          category={category}
          specs={specs}
          detail={ART_DETAIL[size]}
          title={alt || undefined}
          className="size-full"
        />
      )}
      {/* While a photo loads the off-white tile is the placeholder; the icon is only for no photo. */}
      {!showArt && !showImage && meta && (
        <CategoryIcon
          name={meta.icon}
          className={cn('absolute text-fg-subtle', ICON_SIZES[size])}
        />
      )}
      {showImage && (
        // eslint-disable-next-line @next/next/no-img-element -- many third-party hosts; see doc comment
        <img
          key={src}
          src={src}
          alt={alt}
          {...(PIXELS[size] ? { width: PIXELS[size], height: PIXELS[size] } : {})}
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
