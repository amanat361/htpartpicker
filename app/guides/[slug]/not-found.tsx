import { BookOpen } from 'lucide-react'
import { Button } from '@/components/catalyst/button'
import { EmptyState } from '@/components/ui/empty-state'

export default function GuideNotFound() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <EmptyState
        icon={BookOpen}
        title="We can't find that guide"
        description="It may have moved. Every guide is listed on the guides page."
        action={
          <Button href="/guides" outline>
            See all guides
          </Button>
        }
      />
    </div>
  )
}
