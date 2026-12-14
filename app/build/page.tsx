import type { Metadata } from 'next'
import { BuildPage } from '@/components/build/build-page'

export const metadata: Metadata = {
  title: 'My build',
  description: 'Your home theater build: every part, the total, and whether it all works together.',
}

export default function Page() {
  return <BuildPage />
}
