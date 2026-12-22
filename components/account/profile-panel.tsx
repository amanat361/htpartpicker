'use client'

import { useMutation } from 'convex/react'
import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { Description, ErrorMessage, Field, Label } from '@/components/catalyst/fieldset'
import { Input } from '@/components/catalyst/input'
import { errorMessage, showBuildToast } from '@/components/build/build-toast'
import { useSignOut } from '@/components/shell/account-menu'
import { AvatarField } from './avatar-field'
import { api } from '@/convex/_generated/api'

const MAX_NAME = 40

/**
 * Account settings as one inset panel of rows: photo, display name (edited in place), email (read only:
 * it is what they sign in with) and sign out.
 */
export function ProfilePanel({
  email,
  displayName,
  avatarUrl,
}: {
  email: string | null
  displayName: string | null
  avatarUrl: string | null
}) {
  const signOut = useSignOut()
  const [signingOut, setSigningOut] = useState(false)

  return (
    <section aria-labelledby="profile-heading">
      <h2 id="profile-heading" className="text-base/7 font-semibold tracking-tight text-fg">
        Profile
      </h2>
      <div className="mt-3 divide-y divide-border rounded-xl bg-panel shadow-card ring-1 ring-border">
        <div className="p-4">
          <AvatarField name={displayName} email={email} src={avatarUrl} />
        </div>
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
