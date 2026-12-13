# Changelog

## 1.0.0 — 2026-12-13

- First release: seeded procedural cloud/sky renderer (fractal value noise,
  domain warp, billow puffs, 1–3 parallax layers, sun-step lighting with
  silver lining, stars at night/dusk).
- 8 palettes and 8 presets; validated JSON recipes with readable errors.
- CLI (`presets`, `info`, `render` to PPM/SVG/JSON, `css`, `serve`),
  browser studio with airflow animation and PNG download, and an MCP stdio
  server with 4 tools. Zero dependencies; 22 tests.
