import { describe, expect, test } from 'bun:test'
import type { Slot } from '../catalog/types'
import { computePlan } from '../planner/plan'
import { DEFAULT_STATE, type PlannerState } from '../planner/state'
import { layoutRoom, type Placed, type RoomLine } from './layout'
import { fromSpecs } from './resolve'

const line = (slot: Slot, category: string, specs: Record<string, unknown>, qty = 1): RoomLine => ({
  slot, qty, slug: `${slot}-x`, name: slot, category, specs, recipe: fromSpecs({ slug: 'x', category, brand: 'X', name: 'X', specs }).recipe,
})
const room = (state: Partial<PlannerState>, lines: RoomLine[] = []) => {
  const s = { ...DEFAULT_STATE, displayType: 'tv' as const, sizeIn: 65, ...state }
  return layoutRoom(computePlan(s), lines, { displayType: s.displayType, sizeIn: s.sizeIn })
}
const of = (parts: Placed[], slot: Slot) => parts.filter((p) => p.slot === slot)
const tower = (dolbyEnabled = false) => line('front', 'speaker', { role: 'tower', dolbyEnabled, widthIn: 9, heightIn: 43, depthIn: 15 }, 2)
const shelf = line('surround', 'speaker', { role: 'bookshelf', widthIn: 7, heightIn: 12, depthIn: 9 }, 2)
const modules = (qty: number) => line('height', 'speaker', { role: 'atmos-module', widthIn: 7, heightIn: 6, depthIn: 10 }, qty)

describe('layoutRoom', () => {
  test('an empty build still shows every place to fill', () => {
    const { parts } = room({ layout: '5.1.2' })
    expect(parts.every((p) => p.slug === null)).toBe(true)
    expect(['display', 'front', 'center', 'surround', 'height', 'subwoofer'].map((s) => of(parts, s as Slot).length)).toEqual([1, 2, 1, 2, 2, 1])
  })

  test('towers stand on the floor, bookshelves on stands', () => {
    const { parts, stands } = room({ layout: '5.1' }, [tower(), shelf])
    expect(of(parts, 'front').map((p) => p.y)).toEqual([0, 0])
    expect(stands).toHaveLength(2)
    for (const p of of(parts, 'surround')) expect(p.y).toBeGreaterThan(15)
  })

  test('up-firing modules go on the fronts first, then the surrounds', () => {
    const two = room({ layout: '5.1.2' }, [tower(), shelf, modules(2)])
    expect(of(two.parts, 'height').map((p) => p.x)).toEqual(of(two.parts, 'front').map((p) => p.x))
    expect(of(room({ layout: '5.1.4' }, [tower(), shelf, modules(4)]).parts, 'height')).toHaveLength(4)
  })

  test('towers with Atmos built in get nothing on top; the modules sit on the surrounds', () => {
    const { parts } = room({ layout: '5.1.4' }, [tower(true), shelf, modules(2)])
    const heights = of(parts, 'height'), backs = of(parts, 'surround')
    expect(heights.map((p) => p.x)).toEqual(backs.map((p) => p.x))
    expect(heights[0]!.y).toBe(backs[0]!.y + 12)
  })

  test('in-ceiling speakers are in the ceiling, facing down', () => {
    const { parts, room: r } = room({ layout: '5.1.4' }, [line('height', 'speaker', { role: 'in-ceiling' }, 4)])
    for (const p of of(parts, 'height')) expect([p.y, p.pitch]).toEqual([r.h, 90])
    expect(of(parts, 'height')).toHaveLength(4)
  })

  test('nothing pokes through a wall, and floor parts by the display do not overlap', () => {
    for (const [widthFt, lengthFt] of [[10, 12], [13, 16], [20, 30]] as const) {
      const s = room({ layout: '7.2.4', widthFt, lengthFt, seatDistanceFt: Math.min(12, lengthFt * 0.6) }, [tower(), shelf, line('subwoofer', 'subwoofer', { widthIn: 17, heightIn: 20, depthIn: 22 }, 2)])
      for (const p of s.parts) {
        expect(Math.abs(p.x)).toBeLessThanOrEqual(s.room.w / 2)
        expect(p.z).toBeGreaterThanOrEqual(0)
        expect(p.z).toBeLessThanOrEqual(s.room.d)
      }
    }
    const s = room({ layout: '5.2', widthFt: 16 }, [tower(), line('subwoofer', 'subwoofer', { widthIn: 17, heightIn: 20, depthIn: 22 }, 2)])
    const row = [...of(s.parts, 'front'), ...of(s.parts, 'subwoofer').filter((p) => p.z < 40)].sort((a, b) => a.x - b.x)
    row.slice(1).forEach((p, i) => expect(p.x - row[i]!.x).toBeGreaterThan((p.recipe.size[0] + row[i]!.recipe.size[0]) / 2))
  })
})
