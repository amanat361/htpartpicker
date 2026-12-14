import { ImageResponse } from 'next/og'
import { OG, OG_FONTS, OG_SIZE, OgFrame, PartTile } from '@/components/og/og'

export const alt = 'HT Part Picker: build your home theater like you’d build a PC'
export const size = OG_SIZE
export const contentType = 'image/png'

/** A sample build drawn with the product art, to show what the site does at a glance. */
const PARTS = [
  { slot: 'Display', part: '77 in OLED TV', category: 'tv', specs: { sizeIn: 77 } },
  { slot: 'Receiver', part: '9.4 channel AVR', category: 'receiver', specs: {} },
  {
    slot: 'Front L/R',
    part: 'Tower speakers',
    category: 'speaker',
    specs: { role: 'tower', widthIn: 9, heightIn: 40, drivers: '2x 6.5" woofer, 1" tweeter' },
  },
  { slot: 'Subwoofer', part: '12 in sealed sub', category: 'subwoofer', specs: { driverIn: 12, driverCount: 1, enclosure: 'Sealed' } },
]

export default function Image() {
  return new ImageResponse(
    (
      <OgFrame>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: 56 }}>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ display: 'flex', fontSize: 68, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2.2, color: OG.fg }}>
              Build your home theater like you’d build a PC
            </div>
            <div style={{ display: 'flex', marginTop: 28, fontSize: 28, lineHeight: 1.35, color: OG.muted, maxWidth: 520 }}>
              Pick the parts, check they work together and find the best price.
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              width: 430,
              padding: '10px 24px',
              borderRadius: 24,
              backgroundColor: OG.panel,
              border: `1px solid ${OG.border}`,
              boxShadow: '0 24px 60px -20px rgba(0, 0, 0, 0.7)',
            }}
          >
            {PARTS.map((p, i) => (
              <div
                key={p.slot}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  padding: '14px 0',
                  borderTop: i === 0 ? 'none' : `1px solid ${OG.border}`,
                }}
              >
                <PartTile photo={null} category={p.category} specs={p.specs} size={64} padding={8} radius={12} />
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', fontSize: 18, color: OG.subtle }}>{p.slot}</div>
                  <div style={{ display: 'flex', fontSize: 24, fontWeight: 500, color: OG.fg, marginTop: 2 }}>{p.part}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </OgFrame>
    ),
    { ...size, fonts: OG_FONTS }
  )
}
