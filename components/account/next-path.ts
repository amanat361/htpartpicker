/**
 * Where to send someone after they sign in: the `?next=` path when it is a same-site path, else
 * /account. Rejects absolute and protocol-relative URLs (open redirects) and the auth pages
 * themselves (loops).
 */
export const DEFAULT_NEXT = '/account'

export function safeNext(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_NEXT
  let value = raw.trim()
  try {
    value = decodeURIComponent(value)
  } catch {
    return DEFAULT_NEXT
  }
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return DEFAULT_NEXT
  // Control characters can smuggle a scheme past the checks above in some browsers.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) return DEFAULT_NEXT
  const path = value.split(/[?#]/)[0] ?? ''
  if (path === '/signin' || path === '/signup' || path.startsWith('/auth/')) return DEFAULT_NEXT
  return value
}

/** "/signin" plus the next path when it isn't the default. */
export function withNext(base: '/signin' | '/signup', next: string): string {
  return next === DEFAULT_NEXT ? base : `${base}?next=${encodeURIComponent(next)}`
}
