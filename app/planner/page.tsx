import { pageMetadata } from '@/lib/seo'
import type { Metadata } from 'next'
import { RoomPlanner } from '@/components/planner/room-planner'

export const metadata: Metadata = pageMetadata({
  path: '/planner',
  title: 'Room planner',
  description:
    'Enter your room to get the right screen size, projector throw distance and a to-scale speaker layout at Dolby’s angles, from 2.0 to 9.4.6.',
})

export default function Page() {
  return <RoomPlanner />
}
