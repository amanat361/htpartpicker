import { describe, expect, test } from 'bun:test'
import { activeFilterCount, displayLabel, humanTime, initials, parseFilters, queryArgs, serializeFilters } from './model'

describe('gallery filters', () => {
  test('defaults for an empty query', () => {
    expect(parseFilters(new URLSearchParams())).toEqual({ sort: 'top', budget: null, layout: null, display: null })
  })

  test('round trip, ignoring junk', () => {
    const f = parseFilters(new URLSearchParams('sort=new&budget=5k-10k&layout=7.2.4&display=projector&x=1'))
    expect(f).toEqual({ sort: 'new', budget: '5k-10k', layout: '7.2.4', display: 'projector' })
    expect(serializeFilters(f, new URLSearchParams('x=1'))).toBe('x=1&sort=new&budget=5k-10k&layout=7.2.4&display=projector')
    expect(parseFilters(new URLSearchParams('sort=bad&budget=1&layout=3.3.3&display=oled'))).toEqual({
      sort: 'top',
      budget: null,
      layout: null,
      display: null,
    })
  })

  test('soundbar setup is a layout filter', () => {
    expect(parseFilters(new URLSearchParams('layout=soundbar')).layout).toBe('soundbar')
  })

  test('query args map budgets to half-open ranges', () => {
    expect(queryArgs({ sort: 'top', budget: 'under-2k', layout: null, display: null })).toEqual({ sort: 'top', maxTotal: 1999.99 })
    expect(queryArgs({ sort: 'new', budget: '25k-plus', layout: '5.1', display: 'tv' })).toEqual({
      sort: 'new',
      layout: '5.1',
      displayType: 'tv',
      minTotal: 25000,
    })
    expect(activeFilterCount({ sort: 'new', budget: '2k-5k', layout: null, display: 'tv' })).toBe(2)
  })
})

describe('humanTime', () => {
  const now = new Date(2026, 11, 14, 18, 0).getTime()
  test('recent', () => {
    expect(humanTime(now - 20_000, now)).toBe('just now')
    expect(humanTime(now - 12 * 60_000, now)).toBe('12 min ago')
    expect(humanTime(now - 60 * 60_000, now)).toBe('1 hour ago')
    expect(humanTime(now - 5 * 3600_000, now)).toBe('5 hours ago')
  })
  test('dates', () => {
    expect(humanTime(new Date(2026, 11, 2, 9).getTime(), now)).toBe('dec 2nd')
    expect(humanTime(new Date(2026, 10, 11, 9).getTime(), now)).toBe('nov 11th')
    expect(humanTime(new Date(2025, 0, 23, 9).getTime(), now)).toBe('jan 23rd, 2025')
  })
})

test('initials and display labels', () => {
  expect(initials('Sam Amanat')).toBe('SA')
  expect(initials('sam.amanat')).toBe('SA')
  expect(initials('vince')).toBe('VI')
  expect(initials('  ')).toBe('?')
  expect(displayLabel('tv', 65)).toBe('65" TV')
  expect(displayLabel('projector', 120)).toBe('Projector, 120"')
  expect(displayLabel(null, null)).toBeNull()
})
