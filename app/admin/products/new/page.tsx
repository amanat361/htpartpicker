import { Suspense } from 'react'
import { AdminGate } from '@/components/admin/admin-gate'
import { EditorSkeleton, NewProduct } from '@/components/admin/product-editor'

export const metadata = { title: 'New product' }

/** /admin/products/new?category=tv: create a product (starts hidden). */
export default function Page({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      {searchParams.then(({ category }) => (
        <AdminGate fallback={<EditorSkeleton />}>
          <NewProduct category={typeof category === 'string' ? category : null} />
        </AdminGate>
      ))}
    </Suspense>
  )
}
