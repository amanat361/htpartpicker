import type { Metadata } from 'next'
import { TextPage, TextSection } from '@/components/shell/text-page'
import { pageMetadata } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({
  path: '/privacy',
  title: 'Privacy',
  description: 'What HT Part Picker stores when you build, sign in or publish, who handles it and how to have it deleted.',
})

export default function PrivacyPage() {
  return (
    <TextPage title="Privacy" intro="We keep what the site needs to save your builds and sign you in. No ads, no analytics, nothing sold. Last updated December 22nd, 2026.">
      <TextSection title="Without an account">
        <p>
          When you start a build, we make an anonymous session so your browser can find it again. That uses a cookie and your browser’s
          storage. Your browser also remembers choices like the theme and your room plan.
        </p>
      </TextSection>
      <TextSection title="With an account">
        <p>
          We store your email address, your display name, your profile photo and your builds, votes and comments. If you use Google, we receive your name,
          email address and profile picture from Google. We use your first name and picture on your profile until you change them, and we get no
          access to anything else in your Google account.
        </p>
        <p>If you ask for a sign-in code, we use your email address and IP address to limit how many codes can be sent.</p>
      </TextSection>
      <TextSection title="What other people can see">
        <p>
          Builds you publish appear on the site with your display name and photo, along with your comments. An unpublished build can be opened by
          anyone who has its link, unless you make it private. Your email address is never shown.
        </p>
      </TextSection>
      <TextSection title="Who handles it">
        <p>
          Vercel hosts the site, Convex stores the data and Resend sends sign-in emails. As with any website, they receive technical
          details such as your IP address.
        </p>
      </TextSection>
      <TextSection title="Getting or deleting your data">
        <p>
          Email <a href="mailto:sam@firewave.dev">sam@firewave.dev</a> from the address on your account and we’ll send you a copy or delete
          it.
        </p>
      </TextSection>
    </TextPage>
  )
}
