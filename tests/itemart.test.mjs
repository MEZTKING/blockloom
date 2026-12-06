import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ITEM_ART_ENGINE_VERSION,
  generateItemPicture,
  listItemArtKinds,
  listItemArtMaterials,
} from '../core/index.js';
import { oklabHue, toLab } from './quality.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const golden = JSON.parse(readFileSync(join(root, 'core/itemart-golden.json'), 'utf8'));

test('item picture goldens stay pinned', () => {
  assert.equal(ITEM_ART_ENGINE_VERSION, golden.engineVersion);
  for (const item of golden.cases) {
    const { hash, ...options } = item;
    const result = generateItemPicture({ ...options, seed: golden.seed });
    assert.equal(createHash('sha256').update(result.rgba).digest('hex'), hash, JSON.stringify(options));
    assert.equal(result.version, ITEM_ART_ENGINE_VERSION);
  }
});

test('every kind and material draws a deterministic, framed cut-out', () => {
  assert.ok(listItemArtKinds().length >= 16);
  for (const kind of listItemArtKinds()) {
    for (const material of [undefined, ...listItemArtMaterials().map((m) => m.id)]) {
      const a = generateItemPicture({ kind: kind.id, material, seed: 7 });
      const b = generateItemPicture({ kind: kind.id, material, seed: 7 });
      assert.deepEqual([...a.rgba], [...b.rgba], `${kind.id}/${material}`);
      let seen = 0;
      let edge = 0;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (a.rgba[(y * 16 + x) * 4 + 3] === 0) continue;
          seen += 1;
          if (x === 0 || y === 0 || x === 15 || y === 15) edge += 1;
        }
      }
      assert.ok(seen >= 24 && seen <= 200, `${kind.id}/${material}: ${seen} pixels seen`);
      assert.ok(edge <= 6, `${kind.id}/${material}: touches the frame with ${edge} pixels`);
    }
  }
});

test('the colour asked is the colour drawn, and a palette is used as given', () => {
  for (const kind of ['ingot', 'gem', 'nugget', 'shard', 'fruit']) {
    for (const colour of ['#c41c34', '#3b62c9', '#36c46c', '#de9420']) {
      const image = generateItemPicture({ kind, colour, seed: 2 });
      const lab = toLab(image);
      let a = 0, b = 0;
      for (let i = 0; i < 256; i++) if (lab.opaque[i]) { a += lab.lab[i * 3 + 1]; b += lab.lab[i * 3 + 2]; }
      const drawn = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
      const asked = oklabHue([1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)));
      const turn = Math.min(Math.abs(drawn - asked), 360 - Math.abs(drawn - asked));
      assert.ok(turn < 20, `${kind} ${colour}: hue ${drawn.toFixed(1)} vs ${asked.toFixed(1)}`);
    }
  }
  const palette = ['#101820', '#30485a', '#6a8ca0', '#c8dce6'];
  const gem = generateItemPicture({ kind: 'gem', palette, seed: 4 });
  assert.deepEqual(gem.recipe.palette, palette);
  const used = new Set();
  for (let i = 0; i < gem.rgba.length; i += 4) {
    if (gem.rgba[i + 3]) used.add([0, 1, 2].map((k) => gem.rgba[i + k]).join());
  }
  // The palette's colours plus the outline drawn from its darkest step.
  assert.ok(used.size <= palette.length + 1, `gem used ${used.size} colours`);
});

test('larger item pictures are whole-pixel scales', () => {
  const small = generateItemPicture({ kind: 'sword', material: 'iron', seed: 3 });
  for (const size of [32, 64]) {
    const big = generateItemPicture({ kind: 'sword', material: 'iron', seed: 3, size });
    const k = size / 16;
    assert.equal(big.width, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const from = (Math.floor(y / k) * 16 + Math.floor(x / k)) * 4;
        assert.equal(big.rgba[(y * size + x) * 4 + 3], small.rgba[from + 3]);
      }
    }
  }
});

test('item pictures use no DOM, canvas, network or randomness', () => {
  const source = readFileSync(join(root, 'core/itemart.js'), 'utf8');
  for (const word of ['document', 'window', 'fetch(', 'Math.random', 'canvas.getContext']) {
    assert.ok(!source.includes(word), word);
  }
});
