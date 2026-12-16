# Soundbar catalog sources: older and discontinued models

Sources for the 22 rows appended to `data/catalog/soundbar.json` on dec 16th, 2026 (rows 31-52): Samsung's Q-series flagships from 2019 to 2024, the first-generation Sonos Arc, Sony's HT-A, HT-ST and HT-X bars, Bose, Vizio, LG, Sennheiser, JBL, Yamaha, Klipsch and Nakamichi models that newer rows have replaced. Everything was read on dec 16th, 2026.

## How each field was sourced

- **Specs:** manufacturer spec sheets and pages first (Samsung spec PDFs, Sony regional spec pages, Bose and JBL support pages, Vizio manuals and pages, LG's product page). Where the manufacturer page is gone, specs come from reviews and listings that quote the manufacturer specs (Sound & Vision, Reviewed, TechRadar, What Hi-Fi and similar).
- **channels:** the layout the manufacturer advertises. Sonos and Bose do not publish one, so the Arc (Gen 1) uses RTINGS's `5.0.2` and the Bose Smart Soundbar 900 uses Dolby's listing, `5.1.2`. The Bose Soundbar 700 uses RTINGS's `3.0`.
- **subIncluded:** `true` only for a separate subwoofer in the box. Bars with built-in subwoofer drivers (Sony HT-A7000, HT-A5000, HT-X8500, Sennheiser Ambeo) are `false`, and the built-in drivers are noted in the highlights.
- **Unknowns left `null`:** HDMI input counts, eARC, room correction and widths where no reliable source gave them (for example Vizio widths, Nakamichi HDMI, the Q90R's HDMI ports). Yamaha YAS-209 `dtsx` is `null`: it uses DTS Virtual:X processing, and no source said whether it decodes DTS:X.
- **Widths:** converted from mm where the spec sheet gives mm, rounded to 0.1 in. The JBL Bar 9.1 width (48.4 in) is with the rear speakers docked.
- **Images:** set only where a manufacturer or retailer product photo was found and checked to load (LG SN11RG from lg.com, Yamaha YAS-209 and Klipsch Cinema 600 from the `og:image` on their manufacturer pages, Bose Smart Soundbar 900 from Abt's product photos). Samsung, Sony and Sonos have removed these models' pages or block automated reads, so the other rows have no image.
- **MSRP:** only launch prices with a source: Samsung HW-Q990D $1,799 (TechRadar review), Sony HT-ST5000 $1,500 (Sound & Vision specs), Bose Smart Soundbar 900 $899.95 (Bose pressroom), Bose Soundbar 700 $800 (reviews), LG SN11RG $1,699.99 (LG product page). Others are `null`.
- **Prices:** `[]` on every row. None had a verified current new offer.

## Per-row sources

| Slug | Sources |
|---|---|
| `samsung-hw-q950t` | [Samsung spec sheet](https://image-us.samsung.com/SamsungUS/samsung/us/tvs/HW-Q950T_Soundbar_Spec_Sheet_Final_Files.pdf) |
| `samsung-hw-q90r` | [TechRadar review](https://www.techradar.com/reviews/samsung-hw-q90r-soundbar), [Pocket-lint review](https://www.pocket-lint.com/speakers/review/samsung/149420-samsung-hw-q90r-soundbar-review-surround), [Samsung SG support page](https://www.samsung.com/sg/support/model/HW-Q90R/XS/) |
| `samsung-hw-q990b` | [Samsung spec sheet](https://image-us.samsung.com/SamsungUS/samsungbusiness/tv-ci-resources/HW-Q990B_Spec_Sheet.pdf) |
| `samsung-hw-q990c` | [Samsung AU spec sheet](https://images.samsung.com/is/content/samsung/assets/au/tvs/product-specs/SamsungQ990CSoundbar2023Specifications-1.pdf) |
| `samsung-hw-q990d` | [Samsung spec sheet (P.C. Richard)](https://static.pcrichard.com/docs/HW-Q990D_Specifications-Sheet_01.pdf), [TechRadar review (launch price)](https://www.techradar.com/audio/soundbars/samsung-hw-q990d-review), [Yahoo syndication](https://sg.news.yahoo.com/samsung-q990d-review-best-dolby-170000785.html) |
| `samsung-hw-q900t` | [Samsung spec sheet](https://image-us.samsung.com/SamsungUS/samsung/us/tvs/HW-Q900T_Soundbar_Spec_Sheet_Final_Files.pdf) |
| `samsung-hw-q800t` | [Samsung spec sheet](https://image-us.samsung.com/SamsungUS/samsung/us/tvs/HW-Q800T_Soundbar_Spec_Sheet_Final_Files.pdf) |
| `sonos-arc-gen-1` | [product page](https://www.sonos.com/en-us/arc-1), [RTINGS Arc review (channel layout)](https://www.rtings.com/soundbar/reviews/sonos/arc) |
| `sony-ht-a7000` | [Sony Thailand store spec page](https://store.sony.co.th/products/ht-a7000/?locale=en) |
| `sony-ht-a5000` | [Sony Malaysia spec page](https://sony.com.my/electronics/sound-bars/ht-a5000/specifications), [Reviewed](https://reviewed.com/home-theater/content/sony-ht-a5000-soundbar-review-v-sweet-spot) |
| `sony-ht-st5000` | [Sound & Vision specs](https://www.soundandvision.com/content/sony-ht-st5000-soundbar-system-specs), [B&H listing](https://www.bhphotovideo.com/c/product/1317679-REG/sony_ht_st5000_7_1_2_dolby_atmos_soundbar.html) |
| `sony-ht-x8500` | [Sony Thailand spec page](https://sony.co.th/en/electronics/sound-bars/ht-x8500/specifications), [Sony Malaysia store](https://store.sony.com.my/products/ht-x8500/?locale=en) |
| `bose-smart-soundbar-900` | [product page](https://www.bose.com/pressroom/bose-introduces-the-smart-soundbar-900), [Bose spec support article](https://support.bose.com/s/article/smart-soundbar-900-specifications), [Reviewed](https://reviewed.com/home-theater/content/bose-smart-soundbar-900-review), [Dolby listing (5.1.2)](https://dolby.com/dolby/soundbars-and-speakers/bose/Bose-Smart-900-Black-512-channels-863350-1100IC117549247-) |
| `bose-soundbar-700` | [Digital Trends review](https://www.digitaltrends.com/sound-bar-reviews/bose-soundbar-700-review/), [Gadget Review](https://www.gadgetreview.com/bose-smart-soundbar-700-review) |
| `vizio-elevate-p514a-h6` | [Vizio user manual](https://cdn.vizio.com:443/user-manual/PDF/2020/SB/UM/V51-H6_UM-ENG.pdf), [Dolby listing](https://www.dolby.com/dolby/soundbars-and-speakers/vizio/vizio-p514a-h6-soundbar-speaker-black-514-channels-p514a-h6ic87402829-), [Gadget Review](https://www.gadgetreview.com/vizio-elevate-review) |
| `vizio-m51a-h6` | [Vizio product page](https://vizio.com/en/sound-bar/m-series/M51a-H6), [Vizio user manual](https://cdn.vizio.com/misc/KBImages/models/m51ah6/2021_M51a-H6_UM-ENG.pdf) |
| `lg-sn11rg` | [product page](https://www.lg.com/us/home-audio/lg-sn11rg-sound-bar) |
| `sennheiser-ambeo-soundbar` | [Sound & Vision specs](https://www.soundandvision.com/content/sennheiser-ambeo-soundbar-review-specs), [B&H listing](https://www.bhphotovideo.com/c/product/1579528-REG/sennheiser_508683_ambeo_soundbar.html) |
| `jbl-bar-9-1` | [JBL global page](https://global.jbl.com/soundbars/JBL+BAR+9.1+TWS-.html), [JBL US support](https://support.jbl.com/us/en/speakers/JBL+BAR+9.1+TWS-.html) |
| `yamaha-yas-209` | [product page](https://ca.yamaha.com/en/products/audio_visual/sound_bar/yas-209/index.html), [What Hi-Fi review](https://www.whathifi.com/reviews/yamaha-yas-209), [Tom's Guide review](https://www.tomsguide.com/reviews/yamaha-yas-209) |
| `klipsch-cinema-600` | [product page](https://www.klipsch.com/products/cinema-600-sound-bar), [Trusted Reviews](https://www.trustedreviews.com/reviews/klipsch-cinema-600), [Klipsch spec sheet (ManualMachine)](https://manualmachine.com/klipsch/cinema600/16684282-specification-sheet) |
| `nakamichi-shockwafe-ultra-9-2-4` | [Nakamichi Ultra 9.2 page](https://www.nakamichi-usa.com/shockwafe-ultra-92), [Best Buy listing](https://www.bestbuy.com/site/nakamichi-shockwafe-9-2-4-channel-1000w-soundbar-system-with-dual-10-wireless-subwoofers-and-dolby-atmos-black/6348384.p), [Dolby listing](https://dolby.com/dolby/soundbars-and-speakers/nakamichi/nakamichi-shockwafe-ultra-92-sse-black-924-channels-1000-w-8886466382667ic117584631-) |

## Considered and left out

- Sonos Playbar, Playbase and Beam (Gen 1): Sonos does not publish a channel layout and no reliable source gave one, so `channels` (required) could not be filled.
