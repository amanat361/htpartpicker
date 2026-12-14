import { Suspense } from 'react'
import { AdminGate } from '@/components/admin/admin-gate'
import { CatalogTable, TableSkeleton } from '@/components/admin/catalog-table'

function Fallback() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-8 pb-24 sm:px-6 sm:pt-12 lg:px-8">
      <TableSkeleton />
    </div>
  )
}

/** /admin: the catalog table (role "admin" only; everyone else sees a not-found page). */
export default function AdminPage() {
  return (
    <Suspense fallback={<Fallback />}>
      <AdminGate fallback={<Fallback />}>
        <CatalogTable />
      </AdminGate>
    </Suspense>
  )
}
