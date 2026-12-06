/* U15: effect icons (18 x 18) and particles (8 x 8, frames). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICON_SHAPES, PARTICLE_SHAPES, generate, generateIcon, generateParticle } from '../core/index.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const golden = JSON.parse(readFileSync(join(root, 'core/icon-golden.json'), 'utf8'));

test('icon and particle goldens stay pinned', () => {
  for (const item of golden.cases) {
    const { hash, ...options } = item;
    const image = generate({ ...options, seed: golden.seed });
    assert.equal(createHash('sha256').update(image.rgba).digest('hex'), hash, JSON.stringify(options));
  }
});

test('effect icons are 18 x 18 with a clear border and a closed dark outline', () => {
  assert.deepEqual(ICON_SHAPES, ['drop', 'heart', 'star', 'flame', 'swirl']);
  for (const shape of ICON_SHAPES) {
    for (const colour of [undefined, '#3a8fd0', '#e0e0e0']) {
      const icon = generateIcon({ shape, colour });
      assert.deepEqual([icon.width, icon.height, icon.rgba.length], [18, 18, 18 * 18 * 4]);
      const a = (x, y) => (x < 0 || y < 0 || x > 17 || y > 17 ? 0 : icon.rgba[(y * 18 + x) * 4 + 3]);
      let seen = 0;
      const rim = new Set();
      for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
        if (!a(x, y)) continue;
        seen += 1;
        assert.ok(x > 0 && y > 0 && x < 17 && y < 17, `${shape}: touches the border`);
        if (!a(x - 1, y) || !a(x + 1, y) || !a(x, y - 1) || !a(x, y + 1)) rim.add([0, 1, 2].map((k) => icon.rgba[(y * 18 + x) * 4 + k]).join());
      }
      assert.ok(seen >= 60, `${shape}: ${seen}`);
      assert.equal(rim.size, 1, `${shape}: the outline is one colour`);
    }
  }
});

test('particles are 8 x 8 frames in a strip, four by default, and they change', () => {
  assert.deepEqual(PARTICLE_SHAPES, ['spark', 'orb', 'puff', 'leaf']);
  for (const shape of PARTICLE_SHAPES) {
    const p = generateParticle({ shape });
    assert.deepEqual([p.width, p.height, p.frames], [8, 32, 4]);
    const frames = [0, 1, 2, 3].map((k) => [...p.rgba.slice(k * 256, (k + 1) * 256)].join());
    assert.ok(new Set(frames).size >= 3, `${shape}: frames barely change`);
    for (const frame of frames) assert.ok(frame.split(',').some((v, i) => i % 4 === 3 && Number(v) > 0), `${shape}: an empty frame`);
    assert.equal(generateParticle({ shape, frames: 6 }).height, 48);
  }
  assert.equal(generate({ kind: 'particle', shape: 'orb', tint: '#c41c34' }).recipe.colour, '#c41c34');
  assert.equal(generate({ kind: 'icon', shape: 'star' }).width, 18);
});
