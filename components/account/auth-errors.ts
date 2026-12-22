/** Sign-in errors in plain words: what happened and what to do next. */

export type AuthErrorCode =
  | 'INVALID_EMAIL'
  | 'RATE_LIMITED'
  | 'WRONG_CODE'
  | 'EXPIRED'
  | 'TOO_MANY_TRIES'
  | 'GOOGLE_CANCELLED'
  | 'GOOGLE_FAILED'
  | 'NETWORK_ERROR'
  | 'OTHER_ERROR'

function wait(ms: number | undefined): string {
  const s = Math.max(1, Math.ceil((ms ?? 60_000) / 1000))
  if (s < 90) return `${s} seconds`
  const m = Math.ceil(s / 60)
  return m < 90 ? `${m} minutes` : `${Math.ceil(m / 60)} hours`
}

export function authMessage(code: AuthErrorCode, retryAfterMs?: number): string {
  switch (code) {
    case 'INVALID_EMAIL':
      return 'Enter an email like you@example.com.'
    case 'RATE_LIMITED':
      return `Too many codes asked for. Wait ${wait(retryAfterMs)}, or continue with Google.`
    case 'WRONG_CODE':
      return "That isn't the code we sent. Check the newest email and try again."
    case 'EXPIRED':
      return 'That code has expired. Send a new one.'
    case 'TOO_MANY_TRIES':
      return 'Too many wrong tries. Send a new code.'
    case 'GOOGLE_CANCELLED':
      return 'You left Google before finishing. Try again, or use your email.'
    case 'GOOGLE_FAILED':
      return "Google sign-in didn't finish. Try again, or use your email."
    case 'NETWORK_ERROR':
      return "We couldn't reach the server. Check your connection and try again."
    default:
      return 'Something went wrong on our side. Try again in a moment.'
  }
}

/** A thrown call: a failed fetch means the network, anything else is ours. */
export function thrownCode(error: unknown): AuthErrorCode {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  return offline || error instanceof TypeError ? 'NETWORK_ERROR' : 'OTHER_ERROR'
}
