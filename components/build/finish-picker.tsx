'use client'

/**
 * Cabinet finishes: the swatch, and the compact menu a build row uses to pick one. The product
 * page's swatch row is components/product/finish.tsx. Which photo a finish shows is decided in
 * lib/catalog/finish.ts.
 */
import * as Headless from '@headlessui/react'
import { Check, ChevronDown } from 'lucide-react'
import { finishChoices, resolveFinish, type WithFinishes } from '@/lib/catalog/finish'
import { cn } from '@/lib/ui/cn'

/** A dot in the finish's colour. The hairline keeps white on white and black on navy visible. */
export function FinishSwatch({ hex, className }: { hex: string | null | undefined; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={hex ? { backgroundColor: hex } : undefined}
      className={cn(
        'inline-block size-3 shrink-0 rounded-full ring-1 ring-fg/25 ring-inset',
        !hex && 'bg-linear-to-br from-raised from-50% to-fg/25 to-50%',
        className
      )}
    />
  )
}

/** Swatch and name of a chosen finish, for read-only lists. */
export function FinishLabel({ product, finish, className }: { product: WithFinishes; finish: string; className?: string }) {
  const shown = resolveFinish(product, finish)
  if (finishChoices(product).length === 0 || !shown.name) return null
  return (
    <span className={cn('flex min-w-0 items-center gap-1.5 text-xs/5 text-fg-muted', className)}>
      <FinishSwatch hex={shown.hex} />
      <span className="truncate">{shown.name}</span>
    </span>
  )
}

/** Fetch the other photos when the menu opens, so the thumbnail changes on the click. */
function preload(product: WithFinishes) {
  for (const f of finishChoices(product)) if (f.imageUrl) new Image().src = f.imageUrl
}

/** The current finish as a small menu button. Renders nothing when there is nothing to choose. */
export function FinishPicker({
  product,
  finish,
  onChange,
}: {
  product: WithFinishes & { name: string }
  finish?: string
  onChange: (finish: string) => void
}) {
  const choices = finishChoices(product)
  if (choices.length === 0) return null
  const shown = resolveFinish(product, finish)

  return (
    <Headless.Listbox value={shown.name} onChange={(name) => name !== null && name !== shown.name && onChange(name)}>
      <Headless.ListboxButton
        aria-label={`Finish of ${product.name}: ${shown.name}`}
        onPointerEnter={() => preload(product)}
        onFocus={() => preload(product)}
        onPointerDown={() => preload(product)}
        className={cn(
          'relative flex max-w-full min-w-0 items-center gap-1.5 rounded-sm text-xs/5 font-medium text-fg-muted transition-colors duration-150 hover:text-fg data-open:text-fg',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          // A finger-sized target around a one-line control.
          'after:absolute after:-inset-x-2 after:-top-1 after:-bottom-3 sm:after:-inset-y-1'
        )}
      >
        <FinishSwatch hex={shown.hex} />
        <span className="truncate">{shown.name}</span>
        <ChevronDown aria-hidden="true" className="size-3 shrink-0 text-fg-subtle" strokeWidth={2} />
      </Headless.ListboxButton>
      <Headless.ListboxOptions
        transition
        anchor="bottom start"
        className={cn(
          '[--anchor-gap:--spacing(2)] [--anchor-offset:-0.75rem] [--anchor-padding:--spacing(4)]',
          'isolate max-h-80 w-max max-w-72 min-w-44 overflow-y-auto overscroll-contain rounded-xl bg-overlay/92 p-1 shadow-pop ring-1 ring-border-strong backdrop-blur-xl ring-inset',
          'outline outline-transparent focus:outline-hidden',
          'origin-(--anchor) transition duration-150 ease-out data-closed:scale-[0.97] data-closed:opacity-0 data-leave:duration-100 data-leave:ease-in'
        )}
      >
        {choices.map((f) => (
          <Headless.ListboxOption
            key={f.name}
            value={f.name}
            className="group/option flex cursor-default items-center gap-2.5 rounded-lg px-2 py-2.5 text-sm/5 text-fg outline-hidden select-none data-focus:bg-raised sm:py-1.5"
          >
            <FinishSwatch hex={f.hex} className="size-4" />
            <span className="min-w-0 flex-1">{f.name}</span>
            <Check
              aria-hidden="true"
              className="invisible size-4 shrink-0 text-accent-ink group-data-selected/option:visible"
              strokeWidth={2}
            />
          </Headless.ListboxOption>
        ))}
      </Headless.ListboxOptions>
    </Headless.Listbox>
  )
}
