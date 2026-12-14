'use client'

import { useAuthToken } from '@convex-dev/auth/react'
import { useCallback } from 'react'
import { revalidateProducts } from '@/app/admin/actions'

/**
 * Expire the cached product pages for these slugs after an admin write. Best effort: the pages
 * also refresh on their own within the hour, so a failure here is not shown.
 */
export function useRevalidateProducts() {
  const token = useAuthToken()
  return useCallback(
    (...slugs: (string | null | undefined)[]) => {
      const list = slugs.filter((s): s is string => typeof s === 'string' && s.length > 0)
      void revalidateProducts(token, list).catch(() => false)
    },
    [token]
  )
}
