'use client'

import { DEFAULT_MIN_PASSWORD_LENGTH } from '@convex-dev/auth/methods/username-password'
import { useConvexAuth, useQuery } from 'convex/react'
import { CircleAlert, FolderCheck } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { Description, ErrorMessage, Field, FieldGroup, Label } from '@/components/catalyst/fieldset'
import { Input } from '@/components/catalyst/input'
import { TextLink } from '@/components/catalyst/text'
import { useViewer } from '@/components/shell/use-viewer'
import { api } from '@/convex/_generated/api'
import { isEmail, useAccountAuth } from '@/lib/auth/client'
import { pluralize } from '@/lib/ui/format'
import { authErrorOf, type AuthError, type AuthField } from './auth-errors'
import { AuthFrame } from './auth-frame'
import { safeNext, withNext } from './next-path'
import { PasswordInput } from './password-input'

type Mode = 'signin' | 'signup'

// `pending` while the server checks the details, `finishing` once the session exists and the page
// waits for it to reach the live connection before moving on.
const COPY: Record<Mode, { title: string; subtitle?: string; submit: string; pending: string; finishing: string }> = {
  signin: { title: 'Sign in', submit: 'Sign in', pending: 'Signing in', finishing: 'Opening your account' },
  signup: {
    title: 'Create your account',
    subtitle: 'Keep your builds on every device, publish them and vote.',
    submit: 'Create account',
    pending: 'Creating account',
    finishing: 'Opening your account',
  },
}

/**
 * Email + password sign in / sign up. Signing in goes through `useAccountAuth`, which carries an
 * anonymous visitor's builds into the account; the form says so when there are builds to carry.
 * Sends the visitor back to `?next=` (same-site paths only) once the session is an account.
 */
export function AuthForm({ mode }: { mode: Mode }) {
  const copy = COPY[mode]
  const router = useRouter()
  const params = useSearchParams()
  const next = safeNext(params.get('next'))
  const viewer = useViewer()
  const { isAuthenticated } = useConvexAuth()
  const carry = useQuery(api.account.carryOver, isAuthenticated ? {} : 'skip')
  const { signIn, signUp } = useAccountAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Partial<Record<AuthField, AuthError>>>({})
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [failedOnce, setFailedOnce] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  // Signed in (now, or already when the page opened): go where they were headed.
  useEffect(() => {
    if (viewer.status === 'user') {
      router.replace(next)
    }
  }, [viewer.status, next, router])

  const fail = (error: AuthError) => {
    setErrors({ [error.field]: error })
    if (error.field === 'email') emailRef.current?.focus()
    else if (error.field === 'password') passwordRef.current?.focus()
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    const cleanEmail = email.trim()
    if (cleanEmail === '') return fail({ field: 'email', message: 'Enter your email.' })
    if (!isEmail(cleanEmail.toLowerCase())) return fail(authErrorOf(mode, { error: 'INVALID_EMAIL' }))
    if (password === '') return fail({ field: 'password', message: 'Enter your password.' })
    if (mode === 'signup' && password.length < DEFAULT_MIN_PASSWORD_LENGTH) {
      return fail(authErrorOf('signup', { error: 'PASSWORD_TOO_SHORT', minimumLength: DEFAULT_MIN_PASSWORD_LENGTH }))
    }
    setErrors({})
    setSubmitting(true)
    try {
      const result = mode === 'signin' ? await signIn(cleanEmail, password) : await signUp(cleanEmail, password)
      if (result.status === 'complete') {
        setDone(true)
        return
      }
      const error = authErrorOf(mode, result.userError as { error: string })
      if (mode === 'signin' && error.field === 'form' && result.userError.error !== 'RATE_LIMITED') setFailedOnce(true)
      fail(error)
    } catch {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
      fail(authErrorOf(mode, { error: offline ? 'NETWORK_ERROR' : 'OTHER_ERROR' }))
    } finally {
      setSubmitting(false)
    }
  }

  const busy = submitting || done
  const formError = errors.form
  const emailError = errors.email
  const passwordError = errors.password
  // Kept while auth reloads mid-submit (the query skips then), so the note doesn't blink out.
  const [lastCarry, setLastCarry] = useState(carry)
  if (carry !== undefined && carry !== lastCarry) setLastCarry(carry)
  const shownCarry = carry ?? (busy ? lastCarry : undefined)
  const carried = shownCarry && shownCarry.builds > 0 ? shownCarry : null

  return (
    <AuthFrame title={copy.title} subtitle={copy.subtitle}>
      <form onSubmit={onSubmit} noValidate className="mt-8">
        {carried && (
          <div className="mb-6 flex gap-3 rounded-lg bg-accent-soft px-3.5 py-3">
            <FolderCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-ink" strokeWidth={1.9} />
            <div className="min-w-0 text-sm/5">
              <p className="font-medium text-fg">
                {carried.builds === 1 ? 'Your build comes with you' : `Your ${pluralize(carried.builds, 'build')} come with you`}
              </p>
              <p className="mt-0.5 truncate text-fg-muted">{carried.names.join(', ')}</p>
            </div>
          </div>
        )}

        {formError && (
          <div role="alert" className="mb-6 flex gap-2.5 rounded-lg bg-err-soft px-3.5 py-3 text-sm/5 text-fg">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-err" strokeWidth={1.9} />
            <p>
              {formError.message}
              {failedOnce && mode === 'signin' && (
                <span className="mt-1 block text-fg-muted">We can&apos;t reset passwords by email yet, so check your password manager for this site.</span>
              )}
            </p>
          </div>
        )}

        <FieldGroup className="space-y-6">
          <Field>
            <Label>Email</Label>
            <Input
              ref={emailRef}
              type="email"
              name="email"
              autoComplete={mode === 'signin' ? 'username' : 'email'}
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              invalid={!!emailError}
              disabled={busy}
              onChange={(e) => {
                setEmail(e.target.value)
                if (errors.email || errors.form) setErrors({})
              }}
            />
            {emailError && (
              <ErrorMessage>
                {emailError.message}
                {emailError.signInInstead && (
                  <>
                    {' '}
                    <TextLink href={withNext('/signin', next)}>Sign in instead</TextLink>
                  </>
                )}
              </ErrorMessage>
            )}
          </Field>
          <Field>
            <Label>Password</Label>
            {mode === 'signup' && !passwordError && (
              <Description>
                At least {DEFAULT_MIN_PASSWORD_LENGTH} characters. Save it in your password manager: we can&apos;t reset a forgotten password yet.
              </Description>
            )}
            <PasswordInput
              ref={passwordRef}
              name="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              invalid={!!passwordError}
              disabled={busy}
              onChange={(e) => {
                setPassword(e.target.value)
                if (errors.password || errors.form) setErrors({})
              }}
            />
            {passwordError && <ErrorMessage>{passwordError.message}</ErrorMessage>}
          </Field>
        </FieldGroup>

        <Button type="submit" className="mt-8 w-full" disabled={busy}>
          {done ? `${copy.finishing}…` : submitting ? `${copy.pending}…` : copy.submit}
        </Button>

        <p className="mt-6 text-sm/6 text-fg-muted">
          {mode === 'signin' ? (
            <>
              New here? <TextLink href={withNext('/signup', next)}>Create an account</TextLink>
            </>
          ) : (
            <>
              Have an account? <TextLink href={withNext('/signin', next)}>Sign in</TextLink>
            </>
          )}
        </p>
      </form>
    </AuthFrame>
  )
}

/** Same frame with field-shaped placeholders while search params resolve. */
export function AuthFormSkeleton({ mode }: { mode: Mode }) {
  const copy = COPY[mode]
  return (
    <AuthFrame title={copy.title} subtitle={copy.subtitle}>
      <div aria-hidden="true" className="mt-8 space-y-6">
        {[0, 1].map((i) => (
          <div key={i}>
            <div className="h-5 w-16 rounded bg-fg/7" />
            <div className="mt-3 h-11 rounded-lg bg-panel ring-1 ring-border-strong sm:h-9" />
          </div>
        ))}
        <div className="h-11 rounded-lg bg-accent/40 sm:h-9" />
      </div>
    </AuthFrame>
  )
}
