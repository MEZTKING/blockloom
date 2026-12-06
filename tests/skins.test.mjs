/* U9: coats painted onto box-UV layouts. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKIN_COATS, SKIN_ENGINE_VERSION, SKIN_LAYOUTS, generateSkin, skinFaces } from '../core/index.js';
import { toLab } from './quality.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const golden = JSON.parse(readFileSync(join(root, 'core/skin-golden.json'), 'utf8'));

test('skin goldens stay pinned', () => {
  assert.equal(SKIN_ENGINE_VERSION, golden.engineVersion);
  for (const item of golden.cases) {
    const { hash, ...options } = item;
    const skin = generateSkin({ ...options, seed: golden.seed });
    assert.equal(createHash('sha256').update(skin.rgba).digest('hex'), hash, JSON.stringify(options));
  }
});

test('faces are painted and everything else stays see-through', () => {
  for (const [name, layout] of Object.entries(SKIN_LAYOUTS)) {
    for (const coat of SKIN_COATS) {
      const skin = generateSkin({ layout: name, coat, colour: '#7a8a5a', seed: 3 });
      assert.equal(skin.width, layout.width);
      assert.equal(skin.height, layout.height);
      const inside = new Uint8Array(layout.width * layout.height);
      for (const box of layout.boxes) {
        for (const f of skinFaces(box)) {
          for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) inside[y * layout.width + x] = 1;
        }
      }
      if (!layout.boxes.length) inside.fill(1); // boat sheets: an even coat all over
      for (let i = 0; i < inside.length; i++) {
        const alpha = skin.rgba[i * 4 + 3];
        if (inside[i]) assert.ok(alpha >= 200, `${name}/${coat}: face pixel ${i} not painted`);
        else assert.equal(alpha, 0, `${name}/${coat}: pixel ${i} outside every face`);
      }
      assert.deepEqual([...skin.rgba], [...generateSkin({ layout: name, coat, colour: '#7a8a5a', seed: 3 }).rgba]);
    }
  }
});

test('the named worn, villager and boat layouts have their sizes and coats (U10, U12)', () => {
  const expect = {
    armor_layer_1: [64, 32, 'metal'], armor_layer_2: [64, 32, 'metal'], horse_armor_layer: [64, 64, 'metal'],
    wolf_armor_layer: [64, 32, 'metal'], villager_robe: [64, 64, 'cloth'], boat_layer: [128, 64, 'planks'], chest_boat_layer: [128, 128, 'planks'],
  };
  for (const [layout, [width, height, coat]] of Object.entries(expect)) {
    const skin = generateSkin({ layout, colour: '#9aa0a8' });
    assert.deepEqual([skin.width, skin.height, skin.recipe.coat], [width, height, coat], layout);
  }
  // The villager body and coat sit where MSM's layout puts their fronts.
  const robe = generateSkin({ layout: 'villager_robe', colour: '#6a4a8a' });
  assert.ok(robe.rgba[(26 * 64 + 22) * 4 + 3] > 0 && robe.rgba[(44 * 64 + 6) * 4 + 3] > 0);
});

test('an even coat fills a whole sheet of any size', () => {
  const skin = generateSkin({ width: 40, height: 24, coat: 'scales', colour: '#3a8a5a' });
  assert.equal(skin.rgba.length, 40 * 24 * 4);
  for (let i = 3; i < skin.rgba.length; i += 4) assert.ok(skin.rgba[i] > 0);
});

test('the coat agrees across a fold between faces', () => {
  // The east face's left column meets the back face's right column when the box is folded;
  // they are far apart on the sheet, so this checks the 3D painting.
  const box = { u: 0, v: 0, w: 8, h: 12, d: 6 };
  for (const coat of ['fur', 'smooth', 'stone']) {
    let fold = 0;
    let inside = 0;
    let n = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const skin = generateSkin({ boxes: [box], width: 32, height: 32, coat, colour: '#8a6a4a', seed });
      const lab = toLab(skin);
      const L = (x, y) => lab.lab[(y * 32 + x) * 3];
      const faces = Object.fromEntries(skinFaces(box).map((f) => [f.face, f]));
      const { east, back } = faces;
      for (let j = 0; j < box.h; j++) {
        fold += Math.abs(L(east.x, east.y + j) - L(back.x + back.w - 1, back.y + j));
        inside += Math.abs(L(back.x + 2, back.y + j) - L(back.x + 3, back.y + j));
        n += 1;
      }
    }
    assert.ok(fold / n <= (inside / n) * 1.6 + 0.01, `${coat}: fold ${(fold / n).toFixed(3)} vs inside ${(inside / n).toFixed(3)}`);
  }
});

test('skin layouts place every face inside the sheet', () => {
  for (const layout of Object.values(SKIN_LAYOUTS)) {
    for (const box of layout.boxes) {
      for (const f of skinFaces(box)) {
        assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= layout.width && f.y + f.h <= layout.height, JSON.stringify(f));
      }
    }
  }
});

test('an optional face goes on the head front: eyes, and a mouth or a snout', () => {
  for (const [layout, kind] of [['humanoid', 'mouth'], ['quadruped', 'snout']]) {
    const plain = generateSkin({ layout, colour: '#c8a080', seed: 2 });
    const faced = generateSkin({ layout, colour: '#c8a080', seed: 2, face: true, eyeColour: '#c03030' });
    assert.equal(plain.recipe.face, null);
    assert.equal(faced.recipe.face, kind);
    const head = SKIN_LAYOUTS[layout].boxes.find((box) => box.name === 'head');
    const front = skinFaces(head).find((f) => f.face === 'front');
    let changed = 0;
    let pupils = 0;
    for (let i = 0; i < plain.rgba.length; i += 4) {
      const px = (i / 4) % plain.width;
      const py = Math.floor(i / 4 / plain.width);
      const differs = [0, 1, 2, 3].some((k) => plain.rgba[i + k] !== faced.rgba[i + k]);
      if (!differs) continue;
      changed += 1;
      assert.ok(px >= front.x && py >= front.y && px < front.x + front.w && py < front.y + front.h, `${layout}: face pixel outside the head front`);
      if (faced.rgba[i] === 0xc0 && faced.rgba[i + 1] === 0x30 && faced.rgba[i + 2] === 0x30) pupils += 1;
    }
    assert.ok(changed >= 5, `${layout}: ${changed}`);
    assert.equal(pupils, 2, `${layout}: two pupils in the eye colour`);
  }
});
