import { describe, expect, test } from 'bun:test'
import { parseDrivers } from './drivers'
import { screenArea, speakerBox, subCabinet, tvPanel } from './geometry'
import { drawProductArt, hasProductArt, mixColor } from './product-art'
import { svgString } from './svg-string'

describe('parseDrivers', () => {
  test('reads counts, sizes and kinds', () => {
    const d = parseDrivers('2x 6.5" Slatefiber bass, 6.5" Slatefiber midrange, 1" Al/Mg inverted dome tweeter')
    expect(d.woofers).toEqual([6.5, 6.5])
    expect(d.mids).toEqual([6.5])
    expect(d.tweeter).toBe(1)
    expect(d.coaxial).toBe(false)
  })
  test('mid/bass is a woofer, mm converts, coaxial is detected', () => {
    expect(parseDrivers('1x 6.5" Slatefiber mid/bass, 1" tweeter').woofers).toEqual([6.5])
    expect(parseDrivers('1x 5.25" woofer, 20 mm silk dome tweeter').tweeter).toBeCloseTo(0.787, 2)
    expect(parseDrivers('1x 5.25" aluminum Uni-Q midbass, 1" vented aluminum dome tweeter (coaxial)').coaxial).toBe(true)
  })
  test('skips up-firing and bundled drivers, tolerates junk', () => {
    const d = parseDrivers('2x 8" woofer, 1" tweeter, plus 6.5" Atmos up-firing woofer and 1" tweeter')
    expect(d.woofers).toEqual([8, 8])
    expect(parseDrivers(null)).toEqual({ woofers: [], mids: [], tweeter: null, coaxial: false })
    expect(parseDrivers('Direct-coupled HF/MF transducers').woofers).toEqual([])
  })
})

describe('geometry', () => {
  test('screens keep their aspect from the diagonal', () => {
    const a = screenArea({ diagonalIn: 120, aspect: '2.35:1' })!
    expect(a.w / a.h).toBeCloseTo(2.35, 2)
    expect(Math.hypot(a.w, a.h)).toBeCloseTo(120, 1)
  })
  test('screens ignore listed dimensions that disagree with the aspect', () => {
    expect(screenArea({ diagonalIn: 100, aspect: '16:9', widthIn: 87.2, heightIn: 49 })).toEqual({ w: 87.2, h: 49 })
    const a = screenArea({ diagonalIn: 100, aspect: '16:9', widthIn: 95, heightIn: 70 })!
    expect(a.w / a.h).toBeCloseTo(16 / 9, 2)
  })
  test('TVs fall back to 16:9 and need a size', () => {
    expect(tvPanel({ sizeIn: 65 })!.w).toBeCloseTo(56.65, 1)
    expect(tvPanel({})).toBeNull()
  })
  test('sub cabinets hold their drivers', () => {
    const c = subCabinet({ driverIn: 15, driverCount: 2, enclosure: 'Ported' })!
    expect(c.h).toBeGreaterThan(30)
    expect(c.w).toBeGreaterThan(15)
    expect(subCabinet({ driverIn: null })).toBeNull()
  })
  test('centers lie down, towers stand up', () => {
    expect(speakerBox({ role: 'center', widthIn: 7, heightIn: 20 })).toMatchObject({ w: 20, h: 7 })
    expect(speakerBox({ role: 'tower' })).toMatchObject({ w: 8, h: 40 })
  })
})

describe('drawProductArt', () => {
  const cases: [string, Record<string, unknown>][] = [
    ['screen', { diagonalIn: 120, aspect: '16:9', type: 'Motorized', material: 'Matte White' }],
    ['screen', { diagonalIn: 100, aspect: '16:9', type: 'Floor Rising', material: 'CLR/UST ALR' }],
    ['tv', { sizeIn: 77 }],
    ['subwoofer', { driverIn: 12, driverCount: 1, enclosure: 'Ported' }],
    ['amplifier', { channels: 7 }],
    ['speaker', { role: 'tower', drivers: '3x 6.5" woofer, 5" midrange, 1" tweeter' }],
    ['speaker', { role: 'in-ceiling' }],
    ['projector', { ust: true }],
    ['soundbar', { widthIn: 44 }],
    ['source', { kind: 'Disc Player' }],
  ]
  test.each(cases)('%s draws a sized svg for OG', (category, specs) => {
    const svg = svgString(
      drawProductArt({ category, specs, idPrefix: 't', palette: { line: '#555555', body: '#dddddd', dark: '#222222', surface: '#ffffff', mid: '#aaaaaa' }, renderBox: { w: 400, h: 300 } }),
    )
    expect(svg).toStartWith('<svg')
    expect(svg).toMatch(/width="\d+" height="\d+"/)
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('color-mix')
  })
  test('falls back when nothing can be drawn', () => {
    expect(hasProductArt('screen', { diagonalIn: null })).toBe(false)
    expect(hasProductArt('cable', {})).toBe(false)
    expect(hasProductArt('tv', null)).toBe(false)
  })
  test('mixColor mixes hex and defers CSS colors to color-mix', () => {
    expect(mixColor('#000000', 50, '#ffffff')).toBe('#808080')
    expect(mixColor('var(--a)', 30, 'black')).toBe('color-mix(in oklab, var(--a) 30%, black)')
  })
})
