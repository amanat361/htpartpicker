# Design direction

HT Part Picker is a tool enthusiasts live in for hours, like PCPartPicker: dense, precise, fast. It should also
feel like the hobby: the calm dark of a theater room, one warm light. Data first, chrome second.

## Feel
- Dark is the default theme (a theater room), with a full light theme. Both are designed, not inverted.
- One accent: warm amber, the glow of a marquee or a receiver display. Used for the primary action, selection and focus, nothing else.
- Neutrals are slightly warm graphite, not blue-grey. Surfaces step up in lightness for depth (page < panel < raised).
- Numbers are the content: tabular figures everywhere (`font-variant-numeric: tabular-nums`), units small and muted next to the value ("120 <span>W</span>").
- Type: Geist Sans for UI, Geist Mono for model numbers and spec values where alignment matters. Headings tight-tracked, real hierarchy. No eyebrows.

## Tokens (CSS variables in `app/globals.css`, exposed to Tailwind v4 via `@theme`)
`--bg`, `--panel`, `--raised`, `--border`, `--border-strong`, `--fg`, `--fg-muted`, `--fg-subtle`,
`--accent`, `--accent-fg`, `--accent-soft` (tinted bg), and status tones `--ok`, `--warn`, `--err`, `--info` each with a `-soft` tint.
Status tones are tuned to sit with the palette (sage, ochre, brick, slate blue), not default green/yellow/red.
Components use tokens only. No raw Tailwind palette colors (`zinc-900`, `red-500`) outside the token file. Catalyst components get rethemed to these tokens.

## Rules (Sam's taste, enforced)
- Data tables are flat on the page: no outer border, no rounded wrapper, no header band; sentence-case headers; hairline rows; whole-row hover in `--raised`, never grey pills.
- Cards/panels get slight depth (1px border + soft shadow); inputs and search have `--panel` bg, never transparent.
- lucide icons only. No emoji, no unicode arrows, no Sparkles icon, no icons in tinted circles.
- One primary button per surface, named for its result ("Add to build"). Secondary = outline/plain.
- No translate-y hover lifts. Motion: short (150-220ms), ease-out, opacity/scale/layout; respect reduced motion.
- Skeletons that mimic the real layout; never blank-then-pop.
- No horizontal page scroll at 390px. Tables collapse to stacked rows on phones; the build list becomes cards per slot on phones.
- Copy: short, imperative, the person is the actor. Counts get nouns. No feel-good filler, no em dashes in UI copy.
- Focus-visible rings in accent, offset, rounded to the element.

## Keyboard
`/` focuses search, `Cmd/Ctrl+K` opens the command palette (jump to category, product, build, guide), `Esc` closes.
