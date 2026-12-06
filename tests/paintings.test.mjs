/* U16: framed paintings and the community game pictures. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAME_PICTURE_SHAPES, PAINTING_SCENES, generate } from '../core/index.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const golden = JSON.parse(readFileSync(join(root, 'core/painting-golden.json'), 'utf8'));

test('painting and game picture goldens stay pinned', () => {
  for (const item of golden.cases) {
    const { hash, ...options } = item;
    assert.equal(createHash('sha256').update(generate({ ...options, seed: golden.seed }).rgba).digest('hex'), hash, JSON.stringify(options));
  }
});

test('paintings come in 16-pixel steps, opaque, framed, and differ by scene and seed', () => {
  for (const scene of PAINTING_SCENES) {
    for (const [w, h] of [[16, 16], [32, 16], [64, 48]]) {
      const p = generate({ kind: 'painting', scene, width: w, height: h, seed: 3 });
      assert.deepEqual([p.width, p.height], [w, h]);
      for (let i = 3; i < p.rgba.length; i += 4) assert.equal(p.rgba[i], 255);
      const px = (x, y) => [...p.rgba.slice((y * w + x) * 4, (y * w + x) * 4 + 3)].join();
      assert.equal(px(0, 0), px(w - 1, 0), `${scene}: the frame's top corners`);
      assert.deepEqual([...p.rgba], [...generate({ kind: 'painting', scene, width: w, height: h, seed: 3 }).rgba]);
    }
  }
  assert.equal(generate({ kind: 'painting', width: 40, height: 7 }).width, 48);
  assert.equal(generate({ kind: 'painting', width: 40, height: 7 }).height, 16);
  const a = generate({ kind: 'painting', scene: 'sea', seed: 1 }).rgba;
  assert.notDeepEqual([...a], [...generate({ kind: 'painting', scene: 'sea', seed: 2 }).rgba]);
  assert.notDeepEqual([...a], [...generate({ kind: 'painting', scene: 'night', seed: 1 }).rgba]);
  const palette = ['#1b2a3a', '#2f5d62', '#5e8b7e', '#a7c4bc', '#dfeeea'];
  const own = generate({ kind: 'painting', palette, width: 32, height: 16 });
  for (let y = 1; y < 15; y++) for (let x = 1; x < 31; x++) {
    const hex = `#${[0, 1, 2].map((k) => own.rgba[(y * 32 + x) * 4 + k].toString(16).padStart(2, '0')).join('')}`;
    assert.ok(palette.includes(hex), hex);
  }
});

test('the game pictures are items with a clear border and one outline', () => {
  assert.deepEqual(GAME_PICTURE_SHAPES, ['heart', 'beacon', 'generator', 'card']);
  for (const shape of GAME_PICTURE_SHAPES) {
    const item = generate({ kind: 'item', shape, seed: 2 });
    const a = (x, y) => (x < 0 || y < 0 || x > 15 || y > 15 ? 0 : item.rgba[(y * 16 + x) * 4 + 3]);
    const rim = new Set();
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (!a(x, y)) continue;
      assert.ok(x > 0 && y > 0 && x < 15 && y < 15, `${shape} border`);
      if (!a(x - 1, y) || !a(x + 1, y) || !a(x, y - 1) || !a(x, y + 1)) rim.add([0, 1, 2].map((k) => item.rgba[(y * 16 + x) * 4 + k]).join());
    }
    assert.equal(rim.size, 1, `${shape} outline`);
  }
});
