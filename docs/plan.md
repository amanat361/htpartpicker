# HT Part Picker rebuild: plan of record

Started dec 14th, 2026. Owner: Claude (Sam asked Claude to treat it as its own project).
Vision source: Sam's jan 19th, 2024 post "What if designing a Home Theater was as easy as building a PC?"

## The product

PCPartPicker for home theaters. Pick the core parts (display, receiver, speakers, subs, sources)
from a structured list, get compatibility checking, see the best price across retailers, share the build.
Make the hobby reachable for people who can't hire an installer.

## Sam's decisions (dec 14th, 2026)

- Catalog: researched real catalog (~400-600 products) with accurate specs and price snapshots, plus an admin editor. Live price scraping later.
- Accounts: anonymous first; optional sign-in (Google or an emailed code, no passwords) to save many builds, publish, vote and comment.
- Ship: same repo (`amanat361/htpartpicker`), branch `rebuild`, to htpartpicker.com (Vercel project `firewave/htpartpicker`) once QA passes.
- v1 extras: room planner, guided builder, community builds, guides.

## Stack

- Next.js 16 (App Router, React 19), TypeScript strict, Tailwind v4, Catalyst UI kit (from `~/scratch/catalyst-src/catalyst-ui-kit/typescript`), Headless UI, lucide-react.
- Convex (new project `htpartpicker`, team firewave) + `@convex-dev/auth` (Anonymous + email code; Google later).
- bun. Gate: `bunx convex codegen`, `bunx tsc --noEmit`, `bun lint` (oxlint), `bun test` (compat engine), `bun run build`.

## Information architecture

- `/` landing: the pitch, start a build, featured community builds, browse categories.
- `/build` (and `/b/[shareId]`): the build list. One row per slot (Display, Screen, Receiver, Amplifier, Front L/R, Center, Surrounds, Rear surrounds, Heights, Subwoofer(s), Soundbar, Sources), quantities, prices, total, compatibility panel with severity, speaker layout selector (2.1 to 9.4.6), wattage and power summary, share/copy/clone/export.
- `/products/[category]`: PCPartPicker-style table with faceted filters, sort, compare, and "Add to build"; filters can show "compatible with my build only".
- `/product/[slug]`: overview, specs, prices by retailer, compatible-with-your-build check, family size switcher, similar products.
- `/compare`: side-by-side specs.
- `/planner`: room planner (dimensions, seating distance, screen size by SMPTE/THX angle, projector throw, speaker placement diagram by Dolby layout, sub placement tips). Writes into the build.
- `/guided`: guided builder wizard (budget, room, display type, layout, priorities) returns a full compatible build within budget; tweak after.
- `/builds`: community builds (published builds with photos, upvotes, comments, clone).
- `/guides`, `/guides/[slug]`: guides (MDX) linked from compatibility warnings.
- `/account`: my builds. `/admin`: catalog editor (role-gated).

## Compatibility engine (pure TS, unit-tested, `lib/compat`)

Rules return `{ id, severity: "error"|"warning"|"note", title, detail, slots, guide? }`. Initial set:
- Receiver amplified channels vs the speaker layout (and "add an amplifier" path via pre-outs).
- Processing channels vs layout (Atmos heights need 11-channel processing for x.x.4 etc.).
- Speaker impedance vs receiver minimum impedance; low-sensitivity speakers vs receiver power.
- Receiver power vs speaker recommended range.
- Sub count vs receiver sub outputs.
- 4K120/VRR sources need HDMI 2.1 on display or receiver path; Dolby Vision source vs display support.
- eARC needed when sources plug into the TV; soundbar vs receiver conflict.
- Projector throw ratio vs room depth vs screen size; UST projector needs UST/CLR screen; lumens vs screen size and gain.
- Screen size vs seating distance (too big / too small), TV size likewise.
- Missing essentials (no display, no speakers, layout gaps such as heights selected but none chosen).
- Speaker brand/series mismatch across the front stage (timbre-matching note).

## Phases

1. Foundation: scaffold, design system, Catalyst, app shell, Convex schema + auth, catalog types (from `docs/catalog-spec.md`), seed pipeline.
2. Catalog: research agents fill `data/catalog/*.json` (runs in parallel with 1), validate, seed, image pipeline.
3. Core: browse tables + filters, product pages, build list + compat engine, share links, compare.
4. Extras: room planner, guided builder, community, guides, account, admin.
5. QA + ship: browser QA, edge cases, production build, Convex prod deploy, Vercel, htpartpicker.com.

Session log: `docs/session-log-2026-12-14.md`.
