'use client'

import { useMutation } from 'convex/react'
import { useRef, useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { errorMessage, showBuildToast } from '@/components/build/build-toast'
import { PhotoError, resizeImage } from '@/components/community/resize-image'
import { UserAvatar } from '@/components/shell/user-avatar'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'

/** Shown at 48px at most; this stays sharp on every screen. */
const EDGE = 384

/** Upload, replace or remove the profile photo. Saves right away. */
export function AvatarField({ name, email, src }: { name: string | null; email: string | null; src: string | null }) {
  const generateUploadUrl = useMutation(api.uploads.generateUploadUrl)
  const registerUpload = useMutation(api.uploads.registerUpload)
  const setAvatar = useMutation(api.avatars.set)
  const removeAvatar = useMutation(api.avatars.remove)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(work: () => Promise<unknown>, done: string) {
    setBusy(true)
    setError(null)
    try {
      await work()
      showBuildToast({ message: done })
    } catch (e) {
      setError(e instanceof PhotoError ? e.message : errorMessage(e, 'That didn’t work. Check your connection and try again.'))
    } finally {
      setBusy(false)
    }
  }

  async function upload(file: File) {
    const blob = await resizeImage(file, { maxEdge: EDGE, square: true })
    const { uploadId, url } = await generateUploadUrl()
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob })
    if (!res.ok) throw new Error(`upload ${res.status}`)
    const { storageId } = (await res.json()) as { storageId: Id<'_storage'> }
    await registerUpload({ uploadId, storageId })
    await setAvatar({ storageId })
  }

  return (
    <div>
      <div className="flex items-center gap-4">
        <UserAvatar name={name} email={email} src={src} className="size-14 text-lg text-fg" />
        <div className="flex flex-wrap items-center gap-2">
          <Button outline disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'Saving…' : src ? 'Change photo' : 'Add photo'}
          </Button>
          {src && (
            <Button plain disabled={busy} onClick={() => void run(() => removeAvatar({}), 'Photo removed')}>
              Remove
            </Button>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Profile photo"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void run(() => upload(file), 'Photo saved')
        }}
      />
      {error && (
        <p role="alert" className="mt-3 text-sm/6 text-err">
          {error}
        </p>
      )}
    </div>
  )
}
