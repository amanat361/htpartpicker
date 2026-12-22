'use client'

import { useMutation, useQuery } from 'convex/react'
import NextLink from 'next/link'
import { Button } from '@/components/catalyst/button'
import { errorMessage, showBuildToast } from '@/components/build/build-toast'
import { api } from '@/convex/_generated/api'
import { formatDate } from '@/lib/ui/format'

const KIND = { price: 'Price', specs: 'Specs', photo: 'Photo', other: 'Other' } as const

/** Mistakes visitors reported, above the catalog. Renders nothing when there are none. */
export function OpenReports() {
  const reports = useQuery(api.reports.listOpen, {})
  const markDone = useMutation(api.reports.markDone)
  if (!reports || reports.length === 0) return null
  return (
    <section aria-labelledby="reports-heading" className="mt-8">
      <h2 id="reports-heading" className="text-base/7 font-semibold text-fg">
        Reported mistakes
      </h2>
      <ul className="mt-2 divide-y divide-border border-y border-border">
        {reports.map((r) => (
          <li key={r.id} className="flex items-start gap-4 py-3">
            <div className="min-w-0 flex-1">
              <NextLink href={`/admin/products/${r.productId}`} className="rounded-sm text-sm/6 font-medium text-fg hover:text-accent-ink">
                {r.productName}
              </NextLink>
              <p className="text-sm/6 break-words whitespace-pre-line text-fg-muted">{r.note}</p>
              <p className="text-xs/5 text-fg-subtle">
                {KIND[r.kind]} · {formatDate(r.createdAt)}
              </p>
            </div>
            <Button
              outline
              className="shrink-0"
              onClick={() =>
                markDone({ reportId: r.id }).catch((e: unknown) => showBuildToast({ tone: 'err', message: errorMessage(e) }))
              }
            >
              Mark fixed
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
