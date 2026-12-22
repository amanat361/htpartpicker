import { cn } from '@/lib/ui/cn'
import { MARK_SCREEN, MARK_SCREEN_COLOR, MARK_SPEAKERS } from './mark'

/** The mark on its indigo tile, the same as the favicon. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('size-7 shrink-0', className)}>
      <rect width="32" height="32" rx="7.5" className="fill-accent" />
      <g transform="translate(4.16 4.16) scale(.74)">
        <path fillRule="evenodd" d={MARK_SPEAKERS} className="fill-accent-fg" />
        <rect {...MARK_SCREEN} fill={MARK_SCREEN_COLOR} />
      </g>
    </svg>
  )
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-fg', className)}>
      <LogoMark />
      <span className={cn('text-base font-semibold tracking-[-0.02em] whitespace-nowrap', compact && 'max-[359px]:sr-only')}>
        HT Part Picker
      </span>
    </span>
  )
}
