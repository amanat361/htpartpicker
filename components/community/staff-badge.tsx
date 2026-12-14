import { BadgeCheck } from 'lucide-react'
import { Badge } from '@/components/catalyst/badge'

/** Marks a build or comment from the HT Part Picker staff account. */
export function StaffBadge({ label = 'Staff pick' }: { label?: string }) {
  return (
    <Badge color="accent" className="shrink-0">
      <BadgeCheck data-slot="icon" aria-hidden="true" />
      {label}
    </Badge>
  )
}
