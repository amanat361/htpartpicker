import type { Metadata } from 'next'
import { AdminNotFound } from '@/components/admin/admin-gate'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return <AdminNotFound />
}
