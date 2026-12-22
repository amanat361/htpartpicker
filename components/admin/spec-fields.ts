/**
 * The admin product editor's spec form, generated from the category's zod spec schema
 * (SPEC_SCHEMAS in lib/catalog). The schema says what each field is (integer, number, enum,
 * boolean, enum list, text list, pattern) and whether it may be null; the product page's spec
 * sections (components/product/spec-sections.ts) give labels, units, hints and grouping, so the
 * editor reads like the page it feeds.
 *
 * While editing, numbers and text are kept as strings (so "1." can be typed); `specsFromDraft`
 * converts them back. Empty input means null (unknown), never 0.
 */
import { z } from 'zod'
import { SPEC_SECTIONS, type SpecRow } from '@/components/product/spec-sections'
import { SPEC_SCHEMAS } from '@/lib/catalog/schemas'
import { type Category } from '@/lib/catalog/types'

export type SpecField =
  | (FieldBase & { kind: 'number'; integer: boolean; min: number | null; exclusiveMin: boolean })
  | (FieldBase & { kind: 'text'; pattern: string | null })
  | (FieldBase & { kind: 'enum'; options: string[]; optionLabels: Record<string, string> })
  | (FieldBase & { kind: 'boolean' })
  | (FieldBase & { kind: 'enumList'; options: string[] })
  | (FieldBase & { kind: 'textList' })

type FieldBase = {
  key: string
  label: string
  unit?: string
  hint?: string
  /** null allowed (unknown). Required keys (size, type, role...) are not nullable. */
  nullable: boolean
}

export type SpecSectionFields = { title: string; fields: SpecField[] }

/** Draft values: strings for number/text inputs, real values for the rest. */
export type SpecDraftValue = string | boolean | null | string[]
export type SpecDraft = Record<string, SpecDraftValue>

// ---------------------------------------------------------------------------
// Labels for keys that the spec sheet shows combined into one row
// ---------------------------------------------------------------------------

const COMBINED: Record<string, { label: string; unit?: string }> = {
  widthIn: { label: 'Width', unit: 'in' },
  heightIn: { label: 'Height', unit: 'in' },
  depthIn: { label: 'Depth', unit: 'in' },
  throwRatioMin: { label: 'Throw ratio, shortest' },
  throwRatioMax: { label: 'Throw ratio, longest' },
  freqLowHz: { label: 'Frequency response, low', unit: 'Hz' },
  freqHighHz: { label: 'Frequency response, high', unit: 'Hz' },
  powerMinW: { label: 'Recommended power, min', unit: 'W' },
  powerMaxW: { label: 'Recommended power, max', unit: 'W' },
}

/** The keys a spec sheet row stands for, in order. */
function keysOf(row: SpecRow): string[] {
  switch (row.format) {
    case 'dims2':
      return ['widthIn', 'heightIn']
    case 'dims3':
      return ['widthIn', 'heightIn', 'depthIn']
    case 'throw':
      return ['throwRatioMin', 'throwRatioMax']
    case 'freqRange':
      return ['freqLowHz', 'freqHighHz']
    case 'powerRange':
      return ['powerMinW', 'powerMaxW']
    default:
      return [row.key]
  }
}

function humanize(key: string): string {
  const words = key
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .replace(/([0-9])([A-Za-z])/g, '$1 $2')
    .toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

// ---------------------------------------------------------------------------
// Schema introspection (via zod's JSON Schema export, the public API)
// ---------------------------------------------------------------------------

type Json = {
  type?: string | string[]
  anyOf?: Json[]
  enum?: string[]
  items?: Json
  minimum?: number
  exclusiveMinimum?: number
  pattern?: string
}

/** Flatten nullable wrappers: returns the non-null branch and whether null is allowed. */
function unwrap(node: Json): { node: Json; nullable: boolean } {
  if (node.anyOf) {
    let nullable = false
    let inner: Json | null = null
    for (const branch of node.anyOf) {
      const u = unwrap(branch)
      if (u.node.type === 'null') nullable = true
      else {
        inner = u.node
        nullable ||= u.nullable
      }
    }
    return { node: inner ?? { type: 'null' }, nullable }
  }
  if (Array.isArray(node.type)) {
    const types = node.type.filter((t) => t !== 'null')
    return { node: { ...node, type: types[0] }, nullable: types.length !== node.type.length }
  }
  return { node, nullable: false }
}

function fieldFromJson(key: string, json: Json, meta: { label: string; unit?: string; hint?: string; labels?: Readonly<Record<string, string>> }): SpecField {
  const { node, nullable } = unwrap(json)
  const base = { key, label: meta.label, unit: meta.unit, hint: meta.hint, nullable }
  if (node.type === 'integer' || node.type === 'number') {
    const exclusiveMin = node.exclusiveMinimum !== undefined
    return {
      ...base,
      kind: 'number',
      integer: node.type === 'integer',
      min: node.exclusiveMinimum ?? node.minimum ?? null,
      exclusiveMin,
    }
  }
  if (node.type === 'boolean') return { ...base, kind: 'boolean' }
  if (node.type === 'array') {
    const items = node.items ?? {}
    if (items.enum) return { ...base, kind: 'enumList', options: items.enum }
    return { ...base, kind: 'textList' }
  }
  if (node.enum) {
    return { ...base, kind: 'enum', options: node.enum, optionLabels: { ...meta.labels } }
  }
  return { ...base, kind: 'text', pattern: node.pattern ?? null }
}

const cache = new Map<Category, SpecSectionFields[]>()

/** The editor's spec sections for a category: every schema key exactly once. */
export function specSections(category: Category): SpecSectionFields[] {
  const hit = cache.get(category)
  if (hit) return hit
  const json = z.toJSONSchema(SPEC_SCHEMAS[category]) as { properties: Record<string, Json> }
  const props = json.properties
  const placed = new Set<string>()
  const sections: SpecSectionFields[] = []

  for (const section of SPEC_SECTIONS[category]) {
    const fields: SpecField[] = []
    for (const row of section.rows) {
      const keys = keysOf(row)
      for (const key of keys) {
        if (!(key in props) || placed.has(key)) continue
        placed.add(key)
        const combined = keys.length > 1 ? COMBINED[key] : undefined
        const meta = combined
          ? { label: combined.label, unit: combined.unit, hint: key === keys[0] ? row.hint : undefined }
          : { label: row.label, unit: row.unit, hint: row.hint, labels: row.labels }
        fields.push(fieldFromJson(key, props[key]!, meta))
      }
    }
    if (fields.length > 0) sections.push({ title: section.title, fields })
  }

  const rest = Object.keys(props).filter((k) => !placed.has(k))
  if (rest.length > 0) {
    sections.push({
      title: 'Other',
      fields: rest.map((key) => fieldFromJson(key, props[key]!, { label: COMBINED[key]?.label ?? humanize(key), unit: COMBINED[key]?.unit })),
    })
  }
  cache.set(category, sections)
  return sections
}

export function specFields(category: Category): SpecField[] {
  return specSections(category).flatMap((s) => s.fields)
}

// ---------------------------------------------------------------------------
// Draft <-> specs
// ---------------------------------------------------------------------------

/** Editable draft from stored specs (missing keys read as null). */
export function draftFromSpecs(category: Category, specs: Record<string, unknown> | null): SpecDraft {
  const out: SpecDraft = {}
  for (const f of specFields(category)) {
    const raw = specs?.[f.key]
    switch (f.kind) {
      case 'number':
        out[f.key] = typeof raw === 'number' ? String(raw) : ''
        break
      case 'text':
        out[f.key] = typeof raw === 'string' ? raw : ''
        break
      case 'enum':
        out[f.key] = typeof raw === 'string' ? raw : ''
        break
      case 'boolean':
        out[f.key] = typeof raw === 'boolean' ? raw : null
        break
      case 'enumList':
      case 'textList':
        out[f.key] = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : null
        break
    }
  }
  return out
}

/**
 * Specs object for saving. Empty strings become null; numbers that don't parse are passed
 * through as NaN so validation reports them on the right field instead of silently nulling.
 */
export function specsFromDraft(category: Category, draft: SpecDraft): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of specFields(category)) {
    const value = draft[f.key]
    switch (f.kind) {
      case 'number': {
        const s = typeof value === 'string' ? value.trim().replace(/,/g, '') : ''
        out[f.key] = s === '' ? null : Number(s)
        break
      }
      case 'text':
      case 'enum': {
        const s = typeof value === 'string' ? value.trim() : ''
        out[f.key] = s === '' ? null : s
        break
      }
      case 'boolean':
        out[f.key] = typeof value === 'boolean' ? value : null
        break
      case 'enumList':
      case 'textList':
        out[f.key] = Array.isArray(value) ? value : null
        break
    }
  }
  return out
}

/** Plain-words version of a zod issue message for the editor. */
export function plainIssue(message: string): string {
  if (/expected number, received NaN/i.test(message)) return 'Enter a number.'
  if (/expected (number|string|boolean|array), received null/i.test(message)) return 'Required.'
  if (/expected int/i.test(message)) return 'Use a whole number.'
  if (/Too small: expected number to be >0/i.test(message)) return 'Must be more than 0.'
  if (/Too small: expected number to be >=0/i.test(message)) return "Can't be negative."
  if (/Too small: expected string to have >=1/i.test(message)) return 'Required.'
  if (/Invalid option/i.test(message)) return 'Pick one of the options.'
  if (/Invalid URL|must be http/i.test(message)) return 'Enter a full link starting with https://'
  if (/kebab-case/i.test(message)) return 'Use lowercase letters, numbers and single dashes.'
  if (/expected YYYY-MM-DD/i.test(message)) return 'Pick a date.'
  const big = /Too big: expected number to be <=?(\d+)/i.exec(message)
  if (big) return `Must be ${big[1]} or less.`
  const tooSmall = /Too small: expected number to be >=(\d+)/i.exec(message)
  if (tooSmall && tooSmall[1] !== '0') return `Must be ${tooSmall[1]} or more.`
  if (/Too big: expected array to have <=(\d+)/i.test(message)) return `Keep it to ${/<=(\d+)/.exec(message)![1]} or fewer.`
  if (/expected a layout like/i.test(message)) return 'Use a layout like 5.1.2.'
  return message.charAt(0).toUpperCase() + message.slice(1)
}
