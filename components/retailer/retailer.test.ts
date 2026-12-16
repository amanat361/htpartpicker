import { describe, expect, test } from 'bun:test'
import { monogram, retailerInfo } from './retailer'

describe('retailerInfo', () => {
  test('uses the link host for the mark', () => {
    const r = retailerInfo('Abt', 'https://www.abt.com/x')
    expect(r).toMatchObject({ name: 'Abt', host: 'abt.com', markSrc: '/retailers/abt.com.png', direct: false, note: null })
  })

  test('names manufacturer offers after the brand', () => {
    const r = retailerInfo('Manufacturer', 'https://www.klipsch.com/p', 'Klipsch')
    expect(r).toMatchObject({ name: 'Klipsch', direct: true, markSrc: '/retailers/klipsch.com.png' })
  })

  test('brand store without a link still gets its mark', () => {
    expect(retailerInfo('Manufacturer', null, 'SVS').markSrc).toBe('/retailers/svsound.com.png')
  })

  test('aggregator links keep the named store and split the note', () => {
    const r = retailerInfo("Macy's (seen Dec 1, 2026 via ShopSavvy)", 'https://shopsavvy.com/x')
    expect(r).toMatchObject({ name: "Macy's", note: 'seen Dec 1, 2026 via ShopSavvy', markSrc: '/retailers/macys.com.png' })
  })

  test('name-only rows resolve known stores', () => {
    expect(retailerInfo('Audio Advice', null).markSrc).toBe('/retailers/audioadvice.com.png')
    expect(retailerInfo('Worldwide Stereo', null).name).toBe('World Wide Stereo')
  })

  test('unknown store falls back to a monogram', () => {
    expect(retailerInfo('Some Shop', 'https://someshop.example/x').markSrc).toBeNull()
    expect(monogram('Some Shop')).toBe('SS')
    expect(monogram('Abt')).toBe('A')
  })
})
