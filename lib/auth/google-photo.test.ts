import { expect, test } from 'bun:test'
import { googlePhotoUrl } from '@/convex/lib/googlePhoto'

test('asks Google for a larger picture', () => {
  expect(googlePhotoUrl('https://lh3.googleusercontent.com/a/ABC=s96-c')).toBe('https://lh3.googleusercontent.com/a/ABC=s384-c')
  expect(googlePhotoUrl('https://lh3.googleusercontent.com/a/ABC')).toBe('https://lh3.googleusercontent.com/a/ABC')
})

test('refuses anything that is not a Google image', () => {
  for (const url of [undefined, '', 'nope', 'http://lh3.googleusercontent.com/a', 'https://example.com/a=s96-c', 'https://googleusercontent.com.evil.com/a', 'https://evilgoogleusercontent.com/a', 'https://lh3.googleusercontent.com:8443/a'])
    expect(googlePhotoUrl(url)).toBeNull()
})
