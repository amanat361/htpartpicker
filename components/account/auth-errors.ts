/**
 * Sign-in, sign-up and password-change errors in plain words, attached to the field they are
 * about. Wrong email and wrong password read the same on purpose: saying which one was wrong
 * would tell anyone whether an email has an account.
 */
export type AuthField = 'email' | 'password' | 'currentPassword' | 'newPassword' | 'form'

export type AuthError = { field: AuthField; message: string; signInInstead?: boolean }

type UserError = { error: string; minimumLength?: number; maximumLength?: number; retryAfterMs?: number }

function seconds(ms: number | undefined): string {
  const s = Math.max(1, Math.ceil((ms ?? 30_000) / 1000))
  return s >= 90 ? `${Math.ceil(s / 60)} minutes` : `${s} seconds`
}

export function authErrorOf(
  mode: 'signin' | 'signup' | 'change',
  e: UserError
): AuthError {
  const pw: AuthField = mode === 'change' ? 'newPassword' : 'password'
  switch (e.error) {
    case 'INVALID_EMAIL':
    case 'USERNAME_TOO_SHORT':
    case 'USERNAME_TOO_LONG':
    case 'USERNAME_HAS_SURROUNDING_WHITESPACE':
    case 'USERNAME_HAS_INVALID_CHARACTERS':
      return { field: 'email', message: 'Enter an email like you@example.com.' }
    case 'USERNAME_TAKEN':
      return { field: 'email', message: 'There is already an account for this email.', signInInstead: true }
    case 'INVALID_CREDENTIALS':
    case 'USER_NOT_FOUND':
      return mode === 'change'
        ? { field: 'currentPassword', message: "That isn't your current password." }
        : { field: 'form', message: "That email and password don't match. Check both and try again." }
    case 'PASSWORD_TOO_SHORT':
      return mode === 'signin'
        ? { field: 'form', message: "That email and password don't match. Check both and try again." }
        : { field: pw, message: `Use at least ${e.minimumLength ?? 10} characters.` }
    case 'PASSWORD_TOO_LONG':
      return { field: pw, message: `Use at most ${e.maximumLength ?? 64} characters.` }
    case 'PASSWORD_HAS_SURROUNDING_WHITESPACE':
      return { field: pw, message: 'Remove the spaces at the start or end.' }
    case 'PASSWORD_TOO_COMMON':
      return { field: pw, message: 'That password is too common. Pick one that is harder to guess.' }
    case 'RATE_LIMITED':
      return mode === 'signup'
        ? { field: 'form', message: `Too many new accounts right now. Wait ${seconds(e.retryAfterMs)} and try again.` }
        : { field: 'form', message: `Too many tries. Wait ${seconds(e.retryAfterMs)} and try again.` }
    case 'NOT_LOGGED_IN':
      return { field: 'form', message: 'Your session ended. Sign in again, then change your password.' }
    case 'NETWORK_ERROR':
      return { field: 'form', message: "We couldn't reach the server. Check your connection and try again." }
    default:
      return { field: 'form', message: 'Something went wrong on our side. Try again in a moment.' }
  }
}
