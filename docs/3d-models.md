# 3D models

Every product is drawn from a **recipe**: a few lines of JSON with its real size, where each driver, knob and
port sits, and what it is made of. `lib/room3d/build.ts` turns a recipe into geometry in the browser, so
2,500 products cost kilobytes and a finish is one line. The format, with every option, is
`lib/room3d/recipe.ts` (read it first); surfaces are in `lib/room3d/materials.ts` (`PALETTE`).

The goal is that an owner recognises their own speaker. Accurate to the photo, not to an idea of a speaker.

## Files

`data/models/<name>.json`: `{ "<slug>": recipe }`. One file per brand or lane. Two ways to write one:

- **A full recipe**: `size`, `bodies`, `baffle`, `parts`, `feet`, `finishes`.
- **`{ "like": "<slug>", ... }`**: another product's drawing stretched to this product's size (drivers stay
  round), with any of the fields replaced. Right for TV-size-style differences or a wider sibling. If the
  number of drivers or the layout differs, give it its own `parts`. A key starting with `_` is a shared
  drawing that is only used through `like`.

`size` is width, height, depth in inches, feet and base included, as in the catalog (or data/photos `dims`).
If the catalog's size is clearly wrong or missing and you find the real one, use the real one in `size`.

What a product without an entry gets (`lib/room3d/resolve.ts`): the closest sibling of the same family,
stretched; then a drawing from its spec sheet in the brand's look (`BRANDS`); then a plain stand-in.

## Checking against the photo

One preview server runs for everyone at `http://127.0.0.1:3110` (start it only if it isn't up:
`nice bun scripts/models/preview.ts`). It reads the JSON fresh each time. Save the PNG and look at it.

- `/grid?slug=S` : the photo trimmed to the product with an inch grid over it. Read centers and
  diameters off it. `&url=` uses another photo, `&crop=x,y,w,h` (0..1) picks one speaker from a pair.
  Only right for a front-on photo; for an angled one, find a front-on photo (maker's site, manual, review).
- `/over?slug=S` (same options) : photo, model, both on top of each other. Doubled edges are mistakes.
- `/sheet?slugs=A,B,C` : photo beside front and angle views, up to 12. `&big=1`, `&back=1`, `&finish=Walnut`.
- `/finishes?slug=S` : every finish.

## Getting it right

- Measure, don't eyeball: driver center heights and frame diameters from `/grid`, within about 0.2 in. The
  frame is bigger than the nominal size (a 6.5" woofer is about 7 in across its ring).
- Get the character: cone color and shape (dish, bullet, dome), ring color and width, horn shape, baffle
  different from the cabinet, trim lines, badge and where it is, ports on the front, feet and plinths,
  curved or tapered cabinets (`plan`, `side`, `face` bodies), slanted tops.
- As sold, with the grille off if the maker's photos show it off. Soundbars and most subs with their grille.
- Rear details don't matter much; skip connectors.
- `finishes`: every finish it is sold in, named exactly as in data/photos when it is listed there. The first
  is the default and should match the main photo. Colors: pick them from the photo's evenly lit area.
- Lettering (`label`) for brand names that show on the front; plain letters are fine.
- Keep a speaker under about 12,000 triangles (the sheet shows the count).

## The live room

`/planner` and shared builds (`/b/<id>`) draw the build in its room, live, from these recipes.

- `lib/room3d/layout.ts` decides where everything goes (pure, tested). Heights: in-ceiling and on-ceiling speakers go at Dolby's spots; up-firing modules sit on the fronts first, then the surrounds, and never on towers that already fire upward.
- `lib/room3d/room.ts` draws it and handles the camera and taps. `components/room3d/` is the React side; three.js loads only when the room is about to scroll into view.
- `lib/room3d/compiled.json` holds every product's finished recipe and `/api/models?slugs=` serves them. It isn't committed: `bun run build` makes it, and `bun run models` does it by hand for `next dev`. A product missing from it is drawn from its specs.
- `nice bun scripts/models/room.ts .qa/room kef 0 1` takes pictures of a sample build without starting the site.

Two more surfaces: `spun` (metal brushed in circles, for cones and dust caps: `#a9adb2 spun`, named `spun-aluminium`) and `oak` (open grain under black stain, named `black-oak`).
