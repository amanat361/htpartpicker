'use client'

import { RotateCw, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/catalyst/button'
import { EmptyState } from '@/components/ui/empty-state'

export default function BuildsError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <EmptyState
        icon={TriangleAlert}
        title="Community builds didn't load"
        description="We couldn't reach the server. Check your connection and try again."
        action={
          <Button outline onClick={() => retry()}>
            <RotateCw data-slot="icon" />
            Try again
          </Button>
        }
      />
    </div>
  )
}
