/* U7: generate({ kind: 'item', shape }) for the 34 shapes MSM names. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEM_ART_ENGINE_VERSION, ITEM_SHAPES, generate } from '../core/index.js';
import { oklabHue, toLab } from './quality.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const golden = JSON.parse(readFileSync(join(root, 'core/itemshape-golden.json'), 'utf8'));

const MSM_SHAPES = [
  'sword', 'pickaxe', 'axe', 'shovel', 'hoe', 'spear', 'mace', 'knife', 'boomerang', 'gem', 'ingot',
  'disc', 'spawn_egg', 'ball', 'bottle', 'flask', 'totem', 'smithing_template', 'pattern_sheet',
  'pottery_sherd', 'fruit', 'pie', 'seeds', 'produce', 'boat', 'flag', 'timer', 'glider',
  'helmet', 'chestplate', 'leggings', 'boots', 'horse_armor', 'wolf_armor',
];

test('every shape MSM names is drawn (U7)', () => {
  assert.deepEqual([...ITEM_SHAPES].sort(), [...MSM_SHAPES].sort());
  for (const shape of ITEM_SHAPES) {
    const item = generate({ kind: 'item', shape, tint: '#c41c34' });
    assert.equal(item.recipe.kind, 'item');
    assert.equal(item.recipe.shape, shape);
    assert.equal(item.version, ITEM_ART_ENGINE_VERSION);
  }
});

test('item shape goldens stay pinned, two colours per shape', () => {
  assert.equal(ITEM_ART_ENGINE_VERSION, golden.engineVersion);
  assert.equal(golden.cases.length, ITEM_SHAPES.length * 2);
  for (const item of golden.cases) {
    const { hash, ...options } = item;
    const result = generate({ kind: 'item', ...options, seed: golden.seed });
    assert.equal(createHash('sha256').update(result.rgba).digest('hex'), hash, JSON.stringify(options));
  }
});

test('every shape keeps a transparent border and a closed outline, in any colour and seed', () => {
  for (const shape of ITEM_SHAPES) {
    for (const tint of ['#c41c34', '#e6ddd0', '#2a2a30', '#8fd3ff', '#36c46c']) {
      for (let seed = 1; seed <= 4; seed++) {
        const item = generate({ kind: 'item', shape, tint, seed });
        const at = (x, y) => (x < 0 || y < 0 || x > 15 || y > 15 ? 0 : item.rgba[(y * 16 + x) * 4 + 3]);
        const colour = (x, y) => [0, 1, 2].map((k) => item.rgba[(y * 16 + x) * 4 + k]).join();
        let seen = 0;
        let ink = null;
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            if (!at(x, y)) continue;
            seen += 1;
            assert.ok(x > 0 && y > 0 && x < 15 && y < 15, `${shape} ${tint} ${seed}: touches the border at ${x},${y}`);
            const rim = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
            if (!rim) continue;
            // Closed outline: every pixel next to see-through is the one outline colour.
            ink ??= colour(x, y);
            assert.equal(colour(x, y), ink, `${shape} ${tint} ${seed}: outline breaks at ${x},${y}`);
            assert.equal(at(x, y), 255, `${shape}: the outline is opaque`);
          }
        }
        assert.ok(seen >= 20, `${shape} ${tint} ${seed}: only ${seen} pixels`);
        // The outline is the darkest colour drawn.
        const lab = toLab(item);
        const [r, g, b] = ink.split(',').map(Number);
        const inkL = toLab({ width: 1, height: 1, rgba: [r, g, b, 255] }).lab[0];
        for (let i = 0; i < 256; i++) if (lab.opaque[i]) assert.ok(lab.lab[i * 3] >= inkL - 1e-9, `${shape}: a pixel darker than the outline`);
      }
    }
  }
});

test('promptColor, tint and a second colour steer an item', () => {
  const byTint = generate({ kind: 'item', shape: 'gem', tint: '#3b62c9', seed: 2 });
  const asked = oklabHue([0x3b, 0x62, 0xc9]);
  const lab = toLab(byTint);
  let a = 0, b = 0;
  for (let i = 0; i < 256; i++) if (lab.opaque[i]) { a += lab.lab[i * 3 + 1]; b += lab.lab[i * 3 + 2]; }
  const drawn = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  assert.ok(Math.min(Math.abs(drawn - asked), 360 - Math.abs(drawn - asked)) < 20, `gem hue ${drawn} vs ${asked}`);
  const byPrompt = generate({ kind: 'item', shape: 'gem', promptColor: { hue: 221, sat: 0.55, light: 0 }, seed: 2 });
  assert.match(byPrompt.recipe.colour, /^#[0-9a-f]{6}$/);
  const egg = generate({ kind: 'item', shape: 'spawn_egg', tint: '#d8c8a0', secondColor: '#2a6a2a', seed: 3 });
  const plain = generate({ kind: 'item', shape: 'spawn_egg', tint: '#d8c8a0', seed: 3 });
  assert.equal(egg.recipe.secondColor, '#2a6a2a');
  assert.notDeepEqual([...egg.rgba], [...plain.rgba]);
  assert.ok(plain.recipe.secondColor, 'a default second colour is recorded');
  // Same options, same bytes.
  assert.deepEqual([...generate({ kind: 'item', shape: 'disc', tint: '#222222', seed: 9 }).rgba], [...generate({ kind: 'item', shape: 'disc', tint: '#222222', seed: 9 }).rgba]);
});

test('animated items keep their frame pixel for pixel in every state (U8)', async () => {
  const { ITEM_STATES, itemFrameMask } = await import('../core/index.js');
  const states = JSON.parse(readFileSync(join(root, 'core/itemstate-golden.json'), 'utf8'));
  for (const item of states.cases) {
    const { hash, ...options } = item;
    const result = generate({ kind: 'item', ...options, seed: states.seed });
    assert.equal(createHash('sha256').update(result.rgba).digest('hex'), hash, JSON.stringify(options));
  }
  assert.deepEqual(Object.keys(ITEM_STATES), ['bow', 'crossbow', 'shield']);
  for (const [shape, list] of Object.entries(ITEM_STATES)) {
    const frame = itemFrameMask(shape);
    assert.ok(frame.reduce((a, b) => a + b) >= 20, `${shape} frame`);
    for (const tint of [undefined, '#3b62c9', '#c41c34']) {
      const rest = generate({ kind: 'item', shape, state: 'standby', ...(tint ? { tint } : {}) });
      for (const state of list) {
        const byOption = generate({ kind: 'item', shape, state, ...(tint ? { tint } : {}) });
        // MSM's slot ids name the state too: bow_pulling_1, crossbow_arrow.
        const byName = generate({ kind: 'item', shape: state === 'standby' ? shape : `${shape}_${state}`, ...(tint ? { tint } : {}) });
        assert.deepEqual([...byName.rgba], [...byOption.rgba], `${shape}_${state}`);
        assert.equal(byOption.recipe.state, state);
        for (let i = 0; i < 256; i++) {
          if (!frame[i]) continue;
          for (let k = 0; k < 4; k++) assert.equal(byOption.rgba[i * 4 + k], rest.rgba[i * 4 + k], `${shape} ${state}: frame pixel ${i} moved`);
          assert.equal(byOption.rgba[i * 4 + 3], 255);
        }
        for (let i = 0; i < 16; i++) {
          for (const at of [i, 240 + i, i * 16, i * 16 + 15]) assert.equal(byOption.rgba[at * 4 + 3], 0, `${shape} ${state}: border`);
        }
      }
    }
  }
});
