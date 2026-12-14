import type { Metadata } from 'next'
import { AccountPage } from '@/components/account/account-page'

export const metadata: Metadata = {
  title: 'My builds',
  description: 'Your saved home theater builds and account settings.',
  robots: { index: false },
}

export default function Page() {
  return <AccountPage />
}
