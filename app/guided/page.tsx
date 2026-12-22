import { pageMetadata } from '@/lib/seo'
import type { Metadata } from 'next'
import { GuidedBuilder } from '@/components/guided/guided-builder'

export const metadata: Metadata = pageMetadata({
  path: '/guided',
  title: 'Build for your budget',
  description: 'Set a budget and your room size and get a complete, compatible home theater build to change however you like.',
})

export default function Page() {
  return <GuidedBuilder />
}
