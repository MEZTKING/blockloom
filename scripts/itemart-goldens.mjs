#!/usr/bin/env node
/* Compare the item picture goldens with the drawing code and list every case that moved:
 * core/itemart-golden.json (generateItemPicture) and core/itemshape-golden.json
 * (generate({ kind: 'item', shape })) and core/itemstate-golden.json (the U8 states). `--write` rewrites hashes and engineVersion knowingly. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEM_ART_ENGINE_VERSION, ITEM_SHAPES, ITEM_STATES, PLANT_KINDS, generate, generateItemPicture } from '../core/index.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const write = process.argv.includes('--write');
const hashOf = (rgba) => createHash('sha256').update(rgba).digest('hex');

function shapeCases() {
  return ITEM_SHAPES.flatMap((shape) => [
    { shape, tint: '#c41c34' },
    { shape, tint: '#3b62c9', secondColor: '#f0c94f' },
  ]);
}

function stateCases() {
  return Object.entries(ITEM_STATES).flatMap(([shape, states]) => states.flatMap((state) => [
    { shape, state },
    { shape, state, tint: '#3b62c9' },
  ]));
}

function plantCases() {
  return PLANT_KINDS.flatMap((kind) => (kind.stages ? Array.from({ length: kind.stages }, (_, stage) => stage) : [undefined])
    .flatMap((stage) => [
      { shape: kind.id, ...(stage === undefined ? {} : { stage }) },
      { shape: kind.id, ...(stage === undefined ? {} : { stage }), tint: '#c41c34' },
    ]));
}

const files = [
  { file: 'core/itemart-golden.json', draw: (o, seed) => generateItemPicture({ ...o, seed }) },
  { file: 'core/itemshape-golden.json', draw: (o, seed) => generate({ kind: 'item', ...o, seed }), cases: shapeCases },
  { file: 'core/itemstate-golden.json', draw: (o, seed) => generate({ kind: 'item', ...o, seed }), cases: stateCases },
  { file: 'core/plant-golden.json', draw: (o, seed) => generate({ kind: 'plant', ...o, seed }), cases: plantCases },
];

let total = 0;
for (const { file, draw, cases } of files) {
  const path = join(root, file);
  const golden = existsSync(path)
    ? JSON.parse(readFileSync(path, 'utf8'))
    : { engineVersion: ITEM_ART_ENGINE_VERSION, seed: 20261124, hash: 'sha256', cases: cases().map((c) => ({ ...c, hash: '' })) };
  let moved = 0;
  for (const item of golden.cases) {
    const { hash, ...options } = item;
    const next = hashOf(draw(options, golden.seed).rgba);
    if (next !== hash) {
      moved += 1;
      console.log(`${file}: ${hash ? 'moved' : 'new  '}  ${JSON.stringify(options)}`);
      item.hash = next;
    }
  }
  total += moved;
  console.log(`${file}: ${moved} of ${golden.cases.length} cases ${write ? 'rewritten' : 'differ'}; item art ${golden.engineVersion} -> ${ITEM_ART_ENGINE_VERSION}`);
  if (write) {
    golden.engineVersion = ITEM_ART_ENGINE_VERSION;
    const lines = golden.cases.map((item) => `    ${JSON.stringify(item).replace(/,"/g, ', "').replace(/":/g, '": ').replace(/^\{/, '{ ').replace(/\}$/, ' }')}`);
    writeFileSync(path, `{\n  "engineVersion": "${golden.engineVersion}",\n  "seed": ${golden.seed},\n  "hash": "sha256",\n  "cases": [\n${lines.join(',\n')}\n  ]\n}\n`);
  }
}
if (!write && total) process.exitCode = 1;
