#!/usr/bin/env node
'use strict';
/* Minimal MCP stdio server (JSON-RPC 2.0, newline-delimited). Zero deps. */
const readline = require('readline');
const cl4 = require('./cl4');

const TOOLS = [
  { name: 'list_presets', description: 'List CL-4 sky presets and palettes.',
    inputSchema: { type: 'object', properties: {} } },
  { name: 'render_sky', description: 'Render a seeded procedural sky. Returns stats, checksum and a small SVG poster. Recipe fields: seed, palette, coverage, softness, scale, octaves, warp, layers, wind, time, sunX, sunY.',
    inputSchema: { type: 'object', properties: {
      preset: { type: 'string' }, recipe: { type: 'object' } } } },
  { name: 'validate_recipe', description: 'Validate a CL-4 recipe and return it with defaults filled in.',
    inputSchema: { type: 'object', properties: { recipe: { type: 'object' } }, required: ['recipe'] } },
  { name: 'css_gradient', description: 'CSS sky gradient matching a palette (or preset).',
    inputSchema: { type: 'object', properties: { preset: { type: 'string' }, palette: { type: 'string' } } } }
];

function callTool(name, args) {
  args = args || {};
  if (name === 'list_presets') {
    return { presets: Object.keys(cl4.PRESETS), palettes: Object.keys(cl4.PALETTES), defaults: cl4.DEFAULTS };
  }
  if (name === 'validate_recipe') return cl4.normalizeRecipe(args.recipe);
  if (name === 'css_gradient') {
    const r = args.preset ? cl4.presetRecipe(args.preset, args.palette ? { palette: args.palette } : {})
      : cl4.normalizeRecipe(args.palette ? { palette: args.palette } : {});
    return { css: cl4.cssGradient(r), palette: r.palette };
  }
  if (name === 'render_sky') {
    const r = args.preset ? cl4.presetRecipe(args.preset, args.recipe || {})
      : cl4.normalizeRecipe(args.recipe || {});
    const img = cl4.render(Object.assign({}, r, { width: 320, height: 180 }));
    return { recipe: r, stats: img.stats, svg: cl4.toSVG(r, 48, 27) };
  }
  throw new Error('unknown tool: ' + name);
}

function handle(msg) {
  if (msg.method === 'initialize') {
    return { protocolVersion: '2024-11-05', capabilities: { tools: {} },
      serverInfo: { name: 'cl-4', version: '1.0.0' } };
  }
  if (msg.method === 'tools/list') return { tools: TOOLS };
  if (msg.method === 'tools/call') {
    const result = callTool(msg.params.name, msg.params.arguments);
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  }
  if (msg.method === 'ping') return {};
  throw new Error('unknown method: ' + msg.method);
}

if (require.main === module) {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', line => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    if (msg.id === undefined) return; // notification
    try {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: handle(msg) }) + '\n');
    } catch (err) {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id,
        error: { code: -32603, message: err.message } }) + '\n');
    }
  });
}
module.exports = { TOOLS, callTool, handle };
