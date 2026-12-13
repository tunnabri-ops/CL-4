# CL-4

Seeded procedural clouds and skies in one dependency-free JavaScript core.
A short JSON **recipe** — seed, palette, coverage, sun position — fully
determines the picture, so the same recipe renders byte-identical pixels in
the browser studio, the CLI and the MCP server. No build step, no packages,
no API keys.

Inspired by [lovisdotio/cloud-lab](https://github.com/lovisdotio/cloud-lab)
(seeded volumetric clouds with animated airflow). CL-4 is an original,
CPU-rendered take on the idea: fractal value noise with domain warping,
billow-folded puffs, up to three parallax layers drifting at different
speeds, and a cheap volumetric lighting approximation — density is sampled
a step toward the sun, so thin edges facing the sun glow (silver lining)
while thick cores stay in shadow.

## Quick start

```sh
node src/cli.js presets
node src/cli.js render --preset golden-hour --out sky.ppm
node src/cli.js render --seed "my-sky" --palette dusk --coverage 0.6 --out sky.svg
node src/cli.js serve            # web studio at http://localhost:4174
```

Or open `public/index.html` through the studio server, pick a preset, move
the sliders, animate the airflow, and download a PNG. The recipe JSON shown
in the studio reproduces that exact sky anywhere:

```sh
node src/cli.js render --recipe recipe.json --out sky.ppm
```

## Recipes

Every field is optional; unknown or out-of-range fields are rejected with a
readable error instead of being silently ignored.

| Field | Range | Meaning |
|---|---|---|
| `seed` | any string | same seed = same sky, everywhere |
| `palette` | `dawn morning noon golden dusk night storm pastel` | sky/cloud/sun colours (night and dusk add stars) |
| `coverage` | 0–1 | how much of the sky is cloud (0 = clear) |
| `softness` | 0.02–1 | cloud edge softness |
| `scale` | 0.4–12 | cloud size (higher = smaller puffs) |
| `octaves` | 1–8 | noise detail levels |
| `warp` | 0–2.5 | domain-warp amount (swirl) |
| `layers` | 1–3 | parallax cloud layers |
| `wind` | number | horizontal offset of the field |
| `time` | number | animation time; layers drift at different speeds |
| `sunX`, `sunY` | 0–1 | sun position across / down |
| `width`, `height` | pixels | output size |

Presets: `cumulus-noon`, `dawn-drift`, `golden-hour`, `storm-front`,
`night-veil`, `pastel-dream`, `clear-morning`, `dusk-embers`.
See `examples/` for ready-made recipes.

## Outputs

- **PPM** (`.ppm`) from the CLI — readable by every image tool.
- **SVG** (`.svg`) mosaic poster sampled from the same field.
- **PNG** from the web studio's download button.
- **CSS** sky gradient matching a palette: `node src/cli.js css --preset dusk-embers`.
- **JSON** recipe export, so a sky can be shared as a few lines of text.

## Use as a library

```js
const cl4 = require('./src/cl4');
const img = cl4.render({ seed: 'harbour', palette: 'dawn', width: 640, height: 360 });
// img.data is an RGBA Uint8ClampedArray; img.stats has cloudCover,
// meanDensity and a stable checksum for the recipe.
require('fs').writeFileSync('sky.ppm', Buffer.from(cl4.toPPM(img)));
```

In the browser, load `src/cl4.js` and use the global `CL4` the same way.

## MCP server

`node src/mcp.js` speaks MCP over stdio with four tools: `list_presets`,
`render_sky` (stats, checksum and a small SVG poster), `validate_recipe`
and `css_gradient`. AI agents can generate a sky background from a sentence
and get back a reproducible recipe instead of a one-off image.

## Tests

```sh
npm test        # node --test, 22 tests
```

Determinism (identical pixels for identical recipes), coverage behaviour,
all presets and palettes, PPM/SVG/CSS output shape, CLI rendering and the
MCP tools are covered.

## Honest limits

- This is a 2D density field with approximate lighting, not a true
  volumetric ray-marcher; there is no self-shadowing beyond the sun-step
  sample and no god rays.
- Rendering is CPU per-pixel: 640×360 takes about half a second in Node.
  The studio renders at that size; animation advances in steps rather than
  at 60 fps. Large renders (up to 3840×2160) work but take proportionally
  longer.
- The SVG export is a mosaic poster, not smooth vector clouds.
- PNG export lives in the browser studio (canvas encoder); the CLI writes
  PPM/SVG/JSON to stay dependency-free.

## License

MIT — see [LICENSE](LICENSE).
