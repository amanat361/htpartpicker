'use client'

/**
 * /build before the visitor has a build: a suggested build for their budget, or an empty list.
 * Nothing is created until they choose.
 */
import { Button } from '@/components/catalyst/button'
import { GuidedBuilder } from '@/components/guided/guided-builder'
import { setFreshStart, StartEmptyButton } from './start-empty'

export function FirstRun({ restart = false }: { restart?: boolean }) {
  return (
    <GuidedBuilder
      title={restart ? 'Start a new build' : 'Start your build'}
      onCreated={() => setFreshStart(false)}
      action={
        <div className="flex gap-2">
          {restart && (
            <Button plain onClick={() => setFreshStart(false)}>
              Back to my build
            </Button>
          )}
          <StartEmptyButton another={restart} />
        </div>
      }
    />
  )
}
