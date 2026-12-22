# Design direction

HT Part Picker is a tool enthusiasts live in for hours, like PCPartPicker: dense, precise, fast. It should feel
like a premium Tailwind UI / Catalyst app: airy white and cool slate, one saturated indigo, strong type,
generous spacing. Data first, chrome second.

## Feel
- Light is the default theme: white panels on a barely cool page, slate text. Dark is the alternate: deep navy,
  surfaces stepping up in lightness. Both are designed, not inverted.
- One accent: saturated indigo (indigo 600 in light, 500 fills and 300 text in dark). Used for the primary action,
  selection, focus and links that lead somewhere. Nothing decorative.
- Neutrals are cool slate, never warm grey. Borders are hairlines (slate at ~10%), shadows short and cool.
- Numbers are the content: tabular figures everywhere (`font-variant-numeric: tabular-nums`), units small and muted
  next to the value ("120 <span>W</span>").
- Type: Geist Sans for UI, Geist Mono for model numbers and spec values where alignment matters. Strong, tight-tracked
  sentence-case headings (page h1 ~4rem, section h2 text-3xl/4xl semibold, `tracking-[-0.025em]`). No eyebrows,
  no all caps, no title case.

## Tokens (CSS variables in `app/globals.css`, exposed to Tailwind v4 via `@theme`)
`--bg`, `--panel`, `--raised`, `--overlay`, `--border`, `--border-strong`, `--fg`, `--fg-muted`, `--fg-subtle`,
`--accent`, `--accent-hover`, `--accent-fg`, `--accent-soft` (tinted bg), `--accent-ink` (accent as text),
status tones `--ok`, `--warn`, `--err`, `--info` each with a `-soft` tint, plus `--shadow-card`, `--shadow-pop`,
`--scrim`, `--glow` and `--image-tile(-icon)`.

- `bg` is the page, `panel` is cards, header, footer and inputs, `raised` is hover rows, wells and selected
  segments. In light `raised` is a slate tint (darker than white); in dark it is a lighter navy.
- Status tones are emerald, amber, red and sky, tuned to pass as text on their theme.
- Components use tokens only. No raw Tailwind palette colors (`zinc-900`, `red-500`) outside the token file.
  Catalyst components are rethemed to these tokens.
- A subtree can switch palette with `data-theme`: the homepage's navy band is `<section data-theme="dark">`,
  and the hero's product stage is `data-theme="light"` so photos shot for white stay on white in both themes.
  Such a subtree must set its own `bg-*` and `text-fg`.

## Rules (Sam's taste, enforced)
- Data tables are flat on the page: no outer border, no rounded wrapper, no header band; sentence-case headers;
  hairline rows; whole-row hover in `--raised`, never grey pills. Compact rows align on a shared grid
  (label, value, figure right-aligned).
- Cards/panels get slight depth (1px border or ring + `shadow-card`); inputs and search have a filled bg, never transparent.
- Grouped links (category grids) are one rounded block split by hairlines (`gap-px` on a `bg-border` grid), not
  separate floating cards.
- lucide icons only. No emoji, no unicode arrows, no Sparkles icon, no icons in tinted circles or squares.
- One primary button per surface, named for its result ("Add to build", "Start a build"). Secondary = outline;
  tertiary = a semibold text link with a trailing arrow icon.
- Minimal labels and no gratuitous pills or badges. Counts get nouns, or sit in a muted column where the
  heading already names them.
- No translate-y hover lifts. Motion: short (150-220ms), ease-out, opacity/scale/layout; respect reduced motion.
- Skeletons that mimic the real layout; never blank-then-pop.
- Mobile first: no horizontal page scroll at 390px, primary actions full width in pairs, grids collapse to compact
  rows. Tables collapse to stacked rows on phones; the build list becomes cards per slot on phones.
- Copy: short, imperative, the person is the actor. No feel-good filler, no jargon, no em dashes in UI copy.
- Focus-visible rings in accent, offset, rounded to the element.

## Homepage

- The hero is the product: a budget slider picks a real, compatible build and shows it in a rendered room. Pointing at a part lights it up in the room. Dark theme is the same room with the lights off.
- Never photo cutouts in a scene: every part is a 3D model at its real size. The homepage pictures are path-traced in Blender (the `bpy` package through uv, nothing to install) from the same drawings the live room uses (`data/models`, see `docs/3d-models.md`), so no 3D runs in the browser there.
- To refresh: `bun scripts/build-landing.ts` picks the builds, then `scripts/scene/render-all.sh` writes the models out for Blender, renders every build and writes `public/landing/scene/` and `data/landing-scene.json`. A new product needs nothing extra once it has a drawing.
- Order: hero, category tiles with search, mistakes we catch, finished builds. Nothing else.

## Keeping it simple

- Header: Browse parts, Builds, Guides, My build. The budget builder and room planner are reached from inside the flow, not the header.
- `/build` starts from a budget or empty, on one page. No wizard steps.
- Category tables show one row per model; sizes are buttons in the row.
- Build rows say what they do in words: "Own it", "Change", and the store's name as the link to buy.
- Filters: two groups open, values with no matches hidden.

## Keyboard
`/` focuses search, `Cmd/Ctrl+K` opens the command palette (jump to category, product, build, guide), `Esc` closes.
