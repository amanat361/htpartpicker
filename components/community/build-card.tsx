'use client'

/**
 * A published build in the gallery: cover (first photo, or the build's own parts composed into a
 * tile), title, who built it, the key facts and the total. The whole card is one link.
 */
import type { FunctionReturnType } from 'convex/server'
import { ArrowBigUp, Camera, MessageSquare } from 'lucide-react'
import NextLink from 'next/link'
import { useState } from 'react'
import { ProductImage } from '@/components/browse/product-image'
import { layoutLabel } from '@/components/build/model'
import { Price } from '@/components/ui/price'
import { Skeleton } from '@/components/ui/skeleton'
import type { api } from '@/convex/_generated/api'
import { UserAvatar } from '@/components/shell/user-avatar'
import { cn } from '@/lib/ui/cn'
import { displayLabel, fullDate, humanTime } from './model'
import { StaffBadge } from './staff-badge'

export type BuildCardData = FunctionReturnType<typeof api.community.listPublic>['page'][number]

export function BuildCard({ build, priority = false }: { build: BuildCardData; priority?: boolean }) {
  const display = displayLabel(build.displayType, build.displaySizeIn)
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-panel shadow-card transition-colors duration-150 hover:border-border-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
      <Cover build={build} priority={priority} />
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-[0.9375rem]/6 font-semibold tracking-[-0.01em] text-fg">
          <NextLink href={`/b/${build.shareId}`} className="outline-none after:absolute after:inset-0">
            {build.title}
          </NextLink>
        </h3>
        <p className="mt-1 flex min-w-0 items-center gap-2 text-sm/5 text-fg-muted">
          {build.author.avatarUrl && (
            <UserAvatar name={build.author.name} src={build.author.avatarUrl} className="size-5 text-[9px]" />
          )}
          <span className="truncate">{build.author.name}</span>
          {build.author.isStaff && <StaffBadge />}
        </p>

        <dl className="mt-3 flex flex-wrap gap-1.5 text-xs/5 text-fg-muted">
          <Fact label="Layout">{layoutLabel(build.layout)}</Fact>
          {display && <Fact label="Display">{display}</Fact>}
          <Fact label="Parts">
            {build.partCount} {build.partCount === 1 ? 'part' : 'parts'}
          </Fact>
        </dl>

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="min-w-0">
            <Price
              value={build.partCount > 0 && build.total > 0 ? build.total : null}
              style="whole"
              className="block text-lg/6 font-semibold tracking-[-0.01em] text-fg"
              emptyLabel="No prices yet"
            />
            {/* Staff picks are seeded together, so "1 hour ago" on all of them says nothing. */}
            {!build.author.isStaff && (
              <span className="block text-xs/5 text-fg-subtle" title={fullDate(build.publishedAt)}>
                {humanTime(build.publishedAt)}
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-3 text-sm/5 text-fg-muted tabular-nums">
            {/* Zero counts read as an empty room; show them once there is something to count. */}
            {build.voteCount > 0 && (
              <span className="inline-flex items-center gap-1" aria-label={`${build.voteCount} ${build.voteCount === 1 ? 'vote' : 'votes'}`}>
                <ArrowBigUp aria-hidden="true" className="size-4.5 text-fg-subtle" strokeWidth={1.75} />
                {build.voteCount}
              </span>
            )}
            {build.commentCount > 0 && (
              <span
                className="inline-flex items-center gap-1"
                aria-label={`${build.commentCount} ${build.commentCount === 1 ? 'comment' : 'comments'}`}
              >
                <MessageSquare aria-hidden="true" className="size-4 text-fg-subtle" strokeWidth={1.75} />
                {build.commentCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="inline-flex h-6 items-center rounded-md bg-fg/6 px-2 tabular-nums">
      <dt className="sr-only">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** The cover photo, else the build's display, fronts, center and sub laid out as one tile. */
function Cover({ build, priority }: { build: BuildCardData; priority: boolean }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const showPhoto = build.coverUrl !== null && !failed

  return (
    <div className="relative aspect-[16/10] overflow-hidden border-b border-border bg-raised">
      {showPhoto ? (
        <>
          {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
          {/* eslint-disable-next-line @next/next/no-img-element -- Convex storage URLs */}
          <img
            src={build.coverUrl!}
            alt=""
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            ref={(el) => {
              if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true)
            }}
            className={cn(
              'absolute inset-0 size-full object-cover transition-[opacity,scale] duration-300 ease-out group-hover:scale-[1.02]',
              loaded ? 'opacity-100' : 'opacity-0'
            )}
          />
          {build.photoCount > 1 && (
            <span className="absolute right-2 bottom-2 inline-flex h-6 items-center gap-1 rounded-md bg-panel/90 px-1.5 text-xs/5 font-medium text-fg tabular-nums shadow-card backdrop-blur-sm">
              <Camera aria-hidden="true" className="size-3.5" strokeWidth={2} />
              {build.photoCount}
            </span>
          )}
        </>
      ) : (
        <PartsCover parts={build.preview} priority={priority} />
      )}
    </div>
  )
}

function PartsCover({ parts, priority }: { parts: BuildCardData['preview']; priority: boolean }) {
  if (parts.length === 0) return null
  const [hero, ...rest] = parts
  // ProductImage's own size classes come first, so overrides here are marked important.
  const tile = 'size-full rounded-none! ring-0!'
  if (rest.length === 0) {
    return <ProductImage src={hero!.imageUrl} alt="" category={hero!.category} specs={hero!.specs} size="fill" priority={priority} className={cn(tile, 'p-6!')} />
  }
  return (
    <div className="grid size-full grid-cols-3 gap-px bg-border" style={{ gridTemplateRows: `repeat(${rest.length}, minmax(0, 1fr))` }}>
      <div className="col-span-2" style={{ gridRow: '1 / -1' }}>
        <ProductImage src={hero!.imageUrl} alt="" category={hero!.category} specs={hero!.specs} size="fill" priority={priority} className={cn(tile, 'p-5!')} />
      </div>
      {rest.map((p, i) => (
        <ProductImage key={i} src={p.imageUrl} alt="" category={p.category} specs={p.specs} size="fill" priority={priority} className={cn(tile, 'p-2!')} />
      ))}
    </div>
  )
}

export function BuildCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col overflow-hidden rounded-xl border border-border bg-panel shadow-card">
      <Skeleton className="aspect-[16/10] rounded-none" />
      <div className="p-4">
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="mt-2 h-4 w-28" />
        <div className="mt-3 flex gap-1.5">
          <Skeleton className="h-6 w-12" />
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-6 w-14" />
        </div>
        <div className="mt-4 flex items-end justify-between">
          <div>
            <Skeleton className="h-6 w-20" />
            <Skeleton className="mt-1.5 h-3.5 w-14" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      </div>
    </div>
  )
}
