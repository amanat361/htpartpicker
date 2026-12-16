# TV catalog sources: older and discontinued models

Sources for the 99 rows appended to `data/catalog/tv.json` on dec 16th, 2026 (rows 66-164): LG OLED from the 2020 CX through the 2024 C4/G4/B4, plus LG QNED, NanoCell and UHD LCD lines, and Samsung OLED, Neo QLED and QLED from 2022-2024. Everything was read from the pages below on dec 16th, 2026.

## How each field was sourced

- **Specs and dimensions (LG):** the model's own LG USA product page (`productUrl`). Its embedded spec table gives display type, refresh rate, HDMI inputs and how many run at 4K/120, the eARC port, HDR formats, VRR, webOS version, size without stand and weight without stand. These pages still load for discontinued models.
- **Specs and dimensions (Samsung):** Samsung USA has removed its pages for these models (they return 404), so specs come from the Samsung Canada page for the same set (`productUrl`; the `...XZC` model is the Canadian SKU of the US `...XZA`). Dimensions in mm and weights in kg were converted to inches and pounds and rounded to 0.1. HDMI 2.1 counts come from the "HDMI (High Frame Rate)" row, e.g. "4K 144Hz (for HDMI 1/2/3/4)".
- **Images:** the main gallery photo on the same manufacturer page (LG: `media.us.lg.com` gallery image; Samsung: `images.samsung.com` gallery image with the `$720_576_PNG$` preset that the existing rows also use). Every URL was checked to return `image/jpeg` or `image/png`.
- **MSRP:** US launch prices from LG and Samsung announcements (below). Where no exact per-size US launch price was published, `msrp` is `null`. These are launch MSRPs, not current prices.
- **Prices:** `[]` on every row. None of these models had a verified current new offer, and no prices were guessed.
- **peakBrightnessNits:** `null` on every row. RTINGS loads its measurements with JavaScript, so they could not be read reliably.

## MSRP sources

- LG 2020 (CX): LG USA release, mar 16th, 2020, as reported by [Display Daily](https://displaydaily.com/lg-usa-begins-rollout-of-2020-oled-tv-lineup/), [Sound & Vision](https://www.soundandvision.com/node/120327) and LG's [pricing PDF](https://www.lg.com/us/press-release/LG-OLED-Pricing-Availability.pdf): 48" $1,499, 55" $1,799, 77" $4,999.
- LG 2021 (C1): [LG USA pricing release PDF, mar 24th, 2021](https://www.lg.com/us/PDF/press-release/Release-2021-LG-OLED-TV-Pricing-Avail-3-24-2021.pdf).
- LG 2022 (C2, G2, B2): [LG USA "LG begins U.S. rollout of 2022 OLED TV lineup"](https://www.lg.com/us/press-release/lg-begins-us-rollout-of-2022-oled-tv-lineup). The release lists the 77" C2 as "OLED77C1PUA" at $3,499, an obvious typo inside the C2 table.
- LG 2023 (C3, G3, B3): [LG USA 2023 pricing PDF](https://lg.com/us/press-release/LG-OLED-2023-Pricing-Availability.pdf).
- LG 2024 (C4, G4): [LG USA 2024 pricing PDF](https://lg.com/us/press-release/2024_OLED_TV_Pricing_Availability.pdf). The 42" C4 ($1,499) is in the [LG USA 2024 rollout release](https://www.lg.com/us/press-release/lg-begins-us-rollout-of-2024-oled-evo-tv-lineup). That PDF prices the 55" and 65" G4 as the wall-mount `G4WUA`; the rows here are the stand versions (`G4SUB`), so their `msrp` is `null`. No US B4 launch prices were published, so B4 `msrp` is `null`.
- Samsung S95B (2022): 55" $2,199.99 and 65" $2,999.99, from [TechRadar's report of Samsung's corrected US prices](https://techradar.com/news/samsung-announces-us-prices-for-its-oled-tvs-and-theres-good-and-bad-news).
- Samsung 2024: [Samsung US newsroom](https://news.samsung.com/us/samsung-2024-tv-audio-products-now-available-pre-order-music-frame/) and [Residential Systems](https://www.residentialsystems.com/news/samsung-announces-pricing-for-2024-tv-and-audio-lineups) give only "starts at" prices. Those match the smallest sizes listed here: S95D 55" $2,599 and S90D 55" $1,999. Other 2024 sizes have only rounded third-party figures, so their `msrp` is `null`.

## Values not printed on the manufacturer page

- **LG C3 and G3 refresh rate (120Hz):** the 2023 pages have no "Refresh Rate" row, but they list all four HDMI inputs as 4K 120Hz. The [RTINGS C3 review](https://www.rtings.com/tv/reviews/lg/c3-oled) describes a 120Hz panel.
- **LG QNED80URA refresh rate (120Hz):** the US page has no refresh row. LG Canada's [65QNED80URA page](https://www.lg.com/ca_en/tv-soundbars/smart-tvs/65qned80ura/) and the [RTINGS QNED80 2023 review](https://www.rtings.com/tv/reviews/lg/qned80-2023) list 120Hz native. The 55" QNED80URA was left out because its panel speed could not be confirmed.
- **LG CX HDMI 2.1 (4 ports):** the CX page lists four HDMI inputs and VRR but not which run at 4K/120. The [RTINGS CX review](https://www.rtings.com/tv/reviews/lg/cx-oled) describes the HDMI 2.1 inputs.
- **LG 75QNED80UQA HDMI 2.1 (2 ports):** its page leaves out the "Latest HDMI" row. The 65" page of the same line lists HDMI 3 and 4.
- **LG M3 77" VRR:** the 77" page leaves out the VRR row. The 83" M3 page lists it, and both list VRR support on the Zero Connect HDMI inputs.
- **LG budget LCDs (QNED80T, UR9000, UT8000, NANO75):** VRR is `false` and HDMI 2.1 is `0` because their pages list neither VRR nor 4K/120 HDMI, and the panels are 60Hz native.
- **LG webOS version on 2020-2022 pages that say just "webOS":** CX = webOS 5, C1/NANO75 (2021) = webOS 6, 2022 models = webOS 22.
- **Samsung S95B (refresh 120Hz, 4 HDMI 2.1 ports):** the Canadian page leaves out both rows. The [RTINGS S95B review](https://www.rtings.com/tv/reviews/samsung/s95b-oled) describes HDMI 2.1 bandwidth on all four ports.
- **Samsung HDR list:** Samsung pages confirm HDR10+. HDR10 and HLG are listed to match the existing Samsung rows. Samsung does not support Dolby Vision.
- **Samsung panel:** S95B and S95D are QD-OLED. S90D and S85D ship with different OLED panel types by size and batch, so they are marked `OLED`.

## Left out

- Sony (A80L, A95L, X90L, Bravia 7/8 2024, ...): every Sony host (sony.com, sony.ca, electronics.sony.com) returned 403 Access Denied to scripted requests, so no specs could be verified.
- Samsung S90C, S95C and QN90C: removed from both Samsung US and Samsung Canada.
- Hisense U8N/U7N/U6N: Hisense US loads specs with JavaScript.
- TCL, Crutchfield, B&H and displayspecifications.com sit behind bot challenges.
- LG 55" and 77" C1, 55" C2, 65" CX, 65" B2, the G1 line and the 55"/65" G4WUA: LG USA redirects these pages to category pages.

## Row-by-row source pages

| slug | model | spec, image and product page |
| --- | --- | --- |
| `lg-qned80t-55` | 55QNED80TUC | https://www.lg.com/us/tvs/lg-55qned80tuc-qned-4k-tv |
| `lg-qned85t-55` | 55QNED85TUA | https://www.lg.com/us/tvs/lg-55qned85tua-qned-4k-tv |
| `lg-qned85-2022-55` | 55QNED85UQA | https://www.lg.com/us/tvs/lg-55qned85uqa-qned-4k-tv |
| `lg-nano75-2021-65` | 65NANO75UPA | https://www.lg.com/us/tvs/lg-65nano75upa-4k-uhd-tv |
| `lg-qned80t-65` | 65QNED80TUC | https://www.lg.com/us/tvs/lg-65qned80tuc-qned-4k-tv |
| `lg-qned80-2022-65` | 65QNED80UQA | https://www.lg.com/us/tvs/lg-65qned80uqa-qned-4k-tv |
| `lg-qned80-2023-65` | 65QNED80URA | https://www.lg.com/us/tvs/lg-65qned80ura-qned-4k-tv |
| `lg-qned85t-65` | 65QNED85TUA | https://www.lg.com/us/tvs/lg-65qned85tua-qned-4k-tv |
| `lg-qned85-2022-65` | 65QNED85UQA | https://www.lg.com/us/tvs/lg-65qned85uqa-qned-4k-tv |
| `lg-qned90t-65` | 65QNED90TUA | https://www.lg.com/us/tvs/lg-65qned90tua-qned-4k-tv |
| `lg-ur9000-65` | 65UR9000PUA | https://www.lg.com/us/tvs/lg-65ur9000pua-4k-uhd-tv |
| `lg-ut8000-65` | 65UT8000AUA | https://www.lg.com/us/tvs/lg-65ut8000aua-4k-uhd-tv |
| `lg-qned80t-75` | 75QNED80TUC | https://www.lg.com/us/tvs/lg-75qned80tuc-qned-4k-tv |
| `lg-qned80-2022-75` | 75QNED80UQA | https://www.lg.com/us/tvs/lg-75qned80uqa-qned-4k-tv |
| `lg-qned80-2023-75` | 75QNED80URA | https://www.lg.com/us/tvs/lg-75qned80ura-qned-4k-tv |
| `lg-qned85t-75` | 75QNED85TUA | https://www.lg.com/us/tvs/lg-75qned85tua-qned-4k-tv |
| `lg-qned85-2022-75` | 75QNED85UQA | https://www.lg.com/us/tvs/lg-75qned85uqa-qned-4k-tv |
| `lg-qned90t-75` | 75QNED90TUA | https://www.lg.com/us/tvs/lg-75qned90tua-qned-4k-tv |
| `lg-qned80t-86` | 86QNED80TUC | https://www.lg.com/us/tvs/lg-86qned80tuc-qned-4k-tv |
| `lg-qned80-2023-86` | 86QNED80URA | https://www.lg.com/us/tvs/lg-86qned80ura-qned-4k-tv |
| `lg-qned85t-86` | 86QNED85TUA | https://www.lg.com/us/tvs/lg-86qned85tua-qned-4k-tv |
| `lg-qned85-2022-86` | 86QNED85UQA | https://www.lg.com/us/tvs/lg-86qned85uqa-qned-4k-tv |
| `lg-qned90t-86` | 86QNED90TUA | https://www.lg.com/us/tvs/lg-86qned90tua-qned-4k-tv |
| `lg-c2-oled-42` | OLED42C2PUA | https://www.lg.com/us/tvs/lg-oled42c2pua-oled-4k-tv |
| `lg-c3-oled-42` | OLED42C3PUA | https://www.lg.com/us/tvs/lg-oled42c3pua-oled-4k-tv |
| `lg-c4-oled-42` | OLED42C4PUA | https://www.lg.com/us/tvs/lg-oled42c4pua-oled-4k-tv |
| `lg-b4-oled-48` | OLED48B4PUA | https://www.lg.com/us/tvs/lg-oled48b4pua-oled-4k-tv |
| `lg-c1-oled-48` | OLED48C1PUB | https://www.lg.com/us/tvs/lg-oled48c1pub-oled-4k-tv |
| `lg-c2-oled-48` | OLED48C2PUA | https://www.lg.com/us/tvs/lg-oled48c2pua-oled-4k-tv |
| `lg-c3-oled-48` | OLED48C3PUA | https://www.lg.com/us/tvs/lg-oled48c3pua-oled-4k-tv |
| `lg-c4-oled-48` | OLED48C4PUA | https://www.lg.com/us/tvs/lg-oled48c4pua-oled-4k-tv |
| `lg-cx-oled-48` | OLED48CXPUB | https://www.lg.com/us/tvs/lg-oled48cxpub-oled-4k-tv |
| `lg-a2-oled-55` | OLED55A2PUA | https://www.lg.com/us/tvs/lg-oled55a2pua-oled-4k-tv |
| `lg-b2-oled-55` | OLED55B2PUA | https://www.lg.com/us/tvs/lg-oled55b2pua-oled-4k-tv |
| `lg-b3-oled-55` | OLED55B3PUA | https://www.lg.com/us/tvs/lg-oled55b3pua-oled-4k-tv |
| `lg-b4-oled-55` | OLED55B4PUA | https://www.lg.com/us/tvs/lg-oled55b4pua-oled-4k-tv |
| `lg-c3-oled-55` | OLED55C3PUA | https://www.lg.com/us/tvs/lg-oled55c3pua-oled-4k-tv |
| `lg-c4-oled-55` | OLED55C4PUA | https://www.lg.com/us/tvs/lg-oled55c4pua-oled-4k-tv |
| `lg-cx-oled-55` | OLED55CXPUA | https://www.lg.com/us/tvs/lg-oled55cxpua-oled-4k-tv |
| `lg-g2-oled-55` | OLED55G2PUA | https://www.lg.com/us/tvs/lg-oled55g2pua-oled-4k-tv |
| `lg-g3-oled-55` | OLED55G3PUA | https://www.lg.com/us/tvs/lg-oled55g3pua-oled-4k-tv |
| `lg-g4-oled-55` | OLED55G4SUB | https://www.lg.com/us/tvs/lg-oled55g4sub-oled-4k-tv |
| `lg-b3-oled-65` | OLED65B3PUA | https://www.lg.com/us/tvs/lg-oled65b3pua-oled-4k-tv |
| `lg-b4-oled-65` | OLED65B4PUA | https://www.lg.com/us/tvs/lg-oled65b4pua-oled-4k-tv |
| `lg-c1-oled-65` | OLED65C1PUB | https://www.lg.com/us/tvs/lg-oled65c1pub-oled-4k-tv |
| `lg-c2-oled-65` | OLED65C2PUA | https://www.lg.com/us/tvs/lg-oled65c2pua-oled-4k-tv |
| `lg-c3-oled-65` | OLED65C3PUA | https://www.lg.com/us/tvs/lg-oled65c3pua-oled-4k-tv |
| `lg-c4-oled-65` | OLED65C4PUA | https://www.lg.com/us/tvs/lg-oled65c4pua-oled-4k-tv |
| `lg-g2-oled-65` | OLED65G2PUA | https://www.lg.com/us/tvs/lg-oled65g2pua-oled-4k-tv |
| `lg-g3-oled-65` | OLED65G3PUA | https://www.lg.com/us/tvs/lg-oled65g3pua-oled-4k-tv |
| `lg-g4-oled-65` | OLED65G4SUB | https://www.lg.com/us/tvs/lg-oled65g4sub-oled-4k-tv |
| `lg-b2-oled-77` | OLED77B2PUA | https://www.lg.com/us/tvs/lg-oled77b2pua-oled-4k-tv |
| `lg-b3-oled-77` | OLED77B3PUA | https://www.lg.com/us/tvs/lg-oled77b3pua-oled-4k-tv |
| `lg-b4-oled-77` | OLED77B4PUA | https://www.lg.com/us/tvs/lg-oled77b4pua-oled-4k-tv |
| `lg-c2-oled-77` | OLED77C2PUA | https://www.lg.com/us/tvs/lg-oled77c2pua-oled-4k-tv |
| `lg-c3-oled-77` | OLED77C3PUA | https://www.lg.com/us/tvs/lg-oled77c3pua-oled-4k-tv |
| `lg-c4-oled-77` | OLED77C4PUA | https://www.lg.com/us/tvs/lg-oled77c4pua-oled-4k-tv |
| `lg-cx-oled-77` | OLED77CXPUA | https://www.lg.com/us/tvs/lg-oled77cxpua-oled-4k-tv |
| `lg-g2-oled-77` | OLED77G2PUA | https://www.lg.com/us/tvs/lg-oled77g2pua-oled-4k-tv |
| `lg-g3-oled-77` | OLED77G3PUA | https://www.lg.com/us/tvs/lg-oled77g3pua-oled-4k-tv |
| `lg-g4-oled-77` | OLED77G4WUA | https://www.lg.com/us/tvs/lg-oled77g4wua-oled-4k-tv |
| `lg-m3-oled-77` | OLED77M3PUA | https://www.lg.com/us/tvs/lg-oled77m3pua-oled-4k-tv |
| `lg-b4-oled-83` | OLED83B4AUA | https://www.lg.com/us/tvs/lg-oled83b4aua-oled-4k-tv |
| `lg-c1-oled-83` | OLED83C1PUA | https://www.lg.com/us/tvs/lg-oled83c1pua-oled-4k-tv |
| `lg-c2-oled-83` | OLED83C2PUA | https://www.lg.com/us/tvs/lg-oled83c2pua-oled-4k-tv |
| `lg-c3-oled-83` | OLED83C3PUA | https://www.lg.com/us/tvs/lg-oled83c3pua-oled-4k-tv |
| `lg-c4-oled-83` | OLED83C4PUA | https://www.lg.com/us/tvs/lg-oled83c4pua-oled-4k-tv |
| `lg-g2-oled-83` | OLED83G2PUA | https://www.lg.com/us/tvs/lg-oled83g2pua-oled-4k-tv |
| `lg-g3-oled-83` | OLED83G3PUA | https://www.lg.com/us/tvs/lg-oled83g3pua-oled-4k-tv |
| `lg-g4-oled-83` | OLED83G4WUA | https://www.lg.com/us/tvs/lg-oled83g4wua-oled-4k-tv |
| `lg-m3-oled-83` | OLED83M3PUA | https://www.lg.com/us/tvs/lg-oled83m3pua-oled-4k-tv |
| `samsung-q80d-qled-55` | QN55Q80DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/q80d-55-inch-qled-4k-tizen-os-smart-tv-qn55q80dafxzc/ |
| `samsung-qn90b-neo-qled-55` | QN55QN90BAFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn90b-55-inch-neo-qled-4k-smart-tv-qn55qn90bafxzc/ |
| `samsung-qn90d-neo-qled-55` | QN55QN90DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn90d-55-inch-neo-qled-4k-tizen-os-smart-tv-qn55qn90dafxzc/ |
| `samsung-s85d-oled-55` | QN55S85DAEXZA | https://www.samsung.com/ca/tvs/oled-tv/s85d-55-inch-oled-4k-tizen-os-smart-tv-qn55s85daexzc/ |
| `samsung-s90d-oled-55` | QN55S90DAFXZA | https://www.samsung.com/ca/tvs/oled-tv/s90d-55-inch-oled-4k-tizen-os-smart-tv-qn55s90dafxzc/ |
| `samsung-s95b-oled-55` | QN55S95BAFXZA | https://www.samsung.com/ca/tvs/oled-tv/s95b-55-inch-oled-4k-smart-tv-qn55s95bafxzc/ |
| `samsung-s95d-oled-55` | QN55S95DAFXZA | https://www.samsung.com/ca/tvs/oled-tv/s95d-55-inch-oled-4k-tizen-os-smart-tv-qn55s95dafxzc/ |
| `samsung-q70d-qled-65` | QN65Q70DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/q70d-65-inch-qled-4k-tizen-os-smart-tv-qn65q70dafxzc/ |
| `samsung-q80b-qled-65` | QN65Q80BAFXZA | https://www.samsung.com/ca/tvs/qled-tv/q80b-65-inch-qled-4k-smart-tv-qn65q80bafxzc/ |
| `samsung-q80d-qled-65` | QN65Q80DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/q80d-65-inch-qled-4k-tizen-os-smart-tv-qn65q80dafxzc/ |
| `samsung-qn85b-neo-qled-65` | QN65QN85BAFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn85b-65-inch-neo-qled-4k-smart-tv-qn65qn85bafxzc/ |
| `samsung-qn85d-neo-qled-65` | QN65QN85DBFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn85d-65-inch-neo-qled-4k-tizen-os-smart-tv-qn65qn85dbfxzc/ |
| `samsung-qn90b-neo-qled-65` | QN65QN90BAFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn90b-65-inch-neo-qled-4k-smart-tv-qn65qn90bafxzc/ |
| `samsung-qn90d-neo-qled-65` | QN65QN90DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn90d-65-inch-neo-qled-4k-tizen-os-smart-tv-qn65qn90dafxzc/ |
| `samsung-s90d-oled-65` | QN65S90DAFXZA | https://www.samsung.com/ca/tvs/oled-tv/s90d-65-inch-oled-4k-tizen-os-smart-tv-qn65s90dafxzc/ |
| `samsung-s95b-oled-65` | QN65S95BAFXZA | https://www.samsung.com/ca/tvs/oled-tv/s95b-65-inch-oled-4k-smart-tv-qn65s95bafxzc/ |
| `samsung-s95d-oled-65` | QN65S95DAFXZA | https://www.samsung.com/ca/tvs/oled-tv/s95d-65-inch-oled-4k-tizen-os-smart-tv-qn65s95dafxzc/ |
| `samsung-q70d-qled-75` | QN75Q70DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/q70d-75-inch-qled-4k-tizen-os-smart-tv-qn75q70dafxzc/ |
| `samsung-q80d-qled-75` | QN75Q80DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/q80d-75-inch-qled-4k-tizen-os-smart-tv-qn75q80dafxzc/ |
| `samsung-qn90b-neo-qled-75` | QN75QN90BAFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn90b-75-inch-neo-qled-4k-smart-tv-qn75qn90bafxzc/ |
| `samsung-qn90d-neo-qled-75` | QN75QN90DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn90d-75-inch-neo-qled-4k-tizen-os-smart-tv-qn75qn90dafxzc/ |
| `samsung-s85d-oled-77` | QN77S85DAEXZA | https://www.samsung.com/ca/tvs/oled-tv/s85d-77-inch-oled-4k-tizen-os-smart-tv-qn77s85daexzc/ |
| `samsung-s90d-oled-77` | QN77S90DAFXZA | https://www.samsung.com/ca/tvs/oled-tv/s90d-77-inch-oled-4k-tizen-os-smart-tv-qn77s90dafxzc/ |
| `samsung-s95d-oled-77` | QN77S95DAFXZA | https://www.samsung.com/ca/tvs/oled-tv/s95d-77-inch-oled-4k-tizen-os-smart-tv-qn77s95dafxzc/ |
| `samsung-s90d-oled-83` | QN83S90DAEXZA | https://www.samsung.com/ca/tvs/oled-tv/s90d-83-inch-oled-4k-tizen-os-smart-tv-qn83s90daexzc/ |
| `samsung-q80d-qled-85` | QN85Q80DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/q80d-85-inch-qled-4k-tizen-os-smart-tv-qn85q80dafxzc/ |
| `samsung-qn90b-neo-qled-85` | QN85QN90BAFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn90b-85-inch-neo-qled-4k-smart-tv-qn85qn90bafxzc/ |
| `samsung-qn90d-neo-qled-85` | QN85QN90DAFXZA | https://www.samsung.com/ca/tvs/qled-tv/qn90d-85-inch-neo-qled-4k-tizen-os-smart-tv-qn85qn90dafxzc/ |
