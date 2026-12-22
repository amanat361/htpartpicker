import { describe, expect, test } from 'bun:test'
import { SPEC_SCHEMAS, REQUIRED_SPEC_KEYS, catalogProductSchema } from '@/lib/catalog/schemas'
import { CATEGORY_KEYS } from '@/lib/catalog/types'
import { draftFromSpecs, plainIssue, specFields, specSections, specsFromDraft } from './spec-fields'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

describe('specSections', () => {
  for (const category of CATEGORY_KEYS) {
    test(`${category}: every schema key exactly once`, () => {
      const keys = specFields(category).map((f) => f.key)
      expect(new Set(keys).size).toBe(keys.length)
      expect([...keys].sort()).toEqual(Object.keys(SPEC_SCHEMAS[category].shape).sort())
    })
    test(`${category}: required keys are not nullable`, () => {
      for (const f of specFields(category)) {
        const required = (REQUIRED_SPEC_KEYS[category] as readonly string[]).includes(f.key)
        expect(f.nullable).toBe(!required)
      }
    })
  }

  test('kinds come from the schema', () => {
    const tv = Object.fromEntries(specFields('tv').map((f) => [f.key, f]))
    expect(tv.sizeIn).toMatchObject({ kind: 'number', integer: false, exclusiveMin: true, nullable: false })
    expect(tv.hdmiPorts).toMatchObject({ kind: 'number', integer: true, min: 0, exclusiveMin: false })
    expect(tv.panel).toMatchObject({ kind: 'enum' })
    expect(tv.hdr).toMatchObject({ kind: 'enumList', options: ['Dolby Vision', 'HDR10', 'HDR10+', 'HLG'] })
    expect(tv.earc).toMatchObject({ kind: 'boolean', nullable: true })
    const rx = Object.fromEntries(specFields('receiver').map((f) => [f.key, f]))
    expect(rx.streaming).toMatchObject({ kind: 'textList' })
    expect(rx.kind).toMatchObject({ kind: 'enum', optionLabels: { AVR: 'AV receiver' } })
    const bar = Object.fromEntries(specFields('soundbar').map((f) => [f.key, f]))
    expect(bar.channels).toMatchObject({ kind: 'text' })
    expect(bar.channels.kind === 'text' && bar.channels.pattern).toBeTruthy()
  })

  test('combined spec rows split into labelled fields', () => {
    const sp = Object.fromEntries(specFields('speaker').map((f) => [f.key, f]))
    expect(sp.freqLowHz.label).toBe('Frequency response, low')
    expect(sp.depthIn).toMatchObject({ label: 'Depth', unit: 'in' })
    expect(specSections('projector').map((s) => s.title)).toContain('Placement')
  })
})

describe('draft round trip', () => {
  const dir = join(import.meta.dir, '../../data/catalog')
  for (const category of CATEGORY_KEYS) {
    test(`${category}: catalog rows survive draft -> specs`, () => {
      let rows: { specs: Record<string, unknown>; category: string }[] = []
      try {
        const raw = JSON.parse(readFileSync(join(dir, `${category}.json`), 'utf8'))
        rows = Array.isArray(raw) ? raw : (raw.products ?? [])
      } catch {
        return
      }
      for (const row of rows.slice(0, 15)) {
        const back = specsFromDraft(category, draftFromSpecs(category, row.specs))
        const parsed = catalogProductSchema.safeParse(row)
        if (!parsed.success) continue
        expect(back).toEqual(parsed.data.specs as Record<string, unknown>)
      }
    })
  }

  test('empty input is null, bad numbers fail validation', () => {
    const draft = draftFromSpecs('tv', null)
    expect(draft.sizeIn).toBe('')
    expect(draft.earc).toBeNull()
    draft.sizeIn = '65'
    draft.refreshHz = 'abc'
    const specs = specsFromDraft('tv', draft)
    expect(specs.sizeIn).toBe(65)
    expect(specs.peakBrightnessNits).toBeNull()
    expect(Number.isNaN(specs.refreshHz)).toBe(true)
    const r = SPEC_SCHEMAS.tv.safeParse(specs)
    expect(r.success).toBe(false)
  })

  test('plainIssue', () => {
    expect(plainIssue('Invalid input: expected number, received NaN')).toBe('Enter a number.')
    expect(plainIssue('Too small: expected number to be >0')).toBe('Must be more than 0.')
  })
})
