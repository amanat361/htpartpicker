import type { Metadata } from 'next'
import NextLink from 'next/link'
import { TextPage, TextSection } from '@/components/shell/text-page'
import { pageMetadata } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({
  path: '/about',
  title: 'About',
  description: 'Who makes HT Part Picker, where the specs and prices come from, how the compatibility check works and how to report a mistake.',
})

export default function AboutPage() {
  return (
    <TextPage
      title="About HT Part Picker"
      intro="PC builders have had a site that checks their parts together for years. This is one for home theaters."
    >
      <TextSection title="Specs and prices">
        <p>
          Specs come from manufacturer pages, manuals, retailer listings and spec databases. When we can’t find a spec, we leave it blank instead of
          guessing.
        </p>
        <p>
          Each product page shows the date we last checked its prices. Stores change them often, so check the store before you buy. Many
          parts are discontinued and stay listed for people who own them or buy used.
        </p>
      </TextSection>
      <TextSection title="Compatibility">
        <p>
          The checker compares the parts in your build using their specs: receiver channels against your speakers, power, impedance, HDMI
          features, screen size and more. The <NextLink href="/guides">guides</NextLink> explain the rules behind it. Treat it as a second
          pair of eyes, and confirm anything important with the manufacturer.
        </p>
      </TextSection>
      <TextSection title="How we make money">
        <p>We don’t. There are no ads or sponsored listings, and store links don’t pay us.</p>
      </TextSection>
      <TextSection title="Found a mistake?">
        <p>
          Use “Report a mistake” on the product’s page, or email <a href="mailto:sam@firewave.dev">sam@firewave.dev</a>. The same address
          works for parts we’re missing.
        </p>
      </TextSection>
      <TextSection title="Who makes it">
        <p>
          <a href="https://www.firewave.dev" target="_blank" rel="noreferrer noopener">
            Firewave
          </a>
          , a small software studio in Lafayette, California.
        </p>
      </TextSection>
    </TextPage>
  )
}
