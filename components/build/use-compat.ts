'use client'

/** Run the compatibility engine over a build (memoized; the engine is pure). */
import { useMemo } from 'react'
import type { Doc } from '@/convex/_generated/dataModel'
import { evaluateBuild, summarizeBuild, type BuildContext } from '@/lib/compat'
import type { BuildLine } from './model'

export function compatContext(layout: string, lines: readonly BuildLine[], room: Doc<'builds'>['room']): BuildContext {
  return {
    layout,
    lines: lines.map((l) => ({ slot: l.slot, qty: l.qty, product: l.product })),
    room: room
      ? {
          widthFt: room.widthFt,
          lengthFt: room.lengthFt,
          heightFt: room.heightFt,
          seatDistanceFt: room.seatDistanceFt,
          rows: room.rows,
          seatsPerRow: room.seatsPerRow,
        }
      : undefined,
  }
}

export function useCompat(layout: string, lines: readonly BuildLine[], room: Doc<'builds'>['room']) {
  return useMemo(() => {
    const ctx = compatContext(layout, lines, room)
    return { issues: evaluateBuild(ctx), summary: summarizeBuild(ctx) }
  }, [layout, lines, room])
}
