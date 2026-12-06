#!/usr/bin/env node
/* Compare core/golden.json with the engine's current output and list every case that moved.
 * `node scripts/core-goldens.mjs`          report only (exit 1 when something moved)
 * `node scripts/core-goldens.mjs --write`  rewrite the hashes and engineVersion knowingly */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINE_VERSION, generate } from '../core/index.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const file = join(root, 'core/golden.json');
const golden = JSON.parse(readFileSync(file, 'utf8'));
const write = process.argv.includes('--write');

export function goldenOptions(item, seed) {
  const options = { prompt: item.prompt, seed, size: item.size, face: item.face, finish: item.finish || 'balanced' };
  for (const key of ['tint', 'palette', 'depth', 'dither', 'clutter', 'tintStrength', 'variant', 'frames', 'accent', 'recipe']) {
    if (item[key] !== undefined) options[key] = item[key];
  }
  return options;
}

let moved = 0;
for (const item of golden.cases) {
  const hash = createHash('sha256').update(generate(goldenOptions(item, golden.seed)).rgba).digest('hex');
  if (hash !== item.hash) {
    moved += 1;
    console.log(`${item.hash ? 'moved' : 'new  '}  ${JSON.stringify({ ...item, hash: undefined })}`);
    item.hash = hash;
  }
}
console.log(`${moved} of ${golden.cases.length} cases ${write ? 'rewritten' : 'differ'}; engine ${golden.engineVersion} -> ${ENGINE_VERSION}`);
if (write) {
  golden.engineVersion = ENGINE_VERSION;
  const lines = golden.cases.map((item) => `    ${JSON.stringify(item).replace(/,"/g, ', "').replace(/":/g, '": ').replace(/^\{/, '{ ').replace(/\}$/, ' }')}`);
  writeFileSync(file, `{\n  "engineVersion": "${golden.engineVersion}",\n  "seed": ${golden.seed},\n  "hash": "sha256",\n  "cases": [\n${lines.join(',\n')}\n  ]\n}\n`);
} else if (moved) process.exitCode = 1;
