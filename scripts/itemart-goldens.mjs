#!/usr/bin/env node
/* Compare core/itemart-golden.json with generateItemPicture() and list every case that moved.
 * `--write` rewrites the hashes and engineVersion knowingly. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEM_ART_ENGINE_VERSION, generateItemPicture } from '../core/index.js';

const file = join(dirname(dirname(fileURLToPath(import.meta.url))), 'core/itemart-golden.json');
const golden = JSON.parse(readFileSync(file, 'utf8'));
const write = process.argv.includes('--write');
let moved = 0;
for (const item of golden.cases) {
  const { hash, ...options } = item;
  const next = createHash('sha256').update(generateItemPicture({ ...options, seed: golden.seed }).rgba).digest('hex');
  if (next !== hash) {
    moved += 1;
    console.log(`${hash ? 'moved' : 'new  '}  ${JSON.stringify(options)}`);
    item.hash = next;
  }
}
console.log(`${moved} of ${golden.cases.length} cases ${write ? 'rewritten' : 'differ'}; item art ${golden.engineVersion} -> ${ITEM_ART_ENGINE_VERSION}`);
if (write) {
  golden.engineVersion = ITEM_ART_ENGINE_VERSION;
  const lines = golden.cases.map((item) => `    ${JSON.stringify(item).replace(/,"/g, ', "').replace(/":/g, '": ').replace(/^\{/, '{ ').replace(/\}$/, ' }')}`);
  writeFileSync(file, `{\n  "engineVersion": "${golden.engineVersion}",\n  "seed": ${golden.seed},\n  "hash": "sha256",\n  "cases": [\n${lines.join(',\n')}\n  ]\n}\n`);
} else if (moved) process.exitCode = 1;
