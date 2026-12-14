import type { Metadata } from 'next'
import { GuidedBuilder } from '@/components/guided/guided-builder'

export const metadata: Metadata = {
  title: 'Guided builder',
  description: 'Answer six questions about your budget, room and priorities and get three complete, compatible home theater builds.',
}

export default function Page() {
  return <GuidedBuilder />
}
