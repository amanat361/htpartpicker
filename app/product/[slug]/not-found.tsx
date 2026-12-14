import { PackageSearch } from 'lucide-react'
import { Button } from '@/components/catalyst/button'
import { EmptyState } from '@/components/ui/empty-state'

export default function ProductNotFound() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <EmptyState
        icon={PackageSearch}
        title="We can't find that part"
        description="It may have been renamed or taken out of the catalog. Search for it, or browse its category."
        action={
          <Button href="/products" outline>
            Browse parts
          </Button>
        }
      />
    </div>
  )
}
