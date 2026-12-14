'use client'

import { useLayoutEffect, useRef, useState } from 'react'

/** Live content width of an element, for drawing SVG at a 1:1 pixel scale (crisp, constant-size labels). */
export function useWidth<T extends HTMLElement>(fallback = 640) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setWidth(Math.max(Math.round(el.getBoundingClientRect().width), 200))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}
