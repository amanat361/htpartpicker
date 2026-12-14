import { Suspense } from 'react'
import { AdminGate } from '@/components/admin/admin-gate'
import { EditorSkeleton, EditProduct } from '@/components/admin/product-editor'

/** /admin/products/<id>: edit one product. */
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      {params.then(({ id }) => (
        <AdminGate fallback={<EditorSkeleton />}>
          <EditProduct id={id} />
        </AdminGate>
      ))}
    </Suspense>
  )
}
