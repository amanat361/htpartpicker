# Screen catalog sources: more sizes, older lines and new brands

Sources for the 31 rows appended to `data/catalog/screen.json` on dec 16th, 2026 (rows 34-64). They cover older Elite Screens lines (Sable Frame 2, Sable Frame CineGrey 3D, the first three Aeon CLR generations, Aeon CineGrey, Manual, Yard Master, Spectrum, VMAX2 and ezCinema) and add Da-Lite (Model C, Cinema Contour) and Draper (Profile, Access V), which the catalog did not have before. All were read on dec 16th, 2026.

## How each field was sourced

- **Specs and price:** the ProjectorScreen.com Shopify product feed (`https://www.projectorscreen.com/products.json`, all pages), matched by the manufacturer SKU. The product title gives the diagonal, aspect, surface and gain (e.g. "Sable Frame 2 105\" diag. 51.5x91.5 16:9 CineWhite UHD-B 1.3 gain"). Width and height come from the title or the size option. Screen type and material come from the product line and surface: CLR/StarBright CLR surfaces are `CLR/UST ALR` with `ustCompatible: true`, CineGrey and Parallax Stratos are `Grey`/`ALR`, and white surfaces are `Matte White`.
- **gain:** only where the title states it. The Draper Profile listing names the surface (Matt White XT1000V) but gives no gain, so `gain` is `null`.
- **Prices:** one ProjectorScreen.com offer per row, using the live feed price and product URL. Where the feed showed the item unavailable, `prices` is `[]`.
- **Images:** the first image in the same feed entry (ProjectorScreen.com's Shopify CDN).
- **releaseYear / msrp / productUrl:** `null`. The retailer feed has no launch dates or list prices, and the manufacturer pages for these SKUs were not used.

## Per-row sources

| Slug | Sources |
|---|---|
| `elite-er100dhd3` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-er100dhd3-sable-frame-cinegrey-3d-100-diag-49x87-hdtv-16-9-cinegrey-3d-1-2-gain) |
| `elite-er110dhd3` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-er110dhd3-sable-frame-cinegrey-3d-110-diag-54x96-hdtv-16-9-cinegrey-3d-1-2-gain) |
| `elite-er120dhd3` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-er120dhd3-sable-frame-cinegrey-3d-120-diag-58-9x104-7-hdtv-16-9-cinegrey-3d-1-2-gain) |
| `elite-er105wh2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-er105wh2-sable-frame-2-105-diag-51-5x91-5-16-9-cinewhite-uhd-b-1-3-gain) |
| `elite-er115wh2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-er115wh2-sable-frame-2-115-diag-56-4x100-2-16-9-cinewhite-uhd-b-1-3-gain) |
| `elite-er128wh2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-er128wh2-sable-frame-2-128-diag-62-7x111-5-16-9-cinewhite-uhd-b-1-3-gain) |
| `elite-er158wh2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-er158wh2-sable-frame-2-158-diag-77-5x137-7-16-9-cinewhite-uhd-b-1-3-gain) |
| `elite-ar100h-clr` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-ar100h-clr-aeon-clr-100-diag-49x87-2-16-9-starbright-clr-0-6-gain) |
| `elite-ar123h-clr` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-aeon-clr-123-diag-16-9-ambient-light-rejecting-fixed-frame-projector-screens-ar123h-clr) |
| `elite-ar103h-clr2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-ar103h-clr2-aeon-clr-2-103-diag-50-5x89-8-16-9-clr-2-0-9-gain) |
| `elite-ar123h-clr2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-ar123h-clr2-aeon-clr-2-123-diag-61-3x108-9-16-9-clr-2-0-9-gain) |
| `elite-ar103h-clr3` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-aeon-clr-3-103-diag-16-9-edge-free-ceiling-ambient-light-rejecting-fixed-frame-projector-screen-ar103h-clr3) |
| `elite-ar123h-clr3` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-aeon-clr-3-123-diag-16-9-edge-free-ceiling-ambient-light-rejecting-fixed-frame-projector-screen-ar123h-clr3) |
| `elite-ar135h2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-ar135h2-aeon-series-135-diag-66-2x117-7-hdtv-16-9-cinegrey-1-gain) |
| `elite-ar158dhd3` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-ar158dhd3-aeon-cinegrey-3d-158-diag-77-5x137-7-16-9-cinegrey-3d-1-2-gain) |
| `elite-m110h` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-manual-b-110-diag-16-9-pull-down-manual-projector-screen-with-auto-lock-movie-home-theater-8k-4k-ultra-hd-3d-ready-2-year-warranty-m110h) |
| `elite-m135h` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-m135h-manual-b-135-diag-66-2x117-2-16-9-maxwhite2-1-1-gain) |
| `elite-m150uwh2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-m150uwh2-manual-150-diag-74x131-hdtv-16-9-maxwhite-1-1-gain) |
| `elite-oms110h2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-oms110h2-yard-master-2-110-diag-54x96-hdtv-16-9-cinewhite-1-1-gain) |
| `elite-oms135h2plus` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-yard-master-plus-series-135-inch-16-9-8k-ultra-hd-3d-ready-indoor-outdoor-portable) |
| `elite-oms180h2plus` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-yard-master-plus-series-180-inch-16-9-8k-ultra-hd-3d-ready-indoor-outdoor-portable) |
| `elite-electric150h2` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-electric150h2-spectrum-150-diag-73-6x130-7-hdtv-16-9-maxwhite-1-1-gain) |
| `elite-vmax135uwh3` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-screens-vmax-2-135-diag-16-9-wall-ceiling-electric-motorized-drop-down-hd-projection-projector-screen-vmax135uwh3) |
| `elite-f135nwh` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/elite-f135nwh-ezcinema-135-diag-66-2x117-hdtv-16-9-maxwhite-1-1-gain) |
| `dalite-model-c-79040` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/da-lite-model-c-79040-106-diag-52x92-16-9-matte-white-1-0) |
| `dalite-model-c-79042` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/da-lite-model-c-79042-133-diag-65x116-16-9-matte-white-1-0) |
| `dalite-cinema-contour-87157v` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/da-lite-cinema-contour-87157v-106-diag-52x92-hdtv-16-9-da-mat-1-0) |
| `dalite-cinema-contour-87171v` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/da-lite-cinema-contour-87171v-133-diag-65x116-hdtv-16-9-da-mat-1-0) |
| `dalite-cinema-contour-29963v` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/da-lite-cinema-contour-29963v-106-diag-52x92-16-9-parallax-stratos-1-0) |
| `draper-profile-plus-254203` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/draper-254203-profile-fixed-frame-screen-110diag-54x96-hdtv-16-9-matt-white-xt1000v) |
| `draper-access-v-140030cb` | [ProjectorScreen.com offer](https://www.projectorscreen.com/products/draper-140030cb-access-series-v-133-diag-65x116-hdtv-16-9-cineflex-ch1200v-1-2-gain) |
