import { isValidElement, type ReactNode } from 'react'

/** SVG attributes React spells in camelCase that stay camelCase in markup. */
const KEEP_CASE = new Set(['viewBox', 'preserveAspectRatio', 'gradientUnits', 'gradientTransform'])

const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/**
 * Serializes a hook-free SVG element tree to markup, calling function components along the way.
 * For next/og, which takes SVG as an <img> data URI, without pulling react-dom/server into a
 * server route. Only what the product art uses: host elements, fragments, arrays, text.
 */
export function svgString(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return esc(String(node))
  if (Array.isArray(node)) return node.map(svgString).join('')
  if (!isValidElement(node)) return ''
  const { type } = node
  const props = (node.props ?? {}) as Record<string, unknown>
  if (typeof type === 'function') return svgString((type as (p: unknown) => ReactNode)(props))
  if (typeof type !== 'string') return svgString(props.children as ReactNode)

  let attrs = ''
  for (const [k, v] of Object.entries(props)) {
    if (k === 'children' || k === 'key' || k === 'className' || v === undefined || v === null || v === false) continue
    if (k === 'style' && typeof v === 'object') {
      const css = Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x !== undefined && x !== null)
        .map(([p, x]) => `${kebab(p)}:${String(x)}`)
        .join(';')
      if (css) attrs += ` style="${esc(css)}"`
      continue
    }
    attrs += ` ${KEEP_CASE.has(k) || k.startsWith('aria') ? k : kebab(k)}="${esc(String(v))}"`
  }
  return `<${type}${attrs}>${svgString(props.children as ReactNode)}</${type}>`
}

/** A data URI for an <img src>. */
export function svgDataUri(node: ReactNode): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgString(node))}`
}
