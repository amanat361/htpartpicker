import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { default: 'Catalog admin', template: '%s · Admin · HT Part Picker' },
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
