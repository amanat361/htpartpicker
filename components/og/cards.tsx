/**
 * The social card layouts, as pure functions of plain data so they render the same in the routes,
 * the tests and the benchmark (scripts/og-bench.tsx). 1200 x 630, navy page, white product stage.
 *
 * Text sizes are picked by length (fitSize) and long strings are clipped on a word, because Satori
 * has no reliable multi-line clamp: a name never runs into the price under it.
 */
import type { CSSProperties, ReactNode } from 'react'
import { Chip, clip, Eyebrow, fitSize, measure, NavyPage, OG, OG_SIZE, PartImage, StageGrid, Wordmark, type StageItem } from './og'
import { wrapText } from './text'

const DOMAIN = 'htpartpicker.com'

/** The right-hand column every card shares: wordmark on top, content, footer row at the bottom. */
function Column({ children, footer, padLeft = 64 }: { children: ReactNode; footer?: ReactNode; padLeft?: number }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minWidth: 0,
        padding: `52px 64px 48px ${padLeft}px`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Wordmark size={24} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1, minHeight: 0 }}>{children}</div>
      {footer}
    </div>
  )
}

/** A big number with a small label beside it: price, total. */
function Figure({ value, note, size = 60 }: { value: string; note?: string | null; size?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
      <div style={{ display: 'flex', fontSize: size, fontWeight: 600, letterSpacing: -1.8, color: OG.fg }}>{value}</div>
      {note && <div style={{ display: 'flex', fontSize: 23, color: OG.muted }}>{note}</div>}
    </div>
  )
}

function Footer({ left, right = DOMAIN }: { left?: ReactNode; right?: ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        borderTop: `1px solid ${OG.line}`,
        paddingTop: 26,
        minHeight: 26,
      }}
    >
      <div style={{ display: 'flex' }}>{left}</div>
      <div style={{ display: 'flex', fontSize: 21, color: OG.subtle }}>{right}</div>
    </div>
  )
}

function Title({ text, steps, max }: { text: string; steps: readonly (readonly [number, number])[]; max: number }) {
  const t = clip(text, max)
  const size = fitSize(t, steps)
  return (
    <div style={{ display: 'flex', fontSize: size, fontWeight: 600, lineHeight: 1.06, letterSpacing: size * -0.032, color: OG.fg }}>
      {t}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------

export type ProductCardData = {
  brand: string
  /** The name without the brand in front. */
  name: string
  category: string
  categoryLabel: string | null
  specs: unknown
  /** Up to three formatted key specs. */
  chips: string[]
  price: string | null
  priceNote: string | null
  photo: string | null
}

const STAGE_W = 540

/** /product/[slug]: the part big on the white stage, its name, key specs and best price. */
export function ProductCard(d: ProductCardData) {
  return (
    <NavyPage>
      <div style={{ display: 'flex', position: 'relative' }}>
        <StageGrid items={[{ photo: d.photo, category: d.category, specs: d.specs }]} width={STAGE_W} height={630} />
        {d.categoryLabel && (
          <div
            style={{
              display: 'flex',
              position: 'absolute',
              left: 36,
              top: 40,
              padding: '7px 14px',
              borderRadius: 999,
              backgroundColor: '#eef0fd',
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: 1.6,
              textTransform: 'uppercase',
              color: OG.stageAccent,
            }}
          >
            {d.categoryLabel}
          </div>
        )}
      </div>
      <Column
        // With a price the footer is the price alone: the wordmark already says whose card it is.
        footer={<Footer left={d.price ? <Figure value={d.price} note={d.priceNote} /> : null} right={d.price ? null : DOMAIN} />}
      >
        <Eyebrow>{clip(d.brand, 28)}</Eyebrow>
        <div style={{ display: 'flex', marginTop: 14 }}>
          <Title
            text={d.name}
            max={64}
            steps={[
              [16, 66],
              [26, 58],
              [40, 50],
              [64, 42],
            ]}
          />
        </div>
        {d.chips.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 28 }}>
            {d.chips.map((c) => (
              <Chip key={c}>{clip(c, 22)}</Chip>
            ))}
          </div>
        )}
      </Column>
    </NavyPage>
  )
}

// ---------------------------------------------------------------------------------------------

export type BuildPart = StageItem & { name: string }

export type BuildCardData = {
  title: string
  /** "5.1.2 · 9 parts". */
  meta: string
  total: string | null
  /** Up to four parts shown with their photo. */
  tiles: BuildPart[]
  /** Names of the parts after those, most important first. */
  others: string[]
  /** All parts in the build, for "and 4 more". */
  parts: number
}

/**
 * The build card's grid. The page splits in half across: the line under the title block runs on as
 * the line between the photo rows. Captions sit at the bottom of their tile, and the layout line
 * and the price share the baseline of the captions beside them.
 */
const BUILD = {
  /** Left column. */
  left: 552,
  padLeft: 56,
  padRight: 40,
  half: 315,
  /** Space around a tile's content. */
  pad: 28,
  caption: { size: 22, line: 28 },
  /** From a half's bottom edge to the last caption line's bottom. */
  bottom: 24,
  row: { size: 22, line: 34, max: 5 },
} as const

type Box = { w: number; h: number }

/** Tile sizes for 1 to 4 parts: one fills the stage, two stand side by side, three lead with a wide one. */
function buildTileSizes(count: number): Box[] {
  const w = OG_SIZE.width - BUILD.left
  const wide = { w, h: BUILD.half }
  const cell = { w: w / 2, h: BUILD.half }
  if (count <= 1) return [{ w, h: OG_SIZE.height }]
  if (count === 2) return [0, 1].map(() => ({ w: w / 2, h: OG_SIZE.height }))
  return count === 3 ? [wide, cell, cell] : [cell, cell, cell, cell]
}

/** The photo box in each tile, so the routes convert photos at the size they're drawn. */
export function buildPhotoBoxes(count: number): { width: number; height: number }[] {
  return buildTileSizes(count).map(({ w, h }) => ({
    width: w - BUILD.pad * 2,
    height: h - BUILD.pad - BUILD.caption.line * 2 - BUILD.bottom - 16,
  }))
}

function BuildTile({ part, box, photo, style }: { part: BuildPart; box: Box; photo: { width: number; height: number }; style?: CSSProperties }) {
  const { size, line } = BUILD.caption
  const { lines } = wrapText(part.name, 2, (t) => measure.medium(t, size) <= photo.width)
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: box.w,
        height: box.h,
        padding: `${BUILD.pad}px ${BUILD.pad}px ${BUILD.bottom}px`,
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', ...photo }}>
        <PartImage photo={part.photo} category={part.category} specs={part.specs} {...photo} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {lines.map((t) => (
          <div key={t} style={{ display: 'flex', fontSize: size, lineHeight: `${line}px`, fontWeight: 500, color: OG.stageInk, whiteSpace: 'nowrap' }}>
            {t}
          </div>
        ))}
      </div>
    </div>
  )
}

function BuildStage({ tiles }: { tiles: BuildPart[] }) {
  const boxes = buildTileSizes(tiles.length)
  const photos = buildPhotoBoxes(tiles.length)
  const line = `1px solid ${OG.stageLine}`
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', width: OG_SIZE.width - BUILD.left, height: OG_SIZE.height, backgroundColor: OG.stage }}>
      {tiles.map((part, i) => {
        const box = boxes[i]!
        const topRow = box.h === BUILD.half && i < tiles.length - 2
        const isLeft = tiles.length === 3 ? i === 1 : tiles.length > 1 && i % 2 === 0
        return (
          <BuildTile
            key={i}
            part={part}
            box={box}
            photo={photos[i]!}
            style={{ ...(topRow ? { borderBottom: line } : {}), ...(isLeft ? { borderRight: line } : {}) }}
          />
        )
      })}
    </div>
  )
}

/** /b/[shareId]: title, layout and part count, total, four parts by photo and name, the rest by name. */
export function BuildCard(d: BuildCardData) {
  const width = BUILD.left - BUILD.padLeft - BUILD.padRight
  const spacing = (size: number) => size * -0.032
  const titleAt = ([size, max]: readonly [number, number]) =>
    wrapText(d.title, max, (t) => measure.semibold(t, size, spacing(size)) <= width)
  // Size and lines, best first: one big line, then two, then three small ones.
  const steps = [[64, 1], [56, 1], [56, 2], [48, 2], [42, 3], [38, 3]] as const
  const step = steps.find((s) => titleAt(s).clean) ?? steps[steps.length - 1]!
  const titleSize = step[0]

  const { row } = BUILD
  // The last row says how many are left, unless exactly the rest fits.
  const listed = d.others.length > row.max ? d.others.slice(0, row.max - 1) : d.others
  const more = d.others.length > listed.length ? d.parts - d.tiles.length - listed.length : 0

  return (
    <NavyPage>
      <div style={{ display: 'flex', flexDirection: 'column', width: BUILD.left, padding: `0 ${BUILD.padRight}px 0 ${BUILD.padLeft}px` }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: BUILD.half,
            padding: `40px 0 ${BUILD.bottom}px`,
            borderBottom: `1px solid ${d.tiles.length > 2 ? OG.line : 'transparent'}`,
          }}
        >
          <Wordmark size={24} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {titleAt(step).lines.map((t) => (
              <div
                key={t}
                style={{ display: 'flex', fontSize: titleSize, fontWeight: 600, lineHeight: 1.08, letterSpacing: spacing(titleSize), whiteSpace: 'nowrap' }}
              >
                {t}
              </div>
            ))}
            <div style={{ display: 'flex', marginTop: 12, marginBottom: 1, fontSize: 26, lineHeight: `${BUILD.caption.line}px`, color: OG.muted }}>{d.meta}</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: BUILD.half, padding: `24px 0 ${BUILD.bottom}px` }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {listed.map((name, i) => (
              <div key={i} style={{ display: 'flex', fontSize: row.size, lineHeight: `${row.line}px`, color: OG.muted, whiteSpace: 'nowrap' }}>
                {wrapText(name, 1, (t) => measure.regular(t, row.size) <= width).lines[0]}
              </div>
            ))}
            {more > 0 && (
              <div style={{ display: 'flex', fontSize: row.size, lineHeight: `${row.line}px`, color: OG.subtle }}>{`and ${more} more`}</div>
            )}
          </div>
          <div style={{ display: 'flex', fontSize: 60, fontWeight: 600, lineHeight: '60px', letterSpacing: -1.8, marginBottom: -3 }}>{d.total ?? ''}</div>
        </div>
      </div>
      {d.tiles.length > 0 && <BuildStage tiles={d.tiles} />}
    </NavyPage>
  )
}

// ---------------------------------------------------------------------------------------------

export type HomeRow = { slot: string; name: string; price: string | null; item: StageItem }
export type HomeCardData = { rows: HomeRow[]; total: string | null }

const CHECK = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="#4338ca"/><path d="M6 10.4l2.6 2.6L14.2 7.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>')}`

/** The site: the promise on the left, a real sample part list on a white sheet on the right. */
export function HomeCard({ rows, total }: HomeCardData) {
  return (
    <NavyPage>
      <Column footer={<Footer left={<div style={{ display: 'flex', fontSize: 21, color: OG.subtle }}>Specs · Compatibility · Prices</div>} />}>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 64, fontWeight: 600, lineHeight: 1.04, letterSpacing: -2.2 }}>
          <div style={{ display: 'flex' }}>Build your home</div>
          <div style={{ display: 'flex' }}>theater like you’d</div>
          <div style={{ display: 'flex', color: OG.accent }}>build a PC.</div>
        </div>
        <div style={{ display: 'flex', marginTop: 26, fontSize: 26, lineHeight: 1.38, color: OG.muted, maxWidth: 470 }}>
          Pick the parts, check they work together and find the best price.
        </div>
      </Column>
      <div style={{ display: 'flex', alignItems: 'center', paddingRight: 56 }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: 456,
            padding: '8px 26px 0',
            borderRadius: 26,
            backgroundColor: OG.stage,
            boxShadow: '0 30px 80px -24px rgba(2, 4, 20, 0.85), 0 0 0 1px rgba(165, 180, 252, 0.25)',
          }}
        >
          {rows.map((r, i) => (
            <div
              key={r.slot}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                padding: '15px 0',
                borderTop: i === 0 ? 'none' : `1px solid ${OG.stageLine}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 76, height: 64, flexShrink: 0 }}>
                <PartImage photo={r.item.photo} category={r.item.category} specs={r.item.specs} width={76} height={60} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', fontSize: 14, fontWeight: 600, letterSpacing: 1.4, textTransform: 'uppercase', color: OG.stageMuted }}>
                  {r.slot}
                </div>
                <div style={{ display: 'flex', fontSize: 21, fontWeight: 500, color: OG.stageInk, marginTop: 3 }}>{clip(r.name, 24)}</div>
              </div>
              {r.price && <div style={{ display: 'flex', fontFamily: 'Geist Mono', fontSize: 19, color: OG.stageInk }}>{r.price}</div>}
            </div>
          ))}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              margin: '0 -26px',
              padding: '16px 26px 18px',
              borderTop: `1px solid ${OG.stageLine}`,
              backgroundColor: '#f5f6fd',
              borderBottomLeftRadius: 26,
              borderBottomRightRadius: 26,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 19, fontWeight: 600, color: OG.stageAccent }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img */}
              <img src={CHECK} width={22} height={22} alt="" />
              Everything works together
            </div>
            {total && <div style={{ display: 'flex', fontSize: 24, fontWeight: 600, color: OG.stageInk }}>{total}</div>}
          </div>
        </div>
      </div>
    </NavyPage>
  )
}

// ---------------------------------------------------------------------------------------------

export type CategoryCardData = { plural: string; description: string; count: number | null; from: string | null; items: StageItem[] }

/** /products/[category]: the category, how many models and from what price, four of its parts. */
export function CategoryCard(d: CategoryCardData) {
  const note = d.count ? `${d.count} models compared` : null
  return (
    <NavyPage>
      <Column
        footer={
          <Footer
            left={d.from ? <Figure value={d.from} note={note ? `and up · ${note}` : 'and up'} size={46} /> : note ? <Figure value={note} size={32} /> : null}
            right={d.from ? null : DOMAIN}
          />
        }
      >
        <Eyebrow>Browse and compare</Eyebrow>
        <div style={{ display: 'flex', marginTop: 14 }}>
          <Title
            text={d.plural}
            max={40}
            steps={[
              [14, 76],
              [40, 60],
            ]}
          />
        </div>
        <div style={{ display: 'flex', marginTop: 22, fontSize: 27, lineHeight: 1.36, color: OG.muted }}>{clip(d.description, 96)}</div>
      </Column>
      {d.items.length > 0 && <StageGrid items={d.items} width={STAGE_W - 40} height={630} />}
    </NavyPage>
  )
}

// ---------------------------------------------------------------------------------------------

export type GuideCardData = { title: string; description: string; topic: string; minutes: number | null }

/** /guides/[slug]: a typographic card, topic and reading time. */
export function GuideCard(d: GuideCardData) {
  return (
    <NavyPage>
      <div style={{ display: 'flex', width: 10, height: '100%', backgroundImage: `linear-gradient(180deg, ${OG.accentStrong}, ${OG.indigo} 60%, rgba(99, 102, 241, 0))` }} />
      <Column
        padLeft={70}
        footer={<Footer left={d.minutes ? <div style={{ display: 'flex', fontSize: 23, color: OG.muted }}>{`${d.minutes} min read`}</div> : null} />}
      >
        <Eyebrow>{`Guide · ${d.topic}`}</Eyebrow>
        <div style={{ display: 'flex', marginTop: 16, maxWidth: 960 }}>
          <Title
            text={d.title}
            max={80}
            steps={[
              [28, 76],
              [48, 66],
              [80, 54],
            ]}
          />
        </div>
        <div style={{ display: 'flex', marginTop: 26, fontSize: 28, lineHeight: 1.4, color: OG.muted, maxWidth: 940 }}>
          {clip(d.description, 150)}
        </div>
      </Column>
    </NavyPage>
  )
}

// ---------------------------------------------------------------------------------------------

/** Missing products, private or missing builds: the brand and one line, nothing from the record. */
export function MessageCard({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <NavyPage>
      <Column footer={<Footer />}>
        <div style={{ display: 'flex', fontSize: 68, fontWeight: 600, letterSpacing: -2.2, lineHeight: 1.05 }}>{title}</div>
        <div style={{ display: 'flex', marginTop: 22, fontSize: 30, lineHeight: 1.36, color: OG.muted, maxWidth: 820 }}>{subtitle}</div>
      </Column>
    </NavyPage>
  )
}
