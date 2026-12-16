# Subwoofer catalog sources: older and discontinued models

Sources for the 17 rows appended to `data/catalog/subwoofer.json` on dec 16th, 2026 (rows 46-62): earlier SVS generations that the existing Pro and Revolution rows replaced. That covers the 1000, 2000, 3000 and 4000 series, the 13-Ultra and 16-Ultra flagships, the 12-Plus line and the PB12-NSD. Everything was read on dec 16th, 2026.

## How each field was sourced

- **Specs:** SVS keeps product pages up for discontinued subs (`productUrl`, `https://www.svsound.com/products/<handle>`). Driver size, RMS and peak amplifier power, enclosure, the -3dB low-frequency figure, app control and dimensions/weight come from each page's specifications tab. The same page is also served as JSON by Shopify at `<productUrl>.js`, which was used to read variant prices and availability. `svsound.com` sometimes refused direct reads, so some pages were read through the Wayback Machine, e.g. [PB-4000 snapshot](http://web.archive.org/web/20261202162216/https://www.svsound.com/products/pb-4000).
- **freqLowHz:** the -3dB figure in the standard or default tuning mode. Where a ported sub has several port modes, the extended modes are mentioned in the highlights only.
- **Cylinder subs (PC-2000, PC-4000, PC12-Plus, PC13-Ultra):** `widthIn` and `depthIn` are both the cylinder diameter (16.6 in), and `heightIn` is the height.
- **Images:** the main product image from SVS's Shopify CDN (`cdn.shopify.com/s/files/1/0921/3560/...`), as listed in the product feed.
- **MSRP:** the last price SVS lists for the lowest-priced finish. All variants show as unavailable, so this is the final list price, not a current offer.
- **Prices:** `[]` except the PB12-Plus, which SVS still listed as available at $1,399.99.
- **releaseYear:** set only where the series year is well documented (2000 series 2014, 16-Ultra 2015, 4000 series 2016, 3000 series 2018). Otherwise `null`.

## Per-row sources

| Slug | Sources |
|---|---|
| `svs-pb-4000` | [product page](https://www.svsound.com/products/pb-4000) |
| `svs-sb-4000` | [product page](https://www.svsound.com/products/sb-4000) |
| `svs-pb-3000` | [product page](https://www.svsound.com/products/pb-3000) |
| `svs-sb-3000` | [product page](https://www.svsound.com/products/sb-3000) |
| `svs-pb-2000` | [product page](https://www.svsound.com/products/pb-2000) |
| `svs-sb-2000` | [product page](https://www.svsound.com/products/sb-2000) |
| `svs-pc-2000` | [product page](https://www.svsound.com/products/pc-2000) |
| `svs-sb-1000` | [product page](https://www.svsound.com/products/sb-1000) |
| `svs-sb16-ultra` | [product page](https://www.svsound.com/products/sb16-ultra) |
| `svs-pb16-ultra` | [product page](https://www.svsound.com/products/pb16-ultra) |
| `svs-sb13-ultra` | [product page](https://www.svsound.com/products/sb13-ultra) |
| `svs-pb13-ultra` | [product page](https://www.svsound.com/products/pb13-ultra) |
| `svs-pc13-ultra` | [product page](https://www.svsound.com/products/pc13-ultra) |
| `svs-pb12-nsd` | [product page](https://www.svsound.com/products/pb12-nsd) |
| `svs-pc-4000` | [product page](https://www.svsound.com/products/pc-4000) |
| `svs-pc12-plus` | [product page](https://www.svsound.com/products/pc12-plus) |
| `svs-pb12-plus` | [product page](https://www.svsound.com/products/pb12-plus), [Manufacturer offer](https://www.svsound.com/products/pb12-plus) |

## Considered and left out

- REL's older models: REL's feed has no specs, and the spec pages were not reachable.
