'use client'

import { useOauth } from '@convex-dev/auth/methods/google/react'
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import { CircleAlert, FolderCheck } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { Divider } from '@/components/catalyst/divider'
import { ErrorMessage, Field, Label } from '@/components/catalyst/fieldset'
import { Input } from '@/components/catalyst/input'
import { useViewer } from '@/components/shell/use-viewer'
import { api } from '@/convex/_generated/api'
import { isEmail, normalizeEmail } from '@/convex/lib/email'
import { readPendingCode, useAccountAuth, writePendingCode, type PendingCode } from '@/lib/auth/client'
import { pluralize } from '@/lib/ui/format'
import { authMessage, thrownCode, type AuthErrorCode } from './auth-errors'
import { AuthFrame } from './auth-frame'
import { GoogleLogo } from './google-logo'
import { safeNext } from './next-path'

const TITLE = 'Sign in or sign up'
const SUBTITLE = 'Keep your builds on every device, publish them and vote.'
/** Before another code can be asked for: long enough for the first one to arrive. */
const RESEND_AFTER_S = 30

type Problem = { code: AuthErrorCode; retryAfterMs?: number }

/**
 * One page for signing in and signing up, with Google or a code sent by email. `?next=` (same-site
 * paths only) is where people go afterwards.
 *
 * The email also has a link, `/signin#code=123456`. In the browser that asked for the code it signs
 * straight in. Phones often open it in the mail app's own browser, which can't; there it shows the
 * code to type back where they started.
 */
export function AuthForm() {
  const router = useRouter()
  const next = safeNext(useSearchParams().get('next'))
  const viewer = useViewer()
  const [pending, setPending] = useState<PendingCode | null>(null)
  const [linkCode, setLinkCode] = useState<string | null>(null)

  // Signed in (now, or already when the page opened): go where they were headed.
  useEffect(() => {
    if (viewer.status === 'user') router.replace(next)
  }, [viewer.status, next, router])

  // Pick up a code asked for earlier in this browser, and the code in an emailed link.
  useEffect(() => {
    const read = () => {
      const code = /^#code=(\d{6})$/.exec(window.location.hash)?.[1] ?? null
      if (code !== null) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
        setLinkCode(code)
      }
      const saved = readPendingCode()
      if (saved !== null) setPending(saved)
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])

  if (pending !== null) {
    return (
      <CodeStep
        // A new code is a clean slate: empty field, fresh countdown.
        key={pending.browserSecret}
        pending={pending}
        linkCode={linkCode}
        onResent={(p) => {
          setLinkCode(null)
          setPending(p)
        }}
        onBack={() => {
          writePendingCode(null)
          setLinkCode(null)
          setPending(null)
        }}
      />
    )
  }
  if (linkCode !== null) return <OtherBrowserStep code={linkCode} onStartOver={() => setLinkCode(null)} />
  return <StartStep next={next} signedIn={viewer.status === 'user'} onSent={setPending} />
}

// ---------------------------------------------------------------------------
// Google or email
// ---------------------------------------------------------------------------

function StartStep({ next, signedIn, onSent }: { next: string; signedIn: boolean; onSent: (pending: PendingCode) => void }) {
  const { isLoading } = useConvexAuth()
  const { flowError } = useOauth()
  const { startGoogle } = useAccountAuth()
  const sendCode = useSendCode()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState<'google' | 'email' | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const emailRef = useRef<HTMLInputElement>(null)

  // Back from Google with an error. Hidden once they try something else. The package reads it from
  // the URL before React hydrates, so wait a beat or the first render won't match the server's.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [dismissed, setDismissed] = useState<unknown>(null)
  const googleProblem: Problem | null =
    mounted && flowError !== null && flowError !== dismissed
      ? { code: flowError.error === 'ACCESS_DENIED' ? 'GOOGLE_CANCELLED' : 'GOOGLE_FAILED' }
      : null
  const shown = problem ?? googleProblem
  const emailProblem = shown?.code === 'INVALID_EMAIL' ? shown : null
  const formProblem = emailProblem === null ? shown : null

  const clear = () => {
    setProblem(null)
    setDismissed(flowError)
  }

  // Safari and Firefox restore this page as it was left when someone presses Back on Google's.
  useEffect(() => {
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) setBusy(null)
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])

  const onGoogle = async () => {
    clear()
    setBusy('google')
    try {
      // Stays busy on success: the browser is leaving for Google.
      await startGoogle(`/signin?next=${encodeURIComponent(next)}`)
    } catch (error) {
      setProblem({ code: thrownCode(error) })
      setBusy(null)
    }
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy !== null) return
    clear()
    if (!isEmail(normalizeEmail(email))) {
      setProblem({ code: 'INVALID_EMAIL' })
      emailRef.current?.focus()
      return
    }
    setBusy('email')
    const result = await sendCode(email)
    setBusy(null)
    if ('code' in result) setProblem(result)
    else onSent(result)
  }

  // Back from Google: the package is finishing the sign-in, or the page is about to move on.
  const finishing = isLoading || signedIn
  const disabled = busy !== null || finishing

  return (
    <AuthFrame title={TITLE} subtitle={SUBTITLE}>
      <div className="mt-8">
        <CarryOverNote />
        {formProblem && <FormProblem problem={formProblem} />}
        <Button outline className="w-full" disabled={disabled} onClick={() => void onGoogle()}>
          <GoogleLogo data-slot="icon" />
          {busy === 'google' ? 'Opening Google…' : signedIn ? 'Opening your account…' : 'Continue with Google'}
        </Button>
        <div className="my-6 flex items-center gap-4">
          <Divider className="flex-1" />
          <span className="text-sm/6 text-fg-subtle">or</span>
          <Divider className="flex-1" />
        </div>
        <form onSubmit={(e) => void onSubmit(e)} noValidate>
          <Field>
            <Label>Email</Label>
            <Input
              ref={emailRef}
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              invalid={emailProblem !== null}
              disabled={disabled}
              onChange={(e) => {
                setEmail(e.target.value)
                if (shown !== null) clear()
              }}
            />
            {emailProblem && <ErrorMessage>{authMessage(emailProblem.code)}</ErrorMessage>}
          </Field>
          <Button type="submit" className="mt-6 w-full" disabled={disabled}>
            {busy === 'email' ? 'Sending your code…' : 'Email me a code'}
          </Button>
        </form>
      </div>
    </AuthFrame>
  )
}

/** Ask for a code and remember it in this browser. Resolves to the problem when it didn't send. */
function useSendCode() {
  const requestEmailCode = useMutation(api.auth.requestEmailCode)
  return useCallback(
    async (raw: string): Promise<PendingCode | Problem> => {
      const email = normalizeEmail(raw)
      try {
        const result = await requestEmailCode({ email })
        if (result.status === 'error') return { code: result.error, retryAfterMs: result.retryAfterMs }
        const pending = { email, browserSecret: result.browserSecret, expiresAt: result.expiresAt }
        writePendingCode(pending)
        return pending
      } catch (error) {
        return { code: thrownCode(error) }
      }
    },
    [requestEmailCode]
  )
}

// ---------------------------------------------------------------------------
// The code
// ---------------------------------------------------------------------------

function CodeStep({
  pending,
  linkCode,
  onResent,
  onBack,
}: {
  pending: PendingCode
  linkCode: string | null
  onResent: (pending: PendingCode) => void
  onBack: () => void
}) {
  const { submitCode } = useAccountAuth()
  const sendCode = useSendCode()
  const [code, setCode] = useState(linkCode ?? '')
  const [state, setState] = useState<'idle' | 'checking' | 'sending' | 'done'>('idle')
  const [problem, setProblem] = useState<Problem | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const inFlight = useRef(false)

  const [wait, setWait] = useState(RESEND_AFTER_S)
  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const submit = useCallback(
    async (value: string) => {
      if (inFlight.current) return
      inFlight.current = true
      setProblem(null)
      setState('checking')
      try {
        const error = await submitCode(pending, value)
        if (error === null) {
          setState('done')
          return
        }
        setProblem({ code: error })
        // This code can't work any more, so don't make them wait for the next one.
        if (error !== 'WRONG_CODE') setWait(0)
      } catch (error) {
        setProblem({ code: thrownCode(error) })
      } finally {
        inFlight.current = false
      }
      setState('idle')
      requestAnimationFrame(() => inputRef.current?.select())
    },
    [pending, submitCode]
  )

  // Opened from the emailed link: the code is already here.
  const usedLink = useRef<string | null>(null)
  useEffect(() => {
    if (linkCode === null || usedLink.current === linkCode) return
    usedLink.current = linkCode
    setCode(linkCode)
    void submit(linkCode)
  }, [linkCode, submit])

  const resend = async () => {
    setProblem(null)
    setState('sending')
    const result = await sendCode(pending.email)
    setState('idle')
    if ('code' in result) setProblem(result)
    else onResent(result)
  }

  const busy = state !== 'idle'
  return (
    <AuthFrame
      title="Check your email"
      subtitle={
        <>
          We sent a 6-digit code to <span className="font-medium break-words text-fg">{pending.email}</span>. It works for 10 minutes.
        </>
      }
    >
      <form
        className="mt-8"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (code.length === 6) void submit(code)
          else inputRef.current?.focus()
        }}
      >
        <CarryOverNote />
        <Field>
          <Label>Code</Label>
          <Input
            ref={inputRef}
            type="text"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            value={code}
            invalid={problem !== null}
            disabled={busy}
            className="[&_input]:font-mono [&_input]:tracking-[0.3em] [&_input]:tabular-nums"
            onChange={(e) => {
              // Pasting "123 456" or the whole subject line works too.
              const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
              setCode(digits)
              setProblem(null)
              if (digits.length === 6 && digits !== code) void submit(digits)
            }}
          />
          {problem && <ErrorMessage>{authMessage(problem.code, problem.retryAfterMs)}</ErrorMessage>}
        </Field>
        <Button type="submit" className="mt-6 w-full" disabled={busy}>
          {state === 'done' ? 'Opening your account…' : state === 'checking' ? 'Signing in…' : 'Sign in'}
        </Button>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <Button plain disabled={busy} onClick={onBack}>
            Use another way
          </Button>
          <Button plain disabled={busy || wait > 0} onClick={() => void resend()} className="tabular-nums">
            {state === 'sending' ? 'Sending…' : wait > 0 ? `New code in ${wait}s` : 'Send a new code'}
          </Button>
        </div>
      </form>
    </AuthFrame>
  )
}

/** The emailed link, opened somewhere that didn't ask for the code. */
function OtherBrowserStep({ code, onStartOver }: { code: string; onStartOver: () => void }) {
  return (
    <AuthFrame title="Type this code where you started" subtitle="This link opened in a different browser, so it can't sign you in here.">
      <p className="mt-8 rounded-xl bg-raised py-5 text-center font-mono text-3xl/10 font-semibold tracking-[0.25em] text-fg tabular-nums">
        {code}
      </p>
      <Button plain className="mt-6 w-full" onClick={onStartOver}>
        Sign in here instead
      </Button>
    </AuthFrame>
  )
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function FormProblem({ problem }: { problem: Problem }) {
  return (
    <div role="alert" className="mb-6 flex gap-2.5 rounded-lg bg-err-soft px-3.5 py-3 text-sm/5 text-fg">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-err" strokeWidth={1.9} />
      <p>{authMessage(problem.code, problem.retryAfterMs)}</p>
    </div>
  )
}

/** Tells an anonymous visitor that the builds they already made move into the account. */
function CarryOverNote() {
  const { isAuthenticated } = useConvexAuth()
  const carry = useQuery(api.account.carryOver, isAuthenticated ? {} : 'skip')
  // Kept while auth reloads mid-submit (the query skips then), so the note doesn't blink out.
  const [last, setLast] = useState(carry)
  if (carry !== undefined && carry !== last) setLast(carry)
  const shown = carry ?? last
  if (!shown || shown.builds === 0) return null
  return (
    <div className="mb-6 flex gap-3 rounded-lg bg-accent-soft px-3.5 py-3">
      <FolderCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-ink" strokeWidth={1.9} />
      <div className="min-w-0 text-sm/5">
        <p className="font-medium text-fg">
          {shown.builds === 1 ? 'Your build comes with you' : `Your ${pluralize(shown.builds, 'build')} come with you`}
        </p>
        <p className="mt-0.5 truncate text-fg-muted">{shown.names.join(', ')}</p>
      </div>
    </div>
  )
}

/** Same frame with placeholders while search params resolve. */
export function AuthFormSkeleton() {
  return (
    <AuthFrame title={TITLE} subtitle={SUBTITLE}>
      <div aria-hidden="true" className="mt-8">
        <div className="h-11 rounded-lg ring-1 ring-border-strong sm:h-9" />
        <div className="my-6 h-6" />
        <div className="h-6 w-12 rounded bg-fg/7" />
        <div className="mt-3 h-11 rounded-lg bg-panel ring-1 ring-border-strong sm:h-9" />
        <div className="mt-6 h-11 rounded-lg bg-accent/40 sm:h-9" />
      </div>
    </AuthFrame>
  )
}
