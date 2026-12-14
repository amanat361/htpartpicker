import { expect, test } from 'bun:test'
import { authErrorOf } from './auth-errors'

test('wrong email and wrong password read the same on sign in', () => {
  const a = authErrorOf('signin', { error: 'INVALID_CREDENTIALS' })
  const b = authErrorOf('signin', { error: 'USER_NOT_FOUND' })
  expect(a).toEqual(b)
  expect(a.field).toBe('form')
})

test('sign up errors land on their field', () => {
  expect(authErrorOf('signup', { error: 'USERNAME_TAKEN' })).toMatchObject({ field: 'email', signInInstead: true })
  expect(authErrorOf('signup', { error: 'PASSWORD_TOO_SHORT', minimumLength: 10 }).message).toBe('Use at least 10 characters.')
  expect(authErrorOf('change', { error: 'PASSWORD_TOO_COMMON' }).field).toBe('newPassword')
  expect(authErrorOf('change', { error: 'INVALID_CREDENTIALS' }).field).toBe('currentPassword')
})

test('rate limit and unknown', () => {
  expect(authErrorOf('signin', { error: 'RATE_LIMITED', retryAfterMs: 4200 }).message).toBe('Too many tries. Wait 5 seconds and try again.')
  expect(authErrorOf('signin', { error: 'RATE_LIMITED', retryAfterMs: 600_000 }).message).toContain('10 minutes')
  expect(authErrorOf('signin', { error: 'OTHER_ERROR' }).field).toBe('form')
})

test('sign-up throttle, network and server failures read differently', () => {
  expect(authErrorOf('signup', { error: 'RATE_LIMITED', retryAfterMs: 120_000 }).message).toBe(
    'Too many new accounts right now. Wait 2 minutes and try again.'
  )
  expect(authErrorOf('signin', { error: 'NETWORK_ERROR' }).message).toContain('Check your connection')
  expect(authErrorOf('signup', { error: 'OTHER_ERROR' }).message).toBe('Something went wrong on our side. Try again in a moment.')
})
