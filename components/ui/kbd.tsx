import { cn } from '@/lib/ui/cn'

/** A keyboard key cap. Pass several children or use <Kbd keys={['⌘', 'K']} /> for a chord. */
export function Kbd({
  keys,
  className,
  children,
}: {
  keys?: string[]
  className?: string
  children?: React.ReactNode
}) {
  const caps = keys ?? [children]
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)}>
      {caps.map((cap, i) => (
        <kbd
          key={i}
          className="inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-border-strong bg-panel px-1 font-sans text-[11px] font-medium text-fg-muted shadow-[0_1px_0_0_var(--color-border-strong)]"
        >
          {cap}
        </kbd>
      ))}
    </span>
  )
}
