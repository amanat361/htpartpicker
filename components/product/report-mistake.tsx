'use client'

import { useMutation } from 'convex/react'
import { Flag } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/catalyst/button'
import { Dialog, DialogActions, DialogBody, DialogDescription, DialogTitle } from '@/components/catalyst/dialog'
import { ErrorMessage, Field, FieldGroup, Label } from '@/components/catalyst/fieldset'
import { Select } from '@/components/catalyst/select'
import { Textarea } from '@/components/catalyst/textarea'
import { BuildToastPortal, errorMessage, showBuildToast } from '@/components/build/build-toast'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { useEnsureSession } from '@/lib/auth/client'

type Kind = 'price' | 'specs' | 'photo' | 'other'

/** Opens a short form that goes to the admin page. No account needed. */
export function ReportMistake({ productId, name }: { productId: Id<'products'>; name: string }) {
  const ensureSession = useEnsureSession()
  const submit = useMutation(api.reports.submit)
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<Kind>('specs')
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (note.trim() === '') return setError('Tell us what’s wrong.')
    setSending(true)
    setError(null)
    try {
      await ensureSession()
      await submit({ productId, kind, note })
      setOpen(false)
      setNote('')
      showBuildToast({ message: 'Report sent. Thanks for the help.' })
    } catch (err) {
      setError(errorMessage(err, 'That didn’t send. Try again.'))
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <Button plain onClick={() => setOpen(true)} className="-mr-2 shrink-0">
        <Flag data-slot="icon" />
        Report a mistake
      </Button>
      <Dialog open={open} onClose={() => !sending && setOpen(false)} size="md">
        <form onSubmit={send}>
          <DialogTitle>Report a mistake</DialogTitle>
          <DialogDescription>{name}</DialogDescription>
          <DialogBody>
            <FieldGroup>
              <Field>
                <Label>What’s wrong?</Label>
                <Select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
                  <option value="specs">A spec</option>
                  <option value="price">The price or a store link</option>
                  <option value="photo">The photo or 3D model</option>
                  <option value="other">Something else</option>
                </Select>
              </Field>
              <Field>
                <Label>Details</Label>
                <Textarea
                  rows={4}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value)
                    setError(null)
                  }}
                  invalid={error !== null}
                  placeholder="It has 4 HDMI 2.1 inputs, not 2. A link helps."
                />
                {error && <ErrorMessage>{error}</ErrorMessage>}
              </Field>
            </FieldGroup>
          </DialogBody>
          <DialogActions>
            <Button plain onClick={() => setOpen(false)} disabled={sending}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending}>
              {sending ? 'Sending' : 'Send report'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
      <BuildToastPortal />
    </>
  )
}
