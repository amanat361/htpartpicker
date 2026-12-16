'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { AddToBuildButton } from '@/components/build/add-to-build'
import { RetailerMark } from '@/components/retailer/retailer-mark'
import { retailerInfo } from '@/components/retailer/retailer'
import { formatPrice } from '@/lib/ui/format'
import { asAddableProduct, soldAsOf, type PageProduct } from './types'

/**
 * Phones and tablets: once the buy box scrolls out of view, a slim bar pinned to the bottom keeps
 * the price and Add to build in reach. It watches the element with id `buy-box` on scroll, so it never shows
 * while the real button is on screen. Hidden on desktop, where the buy box is sticky in its column.
 */
export function MobileBuyBar({ product }: { product: PageProduct }) {
  const [show, setShow] = useState(false)
  const reduce = useReducedMotion()

  useEffect(() => {
    const el = document.getElementById('buy-box')
    if (!el) return
    let frame = 0
    const check = () => {
      frame = 0
      // Shown once the whole buy box (and its Add button) has scrolled up past the top.
      setShow(el.getBoundingClientRect().bottom < 0)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check)
    }
    check()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const best = product.prices[0]
  const store = best ? retailerInfo(best.retailer, best.url, product.brand) : null
  const price = product.bestPrice ?? product.msrp
  const soldAs = soldAsOf(product)

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24, transition: { duration: 0.14 } }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-overlay/95 pb-[env(safe-area-inset-bottom)] shadow-pop backdrop-blur-xl lg:hidden"
        >
          <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm/5 font-medium text-fg">{product.name}</p>
              <p className="flex items-center gap-1.5 text-xs/5 text-fg-muted tabular-nums">
                {price !== null ? (
                  <>
                    <span className="font-semibold text-fg">{formatPrice(price, 'whole')}</span>
                    {soldAs === 'pair' && <span>per pair</span>}
                    {store ? (
                      <>
                        <RetailerMark info={store} size="xs" />
                        <span className="truncate">{store.name}</span>
                      </>
                    ) : (
                      <span>MSRP</span>
                    )}
                  </>
                ) : (
                  'No store price'
                )}
              </p>
            </div>
            <AddToBuildButton product={asAddableProduct(product)} size="md" />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
