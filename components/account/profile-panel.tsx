'use client'

import { DEFAULT_MIN_PASSWORD_LENGTH } from '@convex-dev/auth/methods/username-password'
import { useMutation } from 'convex/react'
import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { Checkbox, CheckboxField } from '@/components/catalyst/checkbox'
import { Dialog, DialogActions, DialogBody, DialogTitle } from '@/components/catalyst/dialog'
import { Description, ErrorMessage, Field, FieldGroup, Label } from '@/components/catalyst/fieldset'
import { Input } from '@/components/catalyst/input'
import { errorMessage, showBuildToast } from '@/components/build/build-toast'
import { useSignOut } from '@/components/shell/account-menu'
import { api } from '@/convex/_generated/api'
import { authErrorOf, type AuthError, type AuthField } from './auth-errors'
import { PasswordInput } from './password-input'

const MAX_NAME = 40

/**
 * Account settings as one inset panel of rows: display name (edited in place), email (read only:
 * it is the sign-in name), password (dialog) and sign out.
 */
export function ProfilePanel({ email, displayName }: { email: string | null; displayName: string | null }) {
  const [passwordOpen, setPasswordOpen] = useState(false)
  const signOut = useSignOut()
  const [signingOut, setSigningOut] = useState(false)

  return (
    <section aria-labelledby="profile-heading">
      <h2 id="profile-heading" className="text-base/7 font-semibold tracking-tight text-fg">
        Profile
      </h2>
      <div className="mt-3 divide-y divide-border rounded-xl bg-panel shadow-card ring-1 ring-border">
        <div className="p-4">
          {/* Keyed so a change from another tab resets the field. */}
          <DisplayNameField key={displayName ?? ''} initial={displayName ?? ''} />
        </div>
        <div className="p-4">
          <p className="text-sm/6 font-medium text-fg">Email</p>
          <p className="mt-0.5 truncate text-sm/6 text-fg-muted" title={email ?? undefined}>
            {email ?? 'Not set'}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 p-4">
          <div className="min-w-0">
            <p className="text-sm/6 font-medium text-fg">Password</p>
            <p className="text-sm/6 text-fg-muted">No reset by email yet</p>
          </div>
          <Button outline onClick={() => setPasswordOpen(true)} className="shrink-0">
            Change
          </Button>
        </div>
        <div className="p-4">
          <Button
            outline
            className="w-full"
            disabled={signingOut}
            onClick={() => {
              setSigningOut(true)
              void signOut().finally(() => setSigningOut(false))
            }}
          >
            <LogOut data-slot="icon" />
            {signingOut ? 'Signing out…' : 'Sign out'}
          </Button>
        </div>
      </div>
      <ChangePasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </section>
  )
}

function DisplayNameField({ initial }: { initial: string }) {
  const setDisplayName = useMutation(api.users.setDisplayName)
  const [value, setValue] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const clean = value.trim().replace(/\s+/g, ' ')
  const dirty = clean !== saved

  async function save() {
    if (!dirty || saving) return
    if (clean.length > MAX_NAME) return setError(`Keep it under ${MAX_NAME} characters.`)
    setSaving(true)
    try {
      await setDisplayName({ displayName: clean })
      setSaved(clean)
      setValue(clean)
      showBuildToast({ message: clean === '' ? 'Removed your display name' : 'Display name saved' })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <Field>
        <Label>Display name</Label>
        <Description>Shown on builds you publish and comments you write.</Description>
        <div data-slot="control" className="mt-3 flex items-start gap-2">
          <Input
            value={value}
            maxLength={60}
            autoComplete="nickname"
            invalid={error !== null}
            onChange={(e) => {
              setValue(e.target.value)
              setError(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && dirty) {
                e.preventDefault()
                setValue(saved)
                setError(null)
              }
            }}
          />
          {dirty && (
            <Button type="submit" disabled={saving} className="shrink-0">
              Save
            </Button>
          )}
        </div>
        {error && <ErrorMessage>{error}</ErrorMessage>}
      </Field>
    </form>
  )
}

function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} size="sm">
      {open && <ChangePasswordForm onDone={onClose} />}
    </Dialog>
  )
}

function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const changePassword = useMutation(api.auth.changePassword)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [signOutOthers, setSignOutOthers] = useState(true)
  const [errors, setErrors] = useState<Partial<Record<AuthField, AuthError>>>({})
  const [saving, setSaving] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    if (current === '') return setErrors({ currentPassword: { field: 'currentPassword', message: 'Enter your current password.' } })
    if (next.length < DEFAULT_MIN_PASSWORD_LENGTH) {
      return setErrors({ newPassword: authErrorOf('change', { error: 'PASSWORD_TOO_SHORT', minimumLength: DEFAULT_MIN_PASSWORD_LENGTH }) })
    }
    if (next === current) return setErrors({ newPassword: { field: 'newPassword', message: 'Pick a password you haven’t used here.' } })
    setErrors({})
    setSaving(true)
    try {
      const result = await changePassword({ currentPassword: current, newPassword: next, signOutOtherSessions: signOutOthers })
      if (result.success) {
        showBuildToast({ message: signOutOthers ? 'Password changed. Other devices are signed out.' : 'Password changed' })
        onDone()
        return
      }
      const err = authErrorOf('change', result.userError)
      setErrors({ [err.field]: err })
    } catch {
      setErrors({ form: authErrorOf('change', { error: 'OTHER_ERROR' }) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <DialogTitle>Change password</DialogTitle>
      <DialogBody>
        {errors.form && (
          <p role="alert" className="mb-5 rounded-lg bg-err-soft px-3.5 py-2.5 text-sm/5 text-fg">
            {errors.form.message}
          </p>
        )}
        <FieldGroup className="space-y-6">
          <Field>
            <Label>Current password</Label>
            <PasswordInput
              autoComplete="current-password"
              value={current}
              invalid={!!errors.currentPassword}
              onChange={(e) => {
                setCurrent(e.target.value)
                setErrors({})
              }}
            />
            {errors.currentPassword && <ErrorMessage>{errors.currentPassword.message}</ErrorMessage>}
          </Field>
          <Field>
            <Label>New password</Label>
            {!errors.newPassword && <Description>At least {DEFAULT_MIN_PASSWORD_LENGTH} characters.</Description>}
            <PasswordInput
              autoComplete="new-password"
              value={next}
              invalid={!!errors.newPassword}
              onChange={(e) => {
                setNext(e.target.value)
                setErrors({})
              }}
            />
            {errors.newPassword && <ErrorMessage>{errors.newPassword.message}</ErrorMessage>}
          </Field>
          <CheckboxField>
            <Checkbox checked={signOutOthers} onChange={setSignOutOthers} />
            <Label>Sign out other devices</Label>
          </CheckboxField>
        </FieldGroup>
      </DialogBody>
      <DialogActions>
        <Button plain onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Change password'}
        </Button>
      </DialogActions>
    </form>
  )
}
