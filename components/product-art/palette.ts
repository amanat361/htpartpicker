import type { ArtPalette } from './product-art'

/**
 * Hex stand-ins for the --image-tile tokens (dark theme values), for renderers that can't read CSS
 * variables or color-mix: next/og (Satori + resvg). Keep in step with TILE_PALETTE.
 */
export const OG_TILE_PALETTE: ArtPalette & { tile: string } = {
  tile: '#e9e7e3',
  line: '#57534e',
  body: '#dcd9d4',
  dark: '#2a2826',
  surface: '#f7f6f4',
  mid: '#b3afa9',
}
