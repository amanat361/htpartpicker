/**
 * The canonical origin, for metadataBase, canonical URLs, the sitemap and robots. Production
 * serves www (the apex redirects to it), so the fallback is www too: a canonical that redirects is
 * a weaker signal. Override per deploy with NEXT_PUBLIC_SITE_URL.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.htpartpicker.com').replace(/\/+$/, '')

export const SITE_NAME = 'HT Part Picker'

export const SITE_DESCRIPTION =
  'Build your home theater like you would build a PC. Pick a display, receiver, speakers and subwoofers, check they work together and find the best price.'
