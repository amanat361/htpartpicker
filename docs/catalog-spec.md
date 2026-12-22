# Catalog spec (contract between catalog research and the app)

Each category lives in `data/catalog/<category>.json`: a JSON array of product objects.
Units are fixed: inches, pounds, watts, Hz, dB, ohms, nits, US dollars (numbers, no strings).
Unknown values are `null`, never guessed. Prices are a snapshot dated by `priceCheckedAt`.

## Common fields (every product)

| field | type | notes |
| --- | --- | --- |
| `slug` | string | url-safe, unique across the whole catalog, e.g. `lg-c5-oled-65` |
| `category` | string | one of the category keys below |
| `brand` | string | "LG", "Denon", "SVS" |
| `model` | string | manufacturer model number, e.g. "OLED65C5PUA" |
| `name` | string | how people say it: "LG C5 OLED 65\"" |
| `family` | string or null | groups sizes/finishes of one model line, e.g. `lg-c5-oled` |
| `releaseYear` | number | |
| `msrp` | number or null | USD |
| `prices` | array | `[{ "retailer": "Amazon" | "Best Buy" | "Crutchfield" | "B&H" | "Walmart" | "Costco" | "Manufacturer" | other, "price": number, "url": string }]`, current street prices you actually saw |
| `priceCheckedAt` | string | ISO date the prices were seen, e.g. "2026-12-14" |
| `productUrl` | string or null | manufacturer product page |
| `imageUrl` | string or null | direct URL of a clean product photo (manufacturer or retailer CDN), `.jpg/.png/.webp` |
| `finishes` | array, optional | `[{ name, hex?, imageUrl? }]`, most common first; the first is the default. Comes from `data/photos/*.json` (docs/photos-brief.md), not from the rows here |
| `summary` | string | 1-2 sentences in our own words: who it is for and why. No marketing fluff. |
| `highlights` | string[] | 2-4 short facts ("Dirac Live room correction", "4 HDMI 2.1 inputs") |
| `tier` | `"budget" | "mid" | "premium" | "flagship"` | relative to its category |
| `specs` | object | category-specific, below |

## Categories and `specs`

### `tv`
One product per screen size (PCPartPicker style); sizes of one model share `family`. Include the 2-3 most popular sizes per model.
`sizeIn` number, `panel` ("OLED"|"QD-OLED"|"Mini-LED"|"LED"|"QLED"|"Micro RGB"), `resolution` ("4K"|"8K"|"1080p"), `refreshHz` number, `hdmiPorts` number, `hdmi21Ports` number, `earc` bool, `hdr` string[] (subset of "Dolby Vision","HDR10","HDR10+","HLG"), `vrr` bool, `peakBrightnessNits` number|null (approx 10% window from reputable reviews), `os` string|null, `widthIn` number|null, `heightIn` number|null (without stand), `weightLbs` number|null

### `projector`
`tech` ("DLP"|"LCD"|"LCoS"|"3LCD"), `lightSource` ("Laser"|"LED"|"Lamp"|"Hybrid"), `nativeResolution` ("4K"|"1080p"|"1440p"), `pixelShift4K` bool, `lumens` number (ANSI/ISO, manufacturer), `throwRatioMin` number, `throwRatioMax` number (same as min for fixed lenses), `ust` bool, `lensShift` bool, `maxImageIn` number|null, `hdmiPorts` number, `hdmi21` bool, `earc` bool, `hdr` string[], `inputLagMs` number|null, `refreshHz` number, `noiseDb` number|null, `smart` bool, `weightLbs` number|null

### `screen`
`diagonalIn` number, `aspect` ("16:9"|"2.35:1"|"4:3"), `gain` number, `material` ("Matte White"|"Grey"|"ALR"|"CLR/UST ALR"|"Acoustically Transparent"), `type` ("Fixed Frame"|"Motorized"|"Manual Pull-down"|"Floor Rising"|"Portable"), `acousticallyTransparent` bool, `ustCompatible` bool, `widthIn` number|null, `heightIn` number|null

### `receiver` (AV receivers and AV processors)
`kind` ("AVR"|"Processor"), `amplifiedChannels` number (0 for processors), `processingChannels` number (e.g. 11 for 7.2.4-capable processing), `wattsPerChannel` number|null (8 ohm, 2 channels driven, 20Hz-20kHz where available), `minImpedanceOhms` number (lowest rated speaker impedance), `hdmiInputs` number, `hdmiOutputs` number, `hdmi21Inputs` number, `earc` bool, `eightK` bool, `atmos` bool, `dtsx` bool, `auro3d` bool, `imaxEnhanced` bool, `roomCorrection` string|null ("Audyssey MultEQ XT32","Dirac Live","YPAO","AccuEQ","ARC Genesis", ...), `subOutputs` number, `preOuts` bool (full pre-outs for external amps), `zone2` bool, `streaming` string[] ("AirPlay 2","Chromecast","HEOS","MusicCast","Spotify Connect","Roon Ready"), `widthIn`, `heightIn`, `depthIn` number|null, `weightLbs` number|null

### `amplifier` (multichannel power amps)
`channels` number, `wattsPerChannel8` number, `wattsPerChannel4` number|null, `class` string ("AB"|"D"|"G"|"H"), `inputs` ("RCA"|"XLR"|"RCA+XLR"), `widthIn`, `heightIn`, `depthIn`, `weightLbs` number|null

### `speaker`
One product per sellable unit; `soldAs` says whether the price is for one speaker or a pair.
`role` ("tower"|"bookshelf"|"center"|"surround"|"height"|"in-ceiling"|"in-wall"|"atmos-module"|"satellite-pack"), `soldAs` ("single"|"pair"), `impedanceOhms` number (nominal), `sensitivityDb` number|null (2.83V/1m), `freqLowHz` number|null, `freqHighHz` number|null, `powerMinW` number|null, `powerMaxW` number|null (recommended amp range), `drivers` string ("2x 6.5\" woofer, 1\" tweeter"), `widthIn`, `heightIn`, `depthIn` number|null, `weightLbs` number|null (per speaker), `finishes` string[], `dolbyEnabled` bool (upfiring module)

### `subwoofer`
`driverIn` number, `driverCount` number, `ampWattsRms` number, `ampWattsPeak` number|null, `enclosure` ("Sealed"|"Ported"|"Passive Radiator"), `freqLowHz` number (-3dB or manufacturer low spec), `wireless` bool (wireless kit included or built in), `appControl` bool, `widthIn`, `heightIn`, `depthIn` number|null, `weightLbs` number|null

### `soundbar`
`channels` string ("5.1.2"), `atmos` bool, `dtsx` bool, `earc` bool, `hdmiInputs` number, `subIncluded` bool, `rearsIncluded` bool, `expandable` bool (optional sub/rears sold separately), `roomCorrection` bool, `widthIn` number|null

### `source` (streamers, 4K Blu-ray players, game consoles)
`kind` ("Streamer"|"Disc Player"|"Console"), `maxResolution` ("4K"|"8K"|"1080p"), `maxRefreshHz` number (120 for 4K120 consoles), `needsHdmi21` bool (true if it can output 4K120/VRR), `hdr` string[], `atmos` bool, `dtsx` bool, `ethernet` bool, `os` string|null, `uhdBluray` bool, `multiRegion` bool

## Coverage targets (as of december 2026)

Real current or recent models (2024-2026), what people actually buy, across every tier.
- tv ~60 rows (20+ models x sizes), projector ~35, screen ~25
- receiver ~35 (Denon, Marantz, Yamaha, Onkyo, Pioneer, Integra, Sony, Anthem, Arcam, Emotiva, Monoprice processors), amplifier ~15
- speaker ~120 (Klipsch, Polk, SVS, ELAC, KEF, Bowers & Wilkins, Focal, Q Acoustics, JBL, Sony, Wharfedale, Monolith, Andrew Jones, Paradigm, Definitive), covering every role
- subwoofer ~35 (SVS, Rythmik, HSU, Klipsch, Polk, REL, Monolith, JL Audio, Kanto, Bowers)
- soundbar ~25, source ~25
