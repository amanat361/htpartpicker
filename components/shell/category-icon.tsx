import {
  AudioLines,
  Disc3,
  MonitorPlay,
  Projector,
  Radio,
  RectangleHorizontal,
  Speaker,
  Tv,
  Zap,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react'
import type { CategoryIcon as CategoryIconName } from '@/lib/catalog/categories'

/** Lucide components for the icon names in lib/catalog/categories.ts. Imported one by one to keep the bundle small. */
export const CATEGORY_ICONS: Record<CategoryIconName, LucideIcon> = {
  Tv,
  Projector,
  RectangleHorizontal,
  Radio,
  Zap,
  Speaker,
  Disc3,
  AudioLines,
  MonitorPlay,
}

export function CategoryIcon({ name, ...props }: { name: CategoryIconName } & LucideProps) {
  const Icon = CATEGORY_ICONS[name]
  return <Icon aria-hidden="true" strokeWidth={1.75} {...props} />
}
