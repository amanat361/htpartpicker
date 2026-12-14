import { expect, test } from 'bun:test'
import { safeNext, withNext } from './next-path'

test('safeNext keeps same-site paths', () => {
  expect(safeNext('/build')).toBe('/build')
  expect(safeNext('/products/tvs?sort=price#x')).toBe('/products/tvs?sort=price#x')
  expect(safeNext(encodeURIComponent('/b/abc'))).toBe('/b/abc')
})

test('safeNext rejects open redirects and loops', () => {
  for (const bad of [null, '', 'https://evil.com', '//evil.com', '/\\evil.com', 'javascript:alert(1)', '/signin', '/signup?next=/x', '/auth/signin', '%E0%A4%A', '/\tx']) {
    expect(safeNext(bad)).toBe('/account')
  }
})

test('withNext', () => {
  expect(withNext('/signin', '/account')).toBe('/signin')
  expect(withNext('/signup', '/build')).toBe('/signup?next=%2Fbuild')
})
