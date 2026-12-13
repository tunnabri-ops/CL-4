---
name: cl-4
description: Generate seeded procedural cloud/sky images from a short JSON recipe — same seed, same sky — via CLI, browser studio or MCP. Use for sky backgrounds, wallpapers, game skies or placeholder art without image APIs.
---

# CL-4 — seeded clouds and skies

A recipe fully determines the picture. Fields (all optional): `seed`
(string), `palette` (dawn, morning, noon, golden, dusk, night, storm,
pastel), `coverage` 0–1, `softness` 0.02–1, `scale` 0.4–12, `octaves` 1–8,
`warp` 0–2.5, `layers` 1–3, `wind`, `time`, `sunX`/`sunY` 0–1,
`width`/`height`.

## CLI

```sh
node src/cli.js presets
node src/cli.js render --preset golden-hour --out sky.ppm
node src/cli.js render --seed harbour --palette dawn --coverage 0.6 --out sky.svg
node src/cli.js render --recipe recipe.json --out sky.ppm
node src/cli.js css --palette dusk        # CSS gradient fallback
node src/cli.js serve                     # web studio, PNG download
```

## MCP

`node src/mcp.js` — tools: `list_presets`, `render_sky` (stats + checksum +
SVG poster), `validate_recipe`, `css_gradient`.

## Notes

- Deterministic: identical recipes render identical pixels; share the JSON,
  not the image.
- CPU renderer: ~0.5 s at 640×360. PNG export is in the web studio; the CLI
  writes PPM/SVG/JSON. The SVG is a mosaic poster, not smooth vectors.
