'use client'

/**
 * The build in its room, live. Loads three.js only when it is about to scroll into view.
 */
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import type { RoomViewProps } from './room-view'

const RoomView = dynamic(() => import('./room-view').then((m) => m.RoomView), { ssr: false, loading: () => <Skeleton className="size-full rounded-none" /> })

export function Room3D(props: RoomViewProps) {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && setNear(true), { rootMargin: '300px' })
    io.observe(box.current!)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={box} className="relative aspect-[4/5] overflow-hidden sm:aspect-[16/10]">
      {near ? <RoomView {...props} /> : <Skeleton className="size-full rounded-none" />}
    </div>
  )
}
