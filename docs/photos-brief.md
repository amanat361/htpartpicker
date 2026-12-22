# Product photos and finishes

Every product should show a photo of itself, and speakers and subs a photo of each finish they came in
(the KEF Q350 used to show only in walnut to people who own it in black).

## Files

One overlay file per lane, `data/photos/<lane>.json`, an object keyed by product slug. Never edit
`data/catalog/*.json` for photos: `scripts/catalog-files.ts` merges the overlays in when it loads.

```json
{
  "kef-q350": {
    "imageUrl": "https://…",
    "finishes": [
      { "name": "Satin Black", "hex": "#1a1a1b", "imageUrl": "https://…" },
      { "name": "Walnut", "hex": "#6d4a33", "imageUrl": "https://…" },
      { "name": "Satin White", "hex": "#f1f1ef", "imageUrl": null }
    ],
    "dims": { "widthIn": 8.3, "heightIn": 14.1, "depthIn": 12.0 },
    "sources": ["https://…"]
  }
}
```

Every key is optional; leave out what you didn't find.

- `imageUrl`: only when the catalog has none, or its photo is wrong or tiny (Fluance and Rythmik ones are).
- `finishes`: cabinet finishes the product was really sold in, in the maker's words, most common first.
  `hex` is the cabinet colour seen in the photo. `imageUrl` null when no photo of that finish exists.
- `dims`: only what the catalog has as null (or has no field for: projectors, players, soundbar height and
  depth), from a spec sheet. Inches, without feet or grille notes. Never guessed.
- `sources`: the pages it came from.

## What makes a good photo

- This exact model (not the next generation, not a sibling size), alone, on white or transparent, whole
  product in frame. Front or three-quarter view. No lifestyle scenes, boxes, remotes, watermarks,
  "sold out" banners or text over it. A pair of speakers is fine.
- 500 px or more on the long side; 300 is the floor.
- A direct URL that returns an image to a plain GET (`curl -sL -A Mozilla/5.0`): it is downloaded and
  re-hosted once. Not Wikimedia, not search-engine thumbnails, not marketplace user photos.
- Good places: the maker's CDN and its old product pages (web.archive.org keeps many of the images:
  use the `id_` form, `https://web.archive.org/web/2018id_/https://…`), Crutchfield, B&H, Best Buy
  (`pisces.bbystatic.com`), World Wide Stereo, Audio Advice, Amazon (`m.media-amazon.com/images/I/…`),
  manuals and review sites.
- Same shape, different size or year only: products in one family that look identical apart from size
  (TV sizes) can share one photo.

## Check before you finish

Download every URL, reject what isn't an image or is under 300 px, lay them out in contact sheets with
their slugs (sharp, in your scratch folder) and look at each sheet. Remove anything that is the wrong
product, a scene, or badly cropped. A missing photo is better than a wrong one.
