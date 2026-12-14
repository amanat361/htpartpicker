import { cn } from '@/lib/ui/cn'

/**
 * The mark: a screen with a speaker cabinet standing in front of its corner. The woofer ring is
 * the one spot of amber, the light of the room.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 24" fill="none" aria-hidden="true" className={cn('h-6 w-7 shrink-0', className)}>
      {/* Screen */}
      <rect x="1.75" y="2.75" width="19.5" height="12.5" rx="2.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 19.25h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
      {/* Speaker cabinet, masked against the page */}
      <rect x="16.25" y="8.75" width="10" height="14.5" rx="2.25" fill="var(--color-bg)" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="21.25" cy="12.4" r="1.1" fill="currentColor" />
      <circle cx="21.25" cy="18.25" r="2.6" stroke="var(--color-accent)" strokeWidth="1.5" />
    </svg>
  )
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-fg', className)}>
      <LogoMark />
      <span className={cn('text-[15px] font-semibold tracking-[-0.015em] whitespace-nowrap', compact && 'max-[359px]:sr-only')}>
        HT Part Picker
      </span>
    </span>
  )
}
