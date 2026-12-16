/**
 * The social card layouts, as pure functions of plain data so they render the same in the routes,
 * the tests and the benchmark (scripts/og-bench.tsx). 1200 x 630, navy page, white product stage.
 *
 * Text sizes are picked by length (fitSize) and long strings are clipped on a word, because Satori
 * has no reliable multi-line clamp: a name never runs into the price under it.
 */
import type { ReactNode } from 'react'
import { Chip, clip, Eyebrow, fitSize, NavyPage, OG, PartImage, StageGrid, Wordmark, type StageItem } from './og'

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

export type BuildCardData = {
  title: string
  /** "5.1.2", "Soundbar". */
  layout: string
  /** "5 speakers, 1 sub, 2 height", empty for soundbars. */
  description: string
  total: string | null
  partsNote: string
  items: StageItem[]
}

/** /b/[shareId]: title, layout, total and up to four of its parts on the stage. */
export function BuildCard(d: BuildCardData) {
  return (
    <NavyPage>
      <Column footer={<Footer left={d.total ? <Figure value={d.total} note={d.partsNote} /> : <Figure value={d.partsNote} size={40} />} />}>
        <Eyebrow>Home theater build</Eyebrow>
        <div style={{ display: 'flex', marginTop: 14 }}>
          <Title
            text={d.title}
            max={60}
            steps={[
              [18, 68],
              [30, 58],
              [60, 48],
            ]}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 26 }}>
          <Chip>{d.layout}</Chip>
          {d.description && <div style={{ display: 'flex', fontSize: 25, color: OG.muted }}>{clip(d.description, 34)}</div>}
        </div>
      </Column>
      {d.items.length > 0 && <StageGrid items={d.items} width={STAGE_W} height={630} />}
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
