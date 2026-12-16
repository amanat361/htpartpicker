# Community advice: r/hometheater and r/HTBuyingGuides

What the two subreddits recommend, which parts the compat engine checks, and what it leaves out.
Researched december 16th, 2026.

## How we read the sources

Reddit blocks automated fetches from our servers and from web search, so every Reddit page below was
read from an Internet Archive snapshot. Each entry gives the live link and the snapshot we read.

- **r/hometheater wiki.** The only wiki page is `index`
  ([live](https://www.reddit.com/r/hometheater/wiki/index/),
  [snapshot, march 26th, 2025](http://web.archive.org/web/20250326185249/https://www.reddit.com/r/hometheater/wiki/index/)).
  [`wiki/pages`](http://web.archive.org/web/20241208151426/https://www.reddit.com/r/hometheater/wiki/pages/)
  lists no other pages. The index is mostly source policy: an allowlist of YouTube channels (HDTVTest, Rtings,
  Erin's Audio Corner, ElectricianU) and a blocklist of channels and sites (What Hi-Fi, Digital Trends,
  TechRadar, Tom's Guide and others). Its posting guidelines send readers to the r/HTBuyingGuides FAQ.
  The sub's rules also treat soundbars as off topic, except in posts comparing them with separate speakers.
- **r/HTBuyingGuides wiki.** It has no wiki: `wiki/index` returns "index does not exist"
  ([snapshot, 2020](http://web.archive.org/web/20200705030229/https://www.reddit.com/r/HTBuyingGuides/wiki/index)).
  Its FAQ is a set of pinned posts instead:
  - [Home Theater 101: The New Frequently Asked Questions](https://www.reddit.com/r/HTBuyingGuides/comments/u7khtz/home_theater_101_the_new_frequently_asked/),
    updated july 2025 ([snapshot, july 20th, 2026](http://web.archive.org/web/20260720085315/https://old.reddit.com/r/HTBuyingGuides/comments/u7khtz/home_theater_101_the_new_frequently_asked/))
  - [HT101: HDMI CEC, ARC and eARC](https://www.reddit.com/r/HTBuyingGuides/comments/wjqbp0/home_theater_101_hdmi_cec_arc_earc_what_it_does/)
    ([snapshot](http://web.archive.org/web/20220811171027/https://old.reddit.com/r/HTBuyingGuides/comments/wjqbp0/home_theater_101_hdmi_cec_arc_earc_what_it_does/))
  - [HT101: Wiring your AVR](https://www.reddit.com/r/HTBuyingGuides/comments/11qu0qh/home_theater_101_wiring_your_avr/)
    ([snapshot](http://web.archive.org/web/20230314023854/https://old.reddit.com/r/HTBuyingGuides/comments/11qu0qh/home_theater_101_wiring_your_avr/))
  - [HT101: Speaker wire](https://www.reddit.com/r/HTBuyingGuides/comments/11qsnp6/home_theater_101_speaker_wire/)
    ([snapshot](http://web.archive.org/web/20230314013601/https://old.reddit.com/r/HTBuyingGuides/comments/11qsnp6/home_theater_101_speaker_wire/))
  - [HT101: The subwoofer crawl](https://www.reddit.com/r/HTBuyingGuides/comments/11qu1dc/home_theater_101_the_subwoofer_crawl/)
    ([snapshot](http://web.archive.org/web/20230314023031/https://old.reddit.com/r/HTBuyingGuides/comments/11qu1dc/home_theater_101_the_subwoofer_crawl/))
  - [HT201: Wattage / is my AVR powerful enough?](https://www.reddit.com/r/HTBuyingGuides/comments/11gp7o1/home_theater_201_wattageis_my_avr_powerful_enough/)
    ([snapshot](http://web.archive.org/web/20230304225657/https://old.reddit.com/r/HTBuyingGuides/comments/11gp7o1/home_theater_201_wattageis_my_avr_powerful_enough/))
  - [HT201: Impedance](https://www.reddit.com/r/HTBuyingGuides/comments/11quwi8/home_theater_201_impedance/)
    ([snapshot](http://web.archive.org/web/20230314032746/https://old.reddit.com/r/HTBuyingGuides/comments/11quwi8/home_theater_201_impedance/))
  - [HT201: Bi-wiring and bi-amping](https://www.reddit.com/r/HTBuyingGuides/comments/wjq9sy/home_theater_201_biwiring_biaping/)
    ([snapshot](http://web.archive.org/web/20220812210315/https://old.reddit.com/r/HTBuyingGuides/comments/wjq9sy/home_theater_201_biwiring_biaping/))
  - [HT201: Wireless speakers in a home theater](https://www.reddit.com/r/HTBuyingGuides/comments/u7m162/home_theater_201_wireless_speakers_in_a_home/)
    ([snapshot](http://web.archive.org/web/20220420022704/https://old.reddit.com/r/HTBuyingGuides/comments/u7m162/home_theater_201_wireless_speakers_in_a_home/))
  - [HT301: Room acoustics](https://www.reddit.com/r/HTBuyingGuides/comments/u7mfoe/home_theater_301_room_acoustics/)
    ([snapshot](http://web.archive.org/web/20220420025151/https://old.reddit.com/r/HTBuyingGuides/comments/u7mfoe/home_theater_301_room_acoustics/))

Primary sources used to check the technical claims:

- Dolby, [Dolby Atmos Home Theater Installation Guidelines](https://www.dolby.com/siteassets/technologies/dolby-atmos/atmos-installation-guidelines-121318_r3.1.pdf),
  linked from the FAQ, and Dolby's [Atmos speaker setup guide](https://www.dolby.com/about/support/guide/dolby-atmos-speaker-setup).
- HDMI Licensing, [Enhanced Audio Return Channel (eARC)](https://www.hdmi.org/spec21sub/enhancedaudioreturnchannel).
- Denon, [AVR-X3800H manual: subwoofer mode](https://manuals.denon.com/AVRX3800H/NA/EN/GMISSYtggmpgvn.php).
- Nvidia, [Enable Dolby Vision/HDR10 on SHIELD](https://www.nvidia.com/en-gb/shield/support/shield-tv-pro/enable-dolby-vision-hdr10-on-shield/).
- Dolby, [Dolby Vision developer resources](https://ott.dolby.com/browser_test_kit/help_files/topics/r_resources.html) ([snapshot](http://web.archive.org/web/20260502020158/https://ott.dolby.com/browser_test_kit/help_files/topics/r_resources.html); the live page refuses scripted requests),
  which points to the profiles and levels specification on Dolby's professional support site.

## Recurring advice, checked against the engine

Each row says whether the advice describes an **incompatibility** (the parts won't work as chosen, or
work with a real limit the specs prove) or a **preference** (placement, taste, or a maker's
suggestion). Incompatibilities may be errors or warnings. Preferences are notes at most, so a
candidate's status never changes. Severities are defined in `lib/compat/types.ts`.

| Advice | Kind | Primary check | Engine |
| --- | --- | --- | --- |
| A receiver's channel count is ear-level plus height channels: 9 channels runs 9.1.0, 7.1.2 or 5.1.4 (FAQ). | Incompatibility | Matches how Dolby counts layouts. | `receiverChannels`, unchanged. |
| Many receivers advertise ".2" subs, but most split one signal internally. That's fine for the single LFE track; two subs in different spots benefit from separate EQ and delay (FAQ). | Fact plus preference | Denon's X3800H manual offers per-sub "Directional" mode, so some receivers do drive subs independently, but the spec sheet doesn't tell you which. | `subwoofers`: more subs than outputs stays a Y-splitter **note**. **Changed:** the "ok" line no longer claims each sub can be level- and distance-matched. It now says some receivers mirror their sub outputs. |
| Ignore speaker wattage ratings. Sensitivity, impedance and seating distance decide the power you need, and one watt into an 88 dB speaker is already loud (HT201 wattage). | Preference | The physics holds: SPL = sensitivity + 10·log₁₀(W) − 20·log₁₀(distance in m). That's what `peakSplDb` in `lib/build/geometry.ts` computes. | **Changed:** `speaker-power-low` dropped from warning to **note** and now reads as the maker's suggestion. Real shortfalls are still caught by `front-headroom`, which uses sensitivity, power and distance. |
| Low impedance combined with low sensitivity can be demanding (HT201 impedance). | Published equipment limits | Sensitivity does not change the rated impedance range. | Warn below the receiver minimum regardless of sensitivity. Flag loads below 4 Ω even when the receiver rating is unknown. |
| Fronts (L/C/R) go at ear level, not in the ceiling (FAQ). | Incompatibility for our slots | Dolby guidelines. | Already enforced: the Front L/R slot accepts only towers and bookshelf speakers (`lib/catalog/types.ts`). |
| Surrounds go beside or slightly behind the seats, 1 to 2 ft above ear level. Ceiling surrounds badly hurt Atmos (FAQ). | Preference (placement) | Dolby's guidelines put listener-level speakers at ear height and heights overhead, with clear separation between the two. | **New:** `ceilingSurrounds` adds a **note** when in-ceiling speakers sit in Surrounds or Rear surrounds of a layout with heights. |
| Height speakers: ceiling-mounted are best, wall-mounted next, up-firing modules a distant third (FAQ). | Preference | Dolby supports all three. | Not a check. The `atmos-heights` guide covers it. |
| eARC carries lossless TrueHD Atmos and multichannel PCM; ARC and optical can't. CEC is flaky, so a streamer plugged into the receiver beats the TV's apps over ARC (HT101 CEC/ARC). | eARC limit: incompatibility. Streamer advice: preference | HDMI.org lists eARC formats: 5.1/7.1 and 32-channel uncompressed, TrueHD, DTS-HD MA, Atmos, DTS:X. | `earc`, unchanged. It warns only when a lossless source has to go through a display without eARC, and is a note for TV apps. |
| Plug 4K120 sources into a receiver that passes 4K120, and use the TV's 4K120 inputs (HT101 wiring). | Incompatibility (4K60 cap) | HDMI 2.1 FRL. | `hdmi21`, unchanged. |
| Dolby Vision content on a display without Dolby Vision. | Preference (format fallback) | Streaming services and UHD discs (profile 7, profile 8.1) carry an HDR10 base, so the picture plays in HDR10. Profile 5 has no backward-compatible base. | `dolbyVision` stays a **note**. **Changed:** when a DV source is a streamer, the note adds that profile 5 local files (Plex and similar) can play in wrong colors on a non-DV display. See the regression section below. |
| Two subs smooth bass across seats; do a sub crawl for placement (HT101 sub crawl, HT301). | Preference | Harman's multi-sub research is linked from HT301. | `layout-sub-short` is already a note. Placement isn't checkable. |
| Bi-wiring and single-receiver bi-amping are useless (HT201). | Preference | — | Not a check. We have no bi-amp data. |
| Speaker wire: 16 gauge for most runs, 12 to 14 for runs over 50 ft or low-impedance speakers; in-wall runs need CL2/CL3; buy pure copper, not CCA (HT101 speaker wire). | Code compliance plus preference | — | Not a check. We don't sell wire. A future accessory or guide could cover it. |
| Wireless surrounds still need power and lock you into one ecosystem (HT201 wireless). | Preference | — | Not a check. The existing soundbar sub-brand warning covers the one real pairing limit. |
| Brands the FAQ won't recommend (Klipsch, Jamo, Bose). | Editorial preference | — | Deliberately not a check. A compatibility engine shouldn't push brand opinions. Our fixtures use Klipsch only as test data. |
| Room acoustics: decoupling for isolation, absorption above about 150 Hz, multiple subs and seat placement below (HT301). | Preference | — | Not a check. See the `room-acoustics-basics` guide. |

## Regression: Plex on a Shield into a TV without Dolby Vision

The Nvidia Shield TV Pro supports Dolby Vision, but it's often bought as a Plex box for local
files. On a TV without Dolby Vision (any Samsung, for example) the engine must keep raising the
`dolby-vision` issue:

- severity **note**, so `checkCandidate` returns `compatible` in both directions (adding the Shield,
  or choosing the TV);
- names both products and says the content falls back to HDR10 (or SDR on an SDR display);
- for streamers, adds the profile 5 caveat for media servers.

`lib/compat/community.test.ts` covers this, including a projector without Dolby Vision, a Dolby
Vision TV (ok), disc players (no media-server caveat), SDR displays and unknown HDR data (silent).

Evidence for the profile 5 caveat: Dolby lists profile 8.1 as the HDR10-compatible profile, and
profile 5 has no HDR10 or SDR base layer. The direct effect on the Shield with Plex comes only from
forum reports, so the note says files "can" play in wrong colors and the issue stays a note:
[Plex forum: green/purple tint](https://forums.plex.tv/t/hrd-showing-with-a-green-purple-tint/809952),
[Plex forum: Nvidia Shield and Dolby Vision](https://forums.plex.tv/t/nvidia-shield-and-dolby-vision/854865),
[Emby: Dolby Vision profile 5](https://emby.media/learn/articles/video/hdr/formats/dolby-vision/profiles-and-compatibility/Dolby-Vision-Profile-5.html).
Nvidia's own support pages describe turning Dolby Vision on but don't list supported profiles.

## Gaps

What's missing, in order of value:

1. **HDR passthrough on receivers.** The FAQ's wiring advice and our Dolby Vision guide both say every
   device in the chain must pass the format. Receivers have no `dolbyVision` or `hdr10Plus` passthrough
   field, so `dolbyVision` only compares source to display. Add receiver HDR passthrough to
   `docs/catalog-spec.md`, then extend the rule.
2. **Independent sub outputs.** The engine can't tell mirrored ".2" outputs from independently
   calibrated ones. A `subOutputsIndependent` boolean on receivers would let the ok line be specific.
3. **Mounting height.** Ear-level surrounds, the 25%-above-ear-level limit and ceiling height for
   Atmos need speaker mounting data and room height. Room height exists, but speaker placement isn't modeled.
4. **Home-theater-in-a-box speakers.** The impedance rule only catches 3.3 Ω packs if the catalog lists
   them with their impedance. None are in the catalog today.
5. **Primary text of the Dolby Vision profiles spec.** We relied on Dolby's developer pages and
   secondary references. The profiles and levels PDF on Dolby's professional support site wasn't
   fetched directly.
6. **Live Reddit pages.** All Reddit content is from archive snapshots (the newest FAQ snapshot is from
   july 20th, 2026). Recheck the live FAQ before quoting it in product copy.
