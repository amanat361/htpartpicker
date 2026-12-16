# Speaker catalog sources: older and discontinued models

Sources for the 110 rows appended on dec 16th, 2026: 64 to `data/catalog/speaker-main.json` (rows 85-148) and 46 to `data/catalog/speaker-other.json` (rows 58-103). They cover earlier generations of the lines the catalog already carries: Klipsch (61), KEF (23), ELAC (13), Polk (8) and Q Acoustics (5). Everything was read on dec 16th, 2026.

## How each field was sourced

- **Specs** come only from manufacturer documents: Klipsch spec sheets (still hosted on Klipsch's CDN, `d2um2qdswy1tb0.cloudfront.net/spec-sheets/`), KEF brochures and info sheets, ELAC sales sheets and brochures (`elac.com/download/...`), Polk's Signature Series info sheet, and Q Acoustics' 3000i cut sheet and product information. Where KEF publishes metric sizes only, inches are converted from mm and pounds from kg. A field the document doesn't give is `null` (for example ELAC Uni-Fi 2.0 weights, and the "in-room" sensitivity of the 2022 Klipsch Reference R-40M, R-60M, R-605FA and R-30C, which isn't comparable to the anechoic figures elsewhere).
- **powerMaxW / powerMinW:** Klipsch's continuous (RMS) power handling goes into `powerMaxW`, with `powerMinW` null. KEF and Q Acoustics publish a recommended amplifier range, used as min/max. ELAC's maximum power figure goes into `powerMaxW`.
- **freqLowHz / freqHighHz:** the manufacturer's ±3 dB range (KEF: ±3 dB figure, not the -6 dB extension). Atmos modules from Klipsch only say "conforms to Dolby Atmos specification", so their range is `null`.
- **soldAs** follows how the maker's sheet or launch price lists the model. Most bookshelves, surrounds and Atmos modules are pairs and most towers and centers are single. The exceptions are the Klipsch RB-81 II and the RP-140D/RP-640D on-walls (single) and the Q Acoustics 3050i tower (pair).
- **MSRP** only where a launch or list price in US dollars was published: KEF 2010 Q (High-Def Digest review), KEF 2017 Q (High-Def Digest launch news), Polk Signature (ecoustics launch article), Q Acoustics 3000i (Q Acoustics press release), and two 2022 Klipsch Reference models (Widescreen Review). Pair prices stay pair prices, matching `soldAs`. 82 rows have no published US MSRP that could be confirmed, so `msrp` is `null`; UK, EU and Australian prices were not converted.
- **Prices:** `[]` on every row. These models are discontinued and no current new offer was confirmed.
- **Images:** the manufacturer's own product photo where one is still hosted (Klipsch on `klipsch.imgix.net`, chosen to be a clean product shot rather than a lifestyle photo). For KEF, ELAC and Q Acoustics the makers no longer host clean images of old models, so images come from authorized retailers' product photos (ListenUp, World Wide Stereo and Audio Advice Shopify CDNs; LDLC for the KEF Q750). Every image URL was checked to return an image and to show the right model. 36 rows have no image because none could be found.
- **releaseYear** comes from the "built from" year on Klipsch sheets, the series launch dates in the KEF, Polk and Q Acoustics sources, and ELAC's launch announcements. It is `null` where no year was documented (ELAC Debut Reference, Klipsch R-60M).
- **productUrl** is the manufacturer page only where one still loads (Klipsch keeps many retired product pages; ELAC keeps `elac.com/<model>` pages). It is `null` for the KEF, Polk and Q Acoustics rows and for the Klipsch R-25C and R-14SA, whose pages return 404.

## "KEF c600"

I could not verify a KEF C600 in the manufacturer documents. Possible matches include

- **KEF Q600c** (2010 Q Series center). Added as `kef-q600c`, with specs from KEF's 2010 Q Series brochure and price from High-Def Digest. The Q650c (2017, `kef-q650c`) is its successor.
- **KEF R600c** (2011 R Series center). It exists, but no KEF spec sheet or other reliable spec source could be reached, so it was left out rather than guessed.

Nothing was added under the name "C600".

## Per-row sources

| Slug | Sources |
|---|---|
| `klipsch-rp-150m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-150M-Spec-Sheet_2024-09-17-121517_lawt.pdf), [product page](https://www.klipsch.com/products/rp-150m/) |
| `klipsch-rp-280f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-280F-Spec-Sheet_2024-09-17-120636_jewt.pdf), [product page](https://www.klipsch.com/products/rp-280f-floorstanding-speaker/) |
| `klipsch-rp-280fa` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-280FA-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-280fa/) |
| `klipsch-rp-160m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-160M-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-160m/) |
| `klipsch-rp-250f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-250F-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-250f/) |
| `klipsch-rp-260f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-260F-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-260f/) |
| `klipsch-r-24f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-24F-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/r-24f/) |
| `klipsch-r-26f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-26F-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/r-26f/) |
| `klipsch-rp-400m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-400M_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-400m-bookshelf-speaker/) |
| `klipsch-rp-500m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-500M_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-500m-bookshelf-speaker/) |
| `klipsch-rp-600m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-600M_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-600m-bookshelf-speakers/) |
| `klipsch-rp-4000f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-4000F_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-4000f-floorstanding-speaker/) |
| `klipsch-rp-5000f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-5000F_Spec-Sheet_v01_200707_150701.pdf), [product page](https://www.klipsch.com/products/rp-5000f-floorstanding-speaker/) |
| `klipsch-rp-6000f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-6000F_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-6000f-floorstanding-speaker/) |
| `klipsch-rp-8000f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-8000F_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-8000f-floorstanding-speaker/) |
| `klipsch-rp-8060fa` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-8060FA_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-8060fa-dolby-atmos-floorstanding-speaker/) |
| `klipsch-rp-500m-ii` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-500M-II_Spec-Sheet_v02_2022-05-18-131859_rlqj.pdf), [product page](https://www.klipsch.com/products/rp-500m-ii-bookshelf-speakers/) |
| `klipsch-rp-8060fa-ii` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-8060FA-II_Spec-Sheet_v02.pdf), [product page](https://www.klipsch.com/products/rp-8060fa-ii-dolby-atmos-floorstanding-speaker/) |
| `klipsch-r-14m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-14M-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/r-14m-bookshelf-speakers/) |
| `klipsch-r-15m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-15M-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/r-15m/) |
| `klipsch-r-28f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-28F-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/r-28f/) |
| `klipsch-r-41m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-41M_Spec-Sheet_v01_2024-07-16-122937_qtkg.pdf), [product page](https://www.klipsch.com/products/r-41m-bookshelf-speaker/) |
| `klipsch-r-51m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-51M_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/r-51m-bookshelf-speaker/) |
| `klipsch-r-610f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-610F_Spec-Sheet_v01_2024-07-16-012909_mulo.pdf), [product page](https://www.klipsch.com/products/r-610f-floorstanding-speaker/) |
| `klipsch-r-620f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-620F_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/r-620f-floorstanding-speaker/) |
| `klipsch-r-820f` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-820F_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/r-820f-floorstanding-speaker/) |
| `klipsch-r-625fa` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-625FA_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/r-625fa-dolby-atmos-floorstanding-speaker/) |
| `klipsch-r-40m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/Reference-R-40M-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/r-40m-bookshelf-speakers/) |
| `klipsch-r-60m` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/Reference-R-60M-Spec-Sheet-v03.pdf), [product page](https://www.klipsch.com/products/r-60m-bookshelf-speakers/) |
| `klipsch-r-605fa` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/Reference-R-605FA-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/r-605fa-dolby-atmos-floorstanding-speaker/), [price (Widescreen Review)](https://www.widescreenreview.com/news_detail.php?id=22951) |
| `klipsch-rb-81-ii` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RB-81_II_2024-07-10-005158_tlzn.pdf), [product page](https://www.klipsch.com/products/rb-81-ii-bookshelf-speaker/) |
| `klipsch-rf-7-iii` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RF-7-III_Spec-Sheet-v02_2024-07-15-231056_nyjn.pdf), [product page](https://www.klipsch.com/products/rf-7-iii-floorstanding-speaker/) |
| `kef-q100` | [KEF Q Series brochure (2010)](https://www.on-off-on.ru/upload/iblock/6da/6da7e6a76b5de8535c958e98c8fd50c1.pdf), [US price (High-Def Digest)](https://hdgear.highdefdigest.com/28595/kefqseriesspeakers.html) |
| `kef-q300` | [KEF Q Series brochure (2010)](https://www.on-off-on.ru/upload/iblock/6da/6da7e6a76b5de8535c958e98c8fd50c1.pdf), [US price (High-Def Digest)](https://hdgear.highdefdigest.com/28595/kefqseriesspeakers.html) |
| `kef-q500` | [KEF Q Series brochure (2010)](https://www.on-off-on.ru/upload/iblock/6da/6da7e6a76b5de8535c958e98c8fd50c1.pdf), [US price (High-Def Digest)](https://hdgear.highdefdigest.com/28595/kefqseriesspeakers.html) |
| `kef-q700` | [KEF Q Series brochure (2010)](https://www.on-off-on.ru/upload/iblock/6da/6da7e6a76b5de8535c958e98c8fd50c1.pdf), [US price (High-Def Digest)](https://hdgear.highdefdigest.com/28595/kefqseriesspeakers.html) |
| `kef-q900` | [KEF Q Series brochure (2010)](https://www.on-off-on.ru/upload/iblock/6da/6da7e6a76b5de8535c958e98c8fd50c1.pdf), [US price (High-Def Digest)](https://hdgear.highdefdigest.com/28595/kefqseriesspeakers.html) |
| `kef-q150` | [KEF Q Series info sheet (08.2019)](https://r2.gear4music.com/media/94/949897/download_949897.pdf), [US price (High-Def Digest)](https://www.highdefdigest.com/news/show/kef-launches-new-2017-q-series-speaker-lineup/39055) |
| `kef-q350` | [KEF Q Series info sheet (08.2019)](https://r2.gear4music.com/media/94/949897/download_949897.pdf), [US price (High-Def Digest)](https://www.highdefdigest.com/news/show/kef-launches-new-2017-q-series-speaker-lineup/39055) |
| `kef-q550` | [KEF Q Series info sheet (08.2019)](https://r2.gear4music.com/media/94/949897/download_949897.pdf), [US price (High-Def Digest)](https://www.highdefdigest.com/news/show/kef-launches-new-2017-q-series-speaker-lineup/39055) |
| `kef-q750` | [KEF Q Series info sheet (08.2019)](https://r2.gear4music.com/media/94/949897/download_949897.pdf), [US price (High-Def Digest)](https://www.highdefdigest.com/news/show/kef-launches-new-2017-q-series-speaker-lineup/39055) |
| `kef-q950` | [KEF Q Series info sheet (08.2019)](https://r2.gear4music.com/media/94/949897/download_949897.pdf), [US price (High-Def Digest)](https://www.highdefdigest.com/news/show/kef-launches-new-2017-q-series-speaker-lineup/39055) |
| `kef-r3` | [KEF R Series brochure](https://assets.kef.com/documents/rseries/R_brochure_EN_Final.pdf) |
| `kef-r5` | [KEF R Series brochure](https://assets.kef.com/documents/rseries/R_brochure_EN_Final.pdf) |
| `kef-r7` | [KEF R Series brochure](https://assets.kef.com/documents/rseries/R_brochure_EN_Final.pdf) |
| `kef-r11` | [KEF R Series brochure](https://assets.kef.com/documents/rseries/R_brochure_EN_Final.pdf) |
| `kef-ls50` | [KEF LS50 info sheet](https://assets.kef.com/archive/ls50/ls50_infosheet.pdf) |
| `polk-signature-s60` | [Polk Signature Series info sheet](https://www.polkaudio.com/on/demandware.static/-/Library-Sites-polk_europe_shared/default/dw9b9d8244/downloads/P_Signature%20Series_Product%20Info%20Sheet_Black%20Walnut.pdf), [launch prices (ecoustics)](https://www.ecoustics.com/products/polk-audio-signature-series-loudspeakers/) |
| `polk-signature-s55` | [Polk Signature Series info sheet](https://www.polkaudio.com/on/demandware.static/-/Library-Sites-polk_europe_shared/default/dw9b9d8244/downloads/P_Signature%20Series_Product%20Info%20Sheet_Black%20Walnut.pdf), [launch prices (ecoustics)](https://www.ecoustics.com/products/polk-audio-signature-series-loudspeakers/) |
| `polk-signature-s50` | [Polk Signature Series info sheet](https://www.polkaudio.com/on/demandware.static/-/Library-Sites-polk_europe_shared/default/dw9b9d8244/downloads/P_Signature%20Series_Product%20Info%20Sheet_Black%20Walnut.pdf), [launch prices (ecoustics)](https://www.ecoustics.com/products/polk-audio-signature-series-loudspeakers/) |
| `polk-signature-s20` | [Polk Signature Series info sheet](https://www.polkaudio.com/on/demandware.static/-/Library-Sites-polk_europe_shared/default/dw9b9d8244/downloads/P_Signature%20Series_Product%20Info%20Sheet_Black%20Walnut.pdf), [launch prices (ecoustics)](https://www.ecoustics.com/products/polk-audio-signature-series-loudspeakers/) |
| `polk-signature-s15` | [Polk Signature Series info sheet](https://www.polkaudio.com/on/demandware.static/-/Library-Sites-polk_europe_shared/default/dw9b9d8244/downloads/P_Signature%20Series_Product%20Info%20Sheet_Black%20Walnut.pdf), [launch prices (ecoustics)](https://www.ecoustics.com/products/polk-audio-signature-series-loudspeakers/) |
| `elac-debut-2-b52` | [ELAC sales sheet](https://elac.com/download/db52/sales-sheet_1.0.0.pdf), [product page](https://elac.com/db52) |
| `elac-debut-2-b62` | [ELAC sales sheet](https://elac.com/download/db62/sales-sheet_1.0.0_3.pdf), [product page](https://elac.com/db62) |
| `elac-debut-2-f52` | [ELAC sales sheet](https://elac.com/download/df52/sales-sheet_1.0.0_1.pdf), [product page](https://elac.com/df52) |
| `elac-debut-2-f62` | [ELAC sales sheet](https://elac.com/download/df62/sales-sheet_1.0.0.pdf), [product page](https://elac.com/df62) |
| `elac-uni-fi-2-ub52` | [ELAC Uni-Fi 2.0 brochure](https://elac.com/download/ub52/elac-uni-fi-2-0-en.pdf), [product page](https://elac.com/ub52) |
| `elac-uni-fi-2-uf52` | [ELAC Uni-Fi 2.0 brochure](https://elac.com/download/uf52/elac-uni-fi-2-0-en.pdf), [product page](https://elac.com/uf52) |
| `elac-debut-reference-dbr62` | [ELAC Debut Reference brochure](https://elac.com/download/dbr62/elac-debut-reference-eng.pdf), [product page](https://elac.com/dbr62) |
| `elac-debut-reference-dfr52` | [ELAC Debut Reference brochure](https://elac.com/download/dfr52/elac-debut-reference-eng.pdf), [product page](https://elac.com/dfr52) |
| `q-acoustics-3010i` | [3000i cut sheet](https://audiotehnika.ee/media/wysiwyg/files/Q_Acoustics_3000i_Series_Cut_Sheet.pdf), [3000i product info (DE)](https://www.projekt-akustik.de/mediafiles/Sonstiges/Hersteller/Q-Acoustics/Produktinformationen/Q-Acoustics-Serie-3000i-Produktinformationen.pdf), [launch release, prices](https://newsroom.qacoustics.co.uk/2018/04/18/q-acoustics-introduces-a-bigger-sound-and-premium-design-with-new-3000i-loudspeaker-series/) |
| `q-acoustics-3020i` | [3000i cut sheet](https://audiotehnika.ee/media/wysiwyg/files/Q_Acoustics_3000i_Series_Cut_Sheet.pdf), [3000i product info (DE)](https://www.projekt-akustik.de/mediafiles/Sonstiges/Hersteller/Q-Acoustics/Produktinformationen/Q-Acoustics-Serie-3000i-Produktinformationen.pdf), [launch release, prices](https://newsroom.qacoustics.co.uk/2018/04/18/q-acoustics-introduces-a-bigger-sound-and-premium-design-with-new-3000i-loudspeaker-series/) |
| `q-acoustics-3030i` | [3000i cut sheet](https://audiotehnika.ee/media/wysiwyg/files/Q_Acoustics_3000i_Series_Cut_Sheet.pdf), [3000i product info (DE)](https://www.projekt-akustik.de/mediafiles/Sonstiges/Hersteller/Q-Acoustics/Produktinformationen/Q-Acoustics-Serie-3000i-Produktinformationen.pdf), [launch release, prices](https://newsroom.qacoustics.co.uk/2018/04/18/q-acoustics-introduces-a-bigger-sound-and-premium-design-with-new-3000i-loudspeaker-series/) |
| `q-acoustics-3050i` | [3000i cut sheet](https://audiotehnika.ee/media/wysiwyg/files/Q_Acoustics_3000i_Series_Cut_Sheet.pdf), [3000i product info (DE)](https://www.projekt-akustik.de/mediafiles/Sonstiges/Hersteller/Q-Acoustics/Produktinformationen/Q-Acoustics-Serie-3000i-Produktinformationen.pdf), [launch release, prices](https://newsroom.qacoustics.co.uk/2018/04/18/q-acoustics-introduces-a-bigger-sound-and-premium-design-with-new-3000i-loudspeaker-series/) |
| `klipsch-rp-450c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-450C-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-450c/) |
| `klipsch-rp-250c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-250C-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-250c/) |
| `klipsch-rp-440c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-440C-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-440c/) |
| `klipsch-rp-450ca` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-450CA-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-450ca/) |
| `klipsch-rp-140sa` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-140SA-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-140sa/) |
| `klipsch-rp-250s` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-250S-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-250s/) |
| `klipsch-rp-240s` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-240S-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-240s/) |
| `klipsch-r-25c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-25C-Spec-Sheet.pdf) |
| `klipsch-r-14s` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-14S-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/r-14s/) |
| `klipsch-r-14sa` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-14SA-Spec-Sheet.pdf) |
| `klipsch-rp-400c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-400C_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-400c-center-channel-speaker/) |
| `klipsch-rp-500c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-500C_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-500c-center-channel-speaker/) |
| `klipsch-rp-600c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-600C_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-600c-center-channel-speaker/) |
| `klipsch-rp-404c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-404C_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-404c-center-channel-speaker/) |
| `klipsch-rp-504c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-504C_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-504c-center-channel-speaker/) |
| `klipsch-rp-500sa` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-500SA_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-500sa-dolby-atmos-elevation-surround-speaker/) |
| `klipsch-rp-502s` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-502S_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-502s-surround-sound-speaker/) |
| `klipsch-rp-402s` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-402S_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/rp-402s-surround-sound-speaker/) |
| `klipsch-rp-140d` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-140D-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-140d-on-wall-speaker/) |
| `klipsch-rp-640d` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-640D-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/rp-640d-on-wall-speaker/) |
| `klipsch-rp-500c-ii` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-500C-II_Spec-Sheet_v02.pdf), [product page](https://www.klipsch.com/products/rp-500c-ii-center-channel-speaker/) |
| `klipsch-rp-404c-ii` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-404C-II_Spec-Sheet_v02.pdf), [product page](https://www.klipsch.com/products/rp-404c-ii-center-channel-speaker/) |
| `klipsch-rp-504c-ii` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RP-504C-II_Spec-Sheet_v02.pdf), [product page](https://www.klipsch.com/products/rp-504c-ii-center-channel-speaker/) |
| `klipsch-r-52c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-52C_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/r-52c-center-channel-speaker/) |
| `klipsch-r-34c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-34C_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/r-34c-center-channel-speaker/) |
| `klipsch-r-41sa` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/R-41SA_Spec-Sheet_v01.pdf), [product page](https://www.klipsch.com/products/r-41sa-dolby-atmos-speaker/) |
| `klipsch-r-30c` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/Reference-R-30C-Spec-Sheet.pdf), [product page](https://www.klipsch.com/products/r-30c-center-channel-speaker/), [price (Widescreen Review)](https://www.widescreenreview.com/news_detail.php?id=22951) |
| `klipsch-rc-62-ii` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RC62IIcutsheet_635042119045410000.pdf), [product page](https://www.klipsch.com/products/rc-62-ii-center-speaker/) |
| `klipsch-rc-64-iii` | [Klipsch spec sheet](https://d2um2qdswy1tb0.cloudfront.net/spec-sheets/RC-64-III_Spec-Sheet-v02_2024-07-15-232838_pnsd.pdf), [product page](https://www.klipsch.com/products/rc-64-iii-center-channel-speaker/) |
| `kef-q600c` | [KEF Q Series brochure (2010)](https://www.on-off-on.ru/upload/iblock/6da/6da7e6a76b5de8535c958e98c8fd50c1.pdf), [US price (High-Def Digest)](https://hdgear.highdefdigest.com/28595/kefqseriesspeakers.html) |
| `kef-q200c` | [KEF Q Series brochure (2010)](https://www.on-off-on.ru/upload/iblock/6da/6da7e6a76b5de8535c958e98c8fd50c1.pdf), [US price (High-Def Digest)](https://hdgear.highdefdigest.com/28595/kefqseriesspeakers.html) |
| `kef-q800ds` | [KEF Q Series brochure (2010)](https://www.on-off-on.ru/upload/iblock/6da/6da7e6a76b5de8535c958e98c8fd50c1.pdf) |
| `kef-q650c` | [KEF Q Series info sheet (08.2019)](https://r2.gear4music.com/media/94/949897/download_949897.pdf), [US price (High-Def Digest)](https://www.highdefdigest.com/news/show/kef-launches-new-2017-q-series-speaker-lineup/39055) |
| `kef-q250c` | [KEF Q Series info sheet (08.2019)](https://r2.gear4music.com/media/94/949897/download_949897.pdf), [launch release](https://hometheaterhifi.com/press-releases/kef-introduces-the-q250c-to-award-winning-q-series-range/) |
| `kef-q50a` | [KEF Q Series info sheet (08.2019)](https://r2.gear4music.com/media/94/949897/download_949897.pdf) |
| `kef-r2c` | [KEF R Series brochure](https://assets.kef.com/documents/rseries/R_brochure_EN_Final.pdf) |
| `kef-r8a` | [KEF R Series brochure](https://assets.kef.com/documents/rseries/R_brochure_EN_Final.pdf) |
| `polk-signature-s35` | [Polk Signature Series info sheet](https://www.polkaudio.com/on/demandware.static/-/Library-Sites-polk_europe_shared/default/dw9b9d8244/downloads/P_Signature%20Series_Product%20Info%20Sheet_Black%20Walnut.pdf), [launch prices (ecoustics)](https://www.ecoustics.com/products/polk-audio-signature-series-loudspeakers/) |
| `polk-signature-s30` | [Polk Signature Series info sheet](https://www.polkaudio.com/on/demandware.static/-/Library-Sites-polk_europe_shared/default/dw9b9d8244/downloads/P_Signature%20Series_Product%20Info%20Sheet_Black%20Walnut.pdf), [launch prices (ecoustics)](https://www.ecoustics.com/products/polk-audio-signature-series-loudspeakers/) |
| `polk-signature-s10` | [Polk Signature Series info sheet](https://www.polkaudio.com/on/demandware.static/-/Library-Sites-polk_europe_shared/default/dw9b9d8244/downloads/P_Signature%20Series_Product%20Info%20Sheet_Black%20Walnut.pdf), [launch prices (ecoustics)](https://www.ecoustics.com/products/polk-audio-signature-series-loudspeakers/) |
| `elac-debut-2-c52` | [ELAC sales sheet](https://elac.com/download/dc52/debut-2-0-c5-2-sell-sheet.pdf), [product page](https://elac.com/dc52) |
| `elac-debut-2-c62` | [ELAC sales sheet](https://elac.com/download/dc62/sales-sheet_1.0.0.pdf), [product page](https://elac.com/dc62) |
| `elac-debut-2-a42` | [ELAC sales sheet](https://elac.com/download/da42/debut-2-0-a4-2-sell-sheet.pdf), [product page](https://elac.com/da42) |
| `elac-uni-fi-2-uc52` | [ELAC Uni-Fi 2.0 brochure](https://elac.com/download/uc52/elac-uni-fi-2-0-en.pdf), [product page](https://elac.com/uc52) |
| `elac-debut-reference-dcr52` | [ELAC Debut Reference brochure](https://elac.com/download/dcr52/elac-debut-reference-eng.pdf), [product page](https://elac.com/dcr52) |
| `q-acoustics-3090ci` | [3000i cut sheet](https://audiotehnika.ee/media/wysiwyg/files/Q_Acoustics_3000i_Series_Cut_Sheet.pdf), [3000i product info (DE)](https://www.projekt-akustik.de/mediafiles/Sonstiges/Hersteller/Q-Acoustics/Produktinformationen/Q-Acoustics-Serie-3000i-Produktinformationen.pdf), [launch release, prices](https://newsroom.qacoustics.co.uk/2018/04/18/q-acoustics-introduces-a-bigger-sound-and-premium-design-with-new-3000i-loudspeaker-series/) |

## Considered and left out

- KEF's 2011 R Series, including the R600c: no reachable official spec document.
- Several retailers (Crutchfield, Best Buy, Audioholics, Sound & Vision) blocked automated reads, so they could not be used to confirm prices or specs.
