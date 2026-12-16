# Projector catalog sources: older and discontinued models

Sources for the 21 rows appended to `data/catalog/projector.json` on dec 16th, 2026 (rows 26-46): 18 Epson home theater projectors from the 2009 Home Cinema 8350 to the 2021 EpiqVision Ultra LS300, plus the Sony VPL-VW295ES, JVC DLA-NX5 and Optoma UHD50X. Everything was read from the pages below on dec 16th, 2026.

## How each field was sourced

- **Epson specs:** the model's epson.com product page (`productUrl`, `https://epson.com/p/<SKU>`) and the specification sheet PDF linked from it (served from `mediaserver.goepson.com/ImConvServlet/...`). Epson still serves these pages for discontinued models. Lumens are Epson's rated color/white brightness; throw ratio, lens shift, HDMI count, HDR formats, fan noise (the high end of the quoted range, normal mode) and weight come from the spec table.
- **Epson pixel shift:** `pixelShift4K` is `true` where Epson lists "4K PRO-UHD" or "4K Enhancement" (1080p panels shifted to 4K-class detail). `nativeResolution` stays `1080p` for these, because the panels are 1080p.
- **LS10000:** Epson's reflective 3LCD ("3LCD Reflective") panels are the LCoS-style design, so `tech` is `LCoS`, the closest value the schema allows.
- **hdmi21 / earc:** none of these older models has HDMI 2.1, so `hdmi21` is `false`. `earc` is `false`; the LS500, LS300 and EF12 have plain ARC, not eARC.
- **inputLagMs:** `null` unless the manufacturer published it (Optoma UHD50X: 15.7 ms at 1080p/240Hz, from its spec sheet).
- **Images:** Epson's own product photo (`mediaserver.goepson.com/adaptivemedia/rendition?...`, the same format as the existing Epson rows). JVC and Optoma images are the `og:image` on their product pages; each was checked to return an image. The Sony row has no image because Sony's US site blocks automated reads.
- **MSRP:** the last list price shown on the Epson product page for discontinued models. Where the page only showed a sale price or nothing, `msrp` is `null` (HC2100, 2040, 1060, 880, 2200, 8350, LS500). The Sony, JVC and Optoma MSRPs are US launch prices from the spec sheets and announcements below.
- **Prices:** Epson lists the Home Cinema 3800 at $1,799.99 but marks it out of stock. No verified active offers for this batch.
- **Throw ratio left `null`:** HC8350 and LS300 (no ratio on the spec sheet), and JVC DLA-NX5 (JVC publishes throw distance tables, not a ratio; only third-party calculators list one).

## Per-row sources

| Slug | Sources |
|---|---|
| `epson-home-cinema-5040ub` | [product page](https://epson.com/p/V11H713020), [Epson spec page](https://epson.com/p/V11H713020) |
| `epson-pro-cinema-4040` | [product page](https://epson.com/p/V11H715020MB) |
| `epson-home-cinema-4010` | [product page](https://epson.com/p/V11H932020) |
| `epson-home-cinema-3800` | [product page](https://epson.com/p/V11H959020) |
| `epson-home-cinema-3200` | [product page](https://epson.com/p/V11H961020) |
| `epson-home-cinema-3900` | [product page](https://epson.com/p/V11H798020) |
| `epson-home-cinema-2150` | [product page](https://epson.com/p/V11H852020) |
| `epson-home-cinema-2100` | [product page](https://epson.com/p/V11H851020) |
| `epson-home-cinema-2040` | [product page](https://epson.com/p/V11H707020) |
| `epson-home-cinema-1060` | [product page](https://epson.com/p/V11H849020) |
| `epson-home-cinema-880` | [product page](https://epson.com/p/V11H979020) |
| `epson-home-cinema-2200` | [product page](https://epson.com/p/V11HA12020) |
| `epson-home-cinema-5030ub` | [product page](https://epson.com/p/V11H585020) |
| `epson-home-cinema-8350` | [product page](https://epson.com/p/V11H373120) |
| `epson-pro-cinema-ls10000` | [product page](https://epson.com/p/V11H488020KB) |
| `epson-epiqvision-ultra-ls500` | [product page](https://epson.com/p/V11H956620) |
| `epson-epiqvision-ultra-ls300` | [product page](https://epson.com/p/V11HA07120) |
| `epson-epiqvision-mini-ef12` | [product page](https://epson.com/p/V11HA14020) |
| `sony-vpl-vw295es` | [Sony spec sheet (Abt)](https://content.abt.com/documents/111271/SpecificationsSheet_VPLVW295ESW.pdf), [Projector Reviews spec PDF](https://www.projectorreviews.com/wp-content/uploads/2018/11/sony_vw295es.pdf), [Frontum (throw ratio)](https://frontum.co.uk/projectors/sony-vpl-vw295es), [Sound & Vision specs](https://www.soundandvision.com/content/sony-vpl-vw295es-4k-video-projector-review-specs), [Abt listing](https://www.abt.com/Sony-White-4K-SXRD-Home-Cinema-Projector-VPLVW295ESW/p/153444.html) |
| `jvc-dla-nx5` | [product page](https://www.jvc.com/usa/projectors/procision/dla-nx5/), [JVC DLA-NX5 brochure](https://www.projectorreviews.com/wp-content/uploads/2018/09/JVC_DLA-NX5.pdf) |
| `optoma-uhd50x` | [product page](https://www.optomausa.com/product-details/uhd50x), [Optoma spec sheet](https://www.optomausa.com/ContentStorage/Documents/28cb09a0-7d61-4ebe-954c-9321df31f22b.pdf), [Abt listing](https://www.abt.com/Optoma-Worlds-First-240-Hz-Projector-UHD50X/p/145327.html) |

## Considered and left out

- Epson EF-100: 1280x800 native, which the `nativeResolution` enum does not allow.
- Epson Home Cinema 2250, 5020UB, 6040UB, 8700UB and Pro Cinema LS11000: spec pages were missing key fields (throw ratio, lumens or HDR), so they were skipped instead of guessed.
- BenQ HT3550 and HT2050A: BenQ's pages load specs with JavaScript and the spec PDF fetch failed, so the rows were not grounded well enough.
