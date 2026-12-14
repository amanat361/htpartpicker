'use client'

import { useConvexAuth, useQuery } from 'convex/react'
import { MapPinOff } from 'lucide-react'
import { Button } from '@/components/catalyst/button'
import { EmptyState } from '@/components/ui/empty-state'
import { api } from '@/convex/_generated/api'

/**
 * Renders the admin UI only for role "admin". Everyone else, signed in or not, gets the same
 * polite not-found page a missing URL would show, so the route doesn't advertise itself.
 */
export function AdminGate({ fallback, children }: { fallback: React.ReactNode; children: React.ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const isAdmin = useQuery(api.admin.isAdmin, isAuthenticated ? {} : 'skip')
  if (isLoading || (isAuthenticated && isAdmin === undefined)) return <>{fallback}</>
  if (!isAuthenticated || !isAdmin) return <AdminNotFound />
  return <>{children}</>
}

export function AdminNotFound() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <EmptyState
        icon={MapPinOff}
        title="We can't find that page"
        description="The link may be old or mistyped. Head back to your build or browse parts."
        action={
          <div className="flex flex-col-reverse items-center gap-3 sm:flex-row">
            <Button plain href="/products">
              Browse parts
            </Button>
            <Button href="/build">Go to my build</Button>
          </div>
        }
        className="py-24"
      />
    </div>
  )
}
