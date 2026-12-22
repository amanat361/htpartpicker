'use client'

import { useState } from 'react'
import { cn } from '@/lib/ui/cn'
import { initialsFor } from './use-viewer'

/** A person's photo, or their initials when there is none (or it won't load). Size it with `className`. */
export function UserAvatar({
  name,
  email = null,
  src,
  className,
}: {
  name: string | null
  email?: string | null
  src: string | null
  className?: string
}) {
  const [failed, setFailed] = useState<string | null>(null)
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-raised font-semibold ring-1 ring-border-strong',
        className
      )}
    >
      {src && src !== failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- already sized for this, served by Convex
        <img src={src} alt="" className="size-full object-cover" onError={() => setFailed(src)} />
      ) : (
        initialsFor(name, email)
      )}
    </span>
  )
}
