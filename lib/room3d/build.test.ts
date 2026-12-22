import { describe, expect, test } from 'bun:test'
import { inset } from './build'

type P2 = [number, number]
const area = (p: P2[]) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]!; return s + x * v - u * y }, 0) / 2
const rounded = (w: number, h: number, q: number): P2[] =>
  ([[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const).flatMap(([sx, sy, k]) =>
    Array.from({ length: 9 }, (_, i): P2 => { const a = ((k + i / 8) * Math.PI) / 2; return [sx * (w / 2 - q) + q * Math.cos(a), sy * (h / 2 - q) + q * Math.sin(a)] }))
const crosses = (p: P2[]) => {
  const side = (a: P2, b: P2, c: P2) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  const n = p.length
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue
    const [a, b, c, d] = [p[i]!, p[(i + 1) % n]!, p[j]!, p[(j + 1) % n]!]
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true
  }
  return false
}

describe('inset', () => {
  test('a corner rounder than the inset keeps its shape', () => {
    const q = inset(rounded(10, 20, 1), 0.25)
    expect(crosses(q)).toBe(false)
    expect(area(q)).toBeCloseTo(9.5 * 19.5 - (4 - Math.PI) * 0.75 ** 2, 1)
  })
  test('a corner tighter than the inset turns square instead of folding over', () => {
    const q = inset(rounded(10, 20, 0.05), 0.4)
    expect(crosses(q)).toBe(false)
    expect(q.length).toBeLessThan(12)
    expect(area(q)).toBeCloseTo(9.2 * 19.2, 1)
  })
})
