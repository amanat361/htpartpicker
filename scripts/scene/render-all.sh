#!/bin/bash
# Render every build in data/landing.json, two at a time, then write the web images.
cd "$(dirname "$0")/../.."
bun scripts/scene/models.ts || exit 1
jq -r '.plans[] | "\(.display)-\(.budget)"' data/landing.json |
  xargs -P 2 -I{} nice -n 15 uv run --no-project --python 3.13 --with bpy python scripts/scene/render.py --only {} --samples 72 --threads 3 &&
  bun scripts/scene/export.ts
