#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const cl4 = require('./cl4');

const USAGE = `CL-4 — seeded procedural clouds and skies

Usage:
  cl4 presets                          list built-in presets and palettes
  cl4 info [--preset NAME] [options]   print the resolved recipe as JSON
  cl4 render [--preset NAME] [options] --out sky.ppm|sky.svg|recipe.json
  cl4 css [--preset NAME]              print a CSS sky gradient for the palette
  cl4 serve [--port 4174]              open the web studio locally

Recipe options (all optional):
  --seed TEXT      any string; same seed = same sky
  --palette NAME   ${Object.keys(cl4.PALETTES).join(' | ')}
  --coverage N     0..1 how much of the sky is cloud
  --softness N     0.02..1 edge softness
  --scale N        0.4..12 cloud size (higher = smaller puffs)
  --octaves N      1..8 detail levels
  --warp N         0..2.5 domain-warp amount
  --layers N       1..3 parallax cloud layers
  --wind N         horizontal offset of the field
  --time N         animation time (layers drift at different speeds)
  --sun-x N --sun-y N   sun position, 0..1 across/down
  --width N --height N  output size for PPM
  --recipe FILE    load a recipe JSON file (flags override it)
`;

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error('missing value for --' + key);
      out[key] = argv[++i];
    } else out._.push(a);
  }
  return out;
}

const NUMERIC = { coverage: 'coverage', softness: 'softness', scale: 'scale', octaves: 'octaves',
  warp: 'warp', layers: 'layers', wind: 'wind', time: 'time', width: 'width', height: 'height',
  'sun-x': 'sunX', 'sun-y': 'sunY' };

function recipeFrom(args) {
  let base = {};
  if (args.recipe) base = JSON.parse(fs.readFileSync(args.recipe, 'utf8'));
  if (args.preset) {
    if (!cl4.PRESETS[args.preset]) throw new Error('unknown preset: ' + args.preset);
    base = Object.assign({}, cl4.PRESETS[args.preset], base);
  }
  for (const [flag, field] of Object.entries(NUMERIC)) {
    if (args[flag] !== undefined) {
      const v = Number(args[flag]);
      if (!Number.isFinite(v)) throw new Error('--' + flag + ' must be a number');
      base[field] = v;
    }
  }
  if (args.seed !== undefined) base.seed = args.seed;
  if (args.palette !== undefined) base.palette = args.palette;
  const known = new Set(['preset', 'recipe', 'seed', 'palette', 'out', 'port', ...Object.keys(NUMERIC)]);
  for (const k of Object.keys(args)) {
    if (k !== '_' && !known.has(k)) throw new Error('unknown option --' + k);
  }
  return cl4.normalizeRecipe(base);
}

function main(argv) {
  const args = parseArgs(argv);
  const cmd = args._[0] || 'help';
  if (cmd === 'help' || cmd === '--help') { process.stdout.write(USAGE); return; }
  if (cmd === 'presets') {
    for (const [name, p] of Object.entries(cl4.PRESETS)) {
      console.log(name.padEnd(16) + 'palette=' + p.palette.padEnd(8) + 'coverage=' + p.coverage + '  seed="' + p.seed + '"');
    }
    console.log('\npalettes: ' + Object.keys(cl4.PALETTES).join(', '));
    return;
  }
  if (cmd === 'info') { console.log(JSON.stringify(recipeFrom(args), null, 2)); return; }
  if (cmd === 'css') { console.log(cl4.cssGradient(recipeFrom(args))); return; }
  if (cmd === 'render') {
    if (!args.out) throw new Error('render needs --out FILE.ppm|FILE.svg|FILE.json');
    const recipe = recipeFrom(args);
    const ext = path.extname(args.out).toLowerCase();
    if (ext === '.json') {
      fs.writeFileSync(args.out, JSON.stringify(recipe, null, 2) + '\n');
      console.log('wrote recipe ' + args.out);
    } else if (ext === '.svg') {
      fs.writeFileSync(args.out, cl4.toSVG(recipe));
      console.log('wrote ' + args.out + ' (SVG mosaic poster)');
    } else if (ext === '.ppm') {
      const img = cl4.render(recipe);
      fs.writeFileSync(args.out, Buffer.from(cl4.toPPM(img)));
      console.log('wrote ' + args.out + ' (' + img.width + 'x' + img.height +
        ', cloud cover ' + Math.round(img.stats.cloudCover * 100) + '%, checksum ' + img.stats.checksum + ')');
    } else {
      throw new Error('unsupported output type ' + ext + ' (use .ppm, .svg or .json; PNG is in the web studio)');
    }
    return;
  }
  if (cmd === 'serve') {
    const port = args.port ? Number(args.port) : 4174;
    const root = path.join(__dirname, '..');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
    http.createServer((req, res) => {
      const url = req.url.split('?')[0];
      const file = url === '/' ? path.join(root, 'public', 'index.html')
        : path.join(root, path.normalize(url).replace(/^(\.\.[/\\])+/, ''));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    }).listen(port, () => console.log('CL-4 studio: http://localhost:' + port));
    return;
  }
  throw new Error('unknown command: ' + cmd + '\n\n' + USAGE);
}

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (err) { console.error('error: ' + err.message); process.exit(1); }
}
module.exports = { recipeFrom, parseArgs };
