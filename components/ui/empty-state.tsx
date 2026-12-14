import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/ui/cn'

/**
 * What a surface shows before it has content: a plain icon, a title that states the situation,
 * one short line, and the one action that fixes it.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-14 text-center', className)}>
      {Icon && <Icon aria-hidden="true" className="mb-4 size-6 text-fg-subtle" strokeWidth={1.75} />}
      <h3 className="text-base/6 font-semibold tracking-tight text-fg">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm/6 text-pretty text-fg-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
