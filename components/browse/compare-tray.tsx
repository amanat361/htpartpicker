'use client'

import { X } from 'lucide-react'
import { Button } from '@/components/catalyst/button'
import { Tooltip } from '@/components/ui/tooltip'
import { CATEGORY_BY_KEY, type Category } from '@/lib/catalog'
import { categoryNoun } from './model'
import { compareHref, COMPARE_MAX, useCompare } from './compare-store'
import { ProductImage } from './product-image'

/**
 * Sticky bar at the bottom of a category page once parts are picked for comparison. Sits inside
 * the content column (not centered on the viewport), shows each pick with a remove button, and
 * one primary action.
 */
export function CompareTray({ category }: { category: Category }) {
  const { items, remove, clear } = useCompare(category)
  const meta = CATEGORY_BY_KEY[category]
  const ready = items.length >= 2

  if (items.length === 0) return null

  // Fades and slides up on arrival; goes at once when the last pick is removed.
  return (
    <div
      className="sticky bottom-3 z-30 mt-6 transition-[opacity,translate] duration-200 ease-out-quint starting:opacity-0 motion-safe:starting:translate-y-4"
      role="region"
      aria-label="Compare"
    >
      <div className="flex items-center gap-3 rounded-xl bg-overlay/95 p-2 pl-3 shadow-pop ring-1 ring-border-strong backdrop-blur-xl">
        <div className="hidden shrink-0 sm:block">
          <p className="text-sm/5 font-medium text-fg">Compare</p>
          <p className="text-xs/4 text-fg-subtle tabular-nums">
            {items.length} of {COMPARE_MAX}
          </p>
        </div>
        <ul className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="group relative flex min-w-0 items-center gap-2 rounded-lg bg-panel py-1 pr-1 pl-1 ring-1 ring-border sm:max-w-52 sm:pr-1.5"
            >
              <ProductImage src={item.imageUrl} alt="" category={category} size="2xs" />
              <span className="hidden min-w-0 truncate text-xs/4 text-fg-muted md:block" title={item.name}>
                {item.name}
              </span>
              <Tooltip content="Remove">
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  aria-label={`Remove ${item.name} from compare`}
                  className="absolute -top-1.5 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-raised text-fg-subtle ring-1 ring-border-strong transition-colors hover:text-fg md:static md:size-6 md:rounded-md md:bg-transparent md:ring-0 md:hover:bg-raised"
                >
                  <X aria-hidden="true" className="size-3 md:size-3.5" strokeWidth={2} />
                </button>
              </Tooltip>
            </li>
          ))}
          {Array.from({ length: COMPARE_MAX - items.length }, (_, i) => (
            <li key={`empty-${i}`} aria-hidden="true" className="hidden size-10 shrink-0 rounded-lg border border-dashed border-border-strong xl:block" />
          ))}
        </ul>
        <div className="flex shrink-0 items-center gap-1">
          <Button plain onClick={clear} className="max-sm:hidden">
            Clear
          </Button>
          {ready ? (
            <Button href={compareHref(items)}>Compare {items.length}</Button>
          ) : (
            <span className="px-2 text-xs/5 text-fg-subtle">
              Pick one more {categoryNoun(meta, 1)}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
