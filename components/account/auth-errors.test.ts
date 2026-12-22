import { expect, test } from 'bun:test'
import { isEmail, normalizeEmail } from '@/convex/lib/email'
import { signInEmail, signInLink } from '@/convex/lib/signInEmail'
import { authMessage, thrownCode } from './auth-errors'

test('rate limits say how long to wait', () => {
  expect(authMessage('RATE_LIMITED', 4200)).toContain('Wait 5 seconds')
  expect(authMessage('RATE_LIMITED', 600_000)).toContain('Wait 10 minutes')
  expect(authMessage('RATE_LIMITED', 5 * 3_600_000)).toContain('Wait 5 hours')
})

test('network and server failures read differently', () => {
  expect(authMessage(thrownCode(new TypeError('fetch failed')))).toContain('Check your connection')
  expect(authMessage(thrownCode(new Error('boom')))).toContain('Something went wrong on our side')
})

test('emails are matched whatever their case', () => {
  expect(normalizeEmail('  Someone@Example.COM ')).toBe('someone@example.com')
})

test('isEmail catches typos and characters the mail service refuses', () => {
  for (const ok of ['a@b.co', 'first.last+tag@mail.example.com']) expect(isEmail(ok)).toBe(true)
  for (const bad of ['', 'a', 'a@b', 'a@b.', '@b.co', 'a b@c.co', 'a@b@c.co', 'é@b.co', 'a@[127.0.0.1]', `${'a'.repeat(250)}@b.co`]) {
    expect(isEmail(bad)).toBe(false)
  }
})

test('the sign-in email carries the code as text and in a link that keeps it out of server logs', () => {
  const link = signInLink('https://www.htpartpicker.com/', '012345')
  expect(link).toBe('https://www.htpartpicker.com/signin#code=012345')
  const mail = signInEmail('https://www.htpartpicker.com', '012345')
  expect(mail.subject).toStartWith('012345')
  for (const body of [mail.text, mail.html]) {
    expect(body).toContain('012345')
    expect(body).toContain(link)
  }
})
