'use client'

import { useMutation } from 'convex/react'
import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/catalyst/button'
import { api } from '@/convex/_generated/api'
import { setCurrentBuildId, useCurrentBuild } from '@/hooks/useCurrentBuild'
import { useEnsureSession } from '@/lib/auth/client'
import { DEFAULT_LAYOUT } from '@/lib/catalog/layout'
import { errorMessage, showBuildToast } from './build-toast'

/**
 * "Start a new build" from an existing build shows this same first-run screen instead of quietly
 * copying the old layout. This flag only says the page should show it rather than the current build.
 */
let fresh = false
const listeners = new Set<() => void>()
export function setFreshStart(on: boolean) {
  fresh = on
  for (const l of listeners) l()
}
export function useFreshStart(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => fresh,
    () => false
  )
}

/** Opens an empty parts list. `another` always makes a new build, even when one is open. */
export function StartEmptyButton({ another = false, className }: { another?: boolean; className?: string }) {
  const router = useRouter()
  const { ensureBuild } = useCurrentBuild()
  const ensureSession = useEnsureSession()
  const create = useMutation(api.builds.create)
  const [busy, setBusy] = useState(false)

  async function start() {
    setBusy(true)
    try {
      if (another) {
        await ensureSession()
        const { id } = await create({ layout: DEFAULT_LAYOUT })
        setCurrentBuildId(id)
        setFreshStart(false)
      } else {
        await ensureBuild(DEFAULT_LAYOUT)
      }
      router.push('/build')
    } catch (e) {
      showBuildToast({ message: errorMessage(e, 'We couldn’t start a build. Try again.'), tone: 'err' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button outline disabled={busy} onClick={() => void start()} className={className}>
      Start empty
    </Button>
  )
}
