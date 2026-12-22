'use client'

/**
 * The finish chosen on a product page, shared by the photo and the Add to build buttons. It starts
 * on the finish the part has in the visitor's build, so someone who owns the black one sees the
 * black one, else on the default (lib/catalog/finish.ts).
 */
import * as Headless from '@headlessui/react'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { ProductImage } from '@/components/browse/product-image'
import { AddToBuildButton } from '@/components/build/add-to-build'
import { FinishSwatch } from '@/components/build/finish-picker'
import { useCurrentBuild } from '@/hooks/useCurrentBuild'
import { finishChoices, resolveFinish } from '@/lib/catalog/finish'
import { cn } from '@/lib/ui/cn'
import { asAddableProduct, type PageProduct } from './types'

type Value = { finish: string | undefined; setFinish: (name: string) => void }

const FinishContext = createContext<Value>({ finish: undefined, setFinish: () => {} })

/** The finish on show; undefined when the product has none to choose from. */
export function useChosenFinish(): Value {
  return useContext(FinishContext)
}

export function FinishProvider({ product, children }: { product: PageProduct; children: React.ReactNode }) {
  const { build } = useCurrentBuild()
  const [picked, setPicked] = useState<string | null>(null)
  const inBuild = build?.lines.find((l) => l.product._id === product._id && l.finish)?.finish
  const finish =
    finishChoices(product).length > 0 ? (resolveFinish(product, picked ?? inBuild).name ?? undefined) : undefined
  const value = useMemo(() => ({ finish, setFinish: setPicked }), [finish])
  return <FinishContext value={value}>{children}</FinishContext>
}

/** Add to build, in the finish on show. */
export function AddFinishToBuild({ product, className }: { product: PageProduct; className?: string }) {
  const { finish } = useChosenFinish()
  return <AddToBuildButton product={asAddableProduct(product)} finish={finish} size="md" className={className} />
}

/** Large product photo on a quiet panel, with a swatch per finish under it. */
export function ProductHero({ product }: { product: PageProduct }) {
  const { finish, setFinish } = useChosenFinish()
  const choices = finishChoices(product)

  // Fetch the other finishes once the page is up, so a swatch changes the photo without a blank.
  useEffect(() => {
    for (const f of finishChoices(product)) if (f.imageUrl) new Image().src = f.imageUrl
  }, [product])

  return (
    <div className="min-w-0">
      <div className="aspect-[4/3] overflow-hidden rounded-2xl shadow-card">
        <ProductImage
          src={resolveFinish(product, finish).imageUrl}
          alt={finish ? `${product.name} in ${finish}` : product.name}
          category={product.category}
          specs={product.specs}
          size="fill"
          priority
          className="sm:p-10"
        />
      </div>
      {finish && (
        <Headless.RadioGroup
          value={finish}
          onChange={setFinish}
          aria-label="Finish"
          // Pulled out by the ring's gap, so the first dot lines up with the photo's edge.
          className="mt-3 -ml-1 flex flex-wrap items-center gap-x-1.5 gap-y-1"
        >
          {choices.map((f) => (
            <Headless.Radio
              key={f.name}
              value={f.name}
              aria-label={f.name}
              title={f.name}
              className={cn(
                'relative flex size-8 cursor-pointer items-center justify-center rounded-full ring-1 ring-transparent transition-shadow duration-150 ring-inset',
                'hover:ring-border-strong data-checked:ring-2 data-checked:ring-accent',
                'focus:outline-hidden data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-accent',
                'after:absolute after:-inset-1'
              )}
            >
              <FinishSwatch hex={f.hex} className="size-6" />
            </Headless.Radio>
          ))}
          <span aria-hidden="true" className="ml-1 text-sm/6 text-fg-muted">
            {finish}
          </span>
        </Headless.RadioGroup>
      )}
    </div>
  )
}
