/* U13: cut-out plant and fixture sprites. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLANT_KINDS, generate } from '../core/index.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const golden = JSON.parse(readFileSync(join(root, 'core/plant-golden.json'), 'utf8'));
const seen = (image) => { let n = 0; for (let i = 3; i < image.rgba.length; i += 4) if (image.rgba[i]) n += 1; return n; };

test('plant goldens stay pinned', () => {
  for (const item of golden.cases) {
    const { hash, ...options } = item;
    const sprite = generate({ kind: 'plant', ...options, seed: golden.seed });
    assert.equal(createHash('sha256').update(sprite.rgba).digest('hex'), hash, JSON.stringify(options));
  }
});

test('every plant MSM names is drawn, with its stage', () => {
  const ids = PLANT_KINDS.map((kind) => kind.id);
  for (const id of ['sapling', 'crop', 'strand', 'stalk', 'lichen', 'dripleaf', 'pot', 'berry_bush', 'torch', 'lantern', 'chain', 'candle']) {
    assert.ok(ids.includes(id), id);
  }
  for (const kind of PLANT_KINDS) {
    const sprite = generate({ kind: 'plant', shape: kind.id, seed: 2 });
    assert.equal(sprite.recipe.kind, 'plant');
    assert.equal(sprite.recipe.shape, kind.id);
    assert.ok(seen(sprite) >= 8, kind.id);
    assert.deepEqual([...sprite.rgba], [...generate({ kind: 'plant', shape: kind.id, seed: 2 }).rgba]);
  }
  // MSM's slot ids name the stage: crop_stage0 .. crop_stage3.
  for (let stage = 0; stage < 4; stage++) {
    assert.deepEqual([...generate({ kind: 'plant', shape: `crop_stage${stage}` }).rgba], [...generate({ kind: 'plant', shape: 'crop', stage }).rgba]);
  }
});

test('crops and bushes grow from stage to stage', () => {
  for (const shape of ['crop', 'berry_bush']) {
    for (let seed = 1; seed <= 4; seed++) {
      const sizes = [0, 1, 2, 3].map((stage) => seen(generate({ kind: 'plant', shape, stage, seed })));
      for (let k = 1; k < 4; k++) assert.ok(sizes[k] > sizes[k - 1], `${shape} seed ${seed}: ${sizes}`);
    }
  }
});

test('stacking shapes reach the top and bottom edges so they join when stacked', () => {
  for (const shape of ['strand', 'stalk', 'chain']) {
    const sprite = generate({ kind: 'plant', shape, seed: 3 });
    const row = (y) => [...Array(16).keys()].some((x) => sprite.rgba[(y * 16 + x) * 4 + 3] > 0);
    assert.ok(row(0) && row(15), shape);
  }
});
