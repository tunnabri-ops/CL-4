'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cl4 = require('../src/cl4');
const mcp = require('../src/mcp');

const small = { width: 96, height: 54 };

test('same recipe renders identical pixels', () => {
  const a = cl4.render({ ...small, seed: 'alpha' });
  const b = cl4.render({ ...small, seed: 'alpha' });
  assert.strictEqual(a.stats.checksum, b.stats.checksum);
  assert.deepStrictEqual(Buffer.from(a.data), Buffer.from(b.data));
});

test('different seed gives a different sky', () => {
  const a = cl4.render({ ...small, seed: 'alpha' });
  const b = cl4.render({ ...small, seed: 'beta' });
  assert.notStrictEqual(a.stats.checksum, b.stats.checksum);
});

test('numeric and string seeds are stable', () => {
  assert.strictEqual(cl4.hashSeed(42), cl4.hashSeed('42'));
  assert.notStrictEqual(cl4.hashSeed('a'), cl4.hashSeed('b'));
});

test('more coverage means more cloud', () => {
  const low = cl4.render({ ...small, seed: 'cov', coverage: 0.1 });
  const high = cl4.render({ ...small, seed: 'cov', coverage: 0.9 });
  assert.ok(high.stats.cloudCover > low.stats.cloudCover,
    high.stats.cloudCover + ' should exceed ' + low.stats.cloudCover);
  assert.ok(high.stats.meanDensity > low.stats.meanDensity);
});

test('zero coverage is a clear sky', () => {
  const img = cl4.render({ ...small, seed: 'clear', coverage: 0 });
  assert.strictEqual(img.stats.cloudCover, 0);
});

test('density stays within 0..1', () => {
  const r = cl4.presetRecipe('storm-front', small);
  for (let y = 0; y <= 10; y++) for (let x = 0; x <= 10; x++) {
    const d = cl4.densityAt(r, x / 10, y / 10);
    assert.ok(d >= 0 && d <= 1, 'density ' + d);
  }
});

test('every pixel is opaque', () => {
  const img = cl4.render({ ...small, seed: 'opaque' });
  for (let i = 3; i < img.data.length; i += 4) assert.strictEqual(img.data[i], 255);
});

test('all presets render with sane cover', () => {
  for (const name of Object.keys(cl4.PRESETS)) {
    const img = cl4.render(cl4.presetRecipe(name, small));
    assert.ok(img.stats.cloudCover >= 0 && img.stats.cloudCover <= 1, name);
    assert.match(img.stats.checksum, /^[0-9a-f]{8}$/);
  }
});

test('all palettes render', () => {
  for (const palette of Object.keys(cl4.PALETTES)) {
    const img = cl4.render({ ...small, palette, seed: 'pal' });
    assert.strictEqual(img.data.length, small.width * small.height * 4);
  }
});

test('time animates the field (airflow)', () => {
  const a = cl4.render({ ...small, seed: 'wind', time: 0 });
  const b = cl4.render({ ...small, seed: 'wind', time: 40 });
  assert.notStrictEqual(a.stats.checksum, b.stats.checksum);
});

test('wind offset shifts the field', () => {
  const a = cl4.render({ ...small, seed: 'wind', wind: 0 });
  const b = cl4.render({ ...small, seed: 'wind', wind: 2.5 });
  assert.notStrictEqual(a.stats.checksum, b.stats.checksum);
});

test('sun position changes the lighting', () => {
  const a = cl4.render({ ...small, seed: 'sun', sunX: 0.1, sunY: 0.8 });
  const b = cl4.render({ ...small, seed: 'sun', sunX: 0.9, sunY: 0.1 });
  assert.notStrictEqual(a.stats.checksum, b.stats.checksum);
});

test('layers change the result', () => {
  const a = cl4.render({ ...small, seed: 'layers', layers: 1 });
  const b = cl4.render({ ...small, seed: 'layers', layers: 3 });
  assert.notStrictEqual(a.stats.checksum, b.stats.checksum);
});

test('recipe validation rejects bad input', () => {
  assert.throws(() => cl4.normalizeRecipe({ coverage: 2 }), /coverage/);
  assert.throws(() => cl4.normalizeRecipe({ palette: 'plaid' }), /palette/);
  assert.throws(() => cl4.normalizeRecipe({ width: 3.5 }), /integer/);
  assert.throws(() => cl4.normalizeRecipe({ bogus: 1 }), /unknown recipe field/);
  assert.throws(() => cl4.normalizeRecipe({ seed: '' }), /seed/);
  assert.throws(() => cl4.presetRecipe('nope'), /unknown preset/);
});

test('defaults fill in a complete recipe', () => {
  const r = cl4.normalizeRecipe({});
  assert.strictEqual(r.palette, 'noon');
  assert.strictEqual(r.width, 640);
  assert.ok(r.seed.length > 0);
});

test('PPM output has a P6 header and exact size', () => {
  const img = cl4.render({ width: 20, height: 10, seed: 'ppm' });
  const ppm = cl4.toPPM(img);
  const header = 'P6\n20 10\n255\n';
  assert.strictEqual(Buffer.from(ppm.slice(0, header.length)).toString(), header);
  assert.strictEqual(ppm.length, header.length + 20 * 10 * 3);
});

test('SVG poster contains one rect per cell', () => {
  const svg = cl4.toSVG({ seed: 'svg' }, 12, 7);
  assert.match(svg, /^<svg /);
  assert.strictEqual((svg.match(/<rect /g) || []).length, 84);
});

test('CSS gradient matches the palette', () => {
  const css = cl4.cssGradient({ palette: 'dusk' });
  assert.match(css, /^linear-gradient\(180deg, #[0-9a-f]{6} 0%, #[0-9a-f]{6} 55%, #[0-9a-f]{6} 100%\)$/);
});

test('fbm output is normalised', () => {
  for (let i = 0; i < 50; i++) {
    const v = cl4.fbm(i * 0.37, i * 0.91, 5, 12345);
    assert.ok(v >= 0 && v <= 1, 'fbm ' + v);
  }
});

test('CLI renders a PPM and prints presets', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cl4-'));
  const out = path.join(dir, 'sky.ppm');
  const cli = path.join(__dirname, '..', 'src', 'cli.js');
  const log = execFileSync(process.execPath,
    [cli, 'render', '--preset', 'golden-hour', '--width', '64', '--height', '36', '--out', out],
    { encoding: 'utf8' });
  assert.match(log, /cloud cover \d+%/);
  assert.ok(fs.statSync(out).size > 64 * 36 * 3);
  const presets = execFileSync(process.execPath, [cli, 'presets'], { encoding: 'utf8' });
  assert.match(presets, /cumulus-noon/);
  assert.throws(() => execFileSync(process.execPath, [cli, 'render', '--out', 'x.png'],
    { encoding: 'utf8', stdio: 'pipe' }), /unsupported output type/);
});

test('MCP tools work', () => {
  assert.ok(mcp.callTool('list_presets', {}).presets.includes('night-veil'));
  const rendered = mcp.callTool('render_sky', { preset: 'dawn-drift' });
  assert.match(rendered.stats.checksum, /^[0-9a-f]{8}$/);
  assert.match(rendered.svg, /^<svg /);
  assert.strictEqual(mcp.callTool('validate_recipe', { recipe: { seed: 'x' } }).seed, 'x');
  assert.match(mcp.callTool('css_gradient', { palette: 'storm' }).css, /linear-gradient/);
  assert.throws(() => mcp.callTool('nope', {}), /unknown tool/);
});

test('MCP initialize and tools/list shapes', () => {
  assert.strictEqual(mcp.handle({ method: 'initialize' }).serverInfo.name, 'cl-4');
  assert.strictEqual(mcp.handle({ method: 'tools/list' }).tools.length, 4);
});
