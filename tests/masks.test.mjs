/* U11: masks in fixed greys, pot pictures and glider wings. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BANNER_SHAPES, MASK_TARGETS, PATTERN_MASK_GREY, POT_PICTURES, SKIN_LAYOUTS, TRIM_KEY_GREYS, TRIM_STYLES, generateMask, skinFaces } from '../core/index.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const golden = JSON.parse(readFileSync(join(root, 'core/mask-golden.json'), 'utf8'));
const hex = (rgba, i) => `#${[0, 1, 2].map((k) => rgba[i * 4 + k].toString(16).padStart(2, '0')).join('')}`;

test('mask goldens stay pinned', () => {
  for (const item of golden.cases) {
    const { hash, ...options } = item;
    assert.equal(createHash('sha256').update(generateMask({ ...options, seed: golden.seed }).rgba).digest('hex'), hash, JSON.stringify(options));
  }
});

test('banner and shield patterns are one grey on clear, inside the cloth or plate only', () => {
  const regions = { banner_pattern: [[1, 1, 20, 40], [22, 1, 20, 40]], shield_pattern: [[1, 1, 12, 22]] };
  for (const [target, rects] of Object.entries(regions)) {
    for (const shape of BANNER_SHAPES) {
      const mask = generateMask({ target, shape });
      assert.deepEqual([mask.width, mask.height], [64, 64]);
      let drawn = 0;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const i = y * 64 + x;
        if (!mask.rgba[i * 4 + 3]) continue;
        drawn += 1;
        assert.equal(hex(mask.rgba, i), PATTERN_MASK_GREY, `${target}/${shape}`);
        assert.ok(rects.some(([rx, ry, rw, rh]) => x >= rx && y >= ry && x < rx + rw && y < ry + rh), `${target}/${shape} outside at ${x},${y}`);
      }
      assert.ok(drawn >= 20, `${target}/${shape}: ${drawn}`);
    }
  }
  assert.equal(hex(generateMask({ target: 'banner_pattern', grey: '#ffffff' }).rgba, 22 * 64 + 10), '#ffffff');
});

test('trim layers use only the trim key greys, on the worn armour faces', () => {
  for (const [target, layout] of [['trim_layer_1', 'armor_layer_1'], ['trim_layer_2', 'armor_layer_2']]) {
    const faces = SKIN_LAYOUTS[layout].boxes.flatMap(skinFaces);
    for (const shape of TRIM_STYLES) {
      const mask = generateMask({ target, shape });
      assert.deepEqual([mask.width, mask.height], [64, 32]);
      let drawn = 0;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
        const i = y * 64 + x;
        if (!mask.rgba[i * 4 + 3]) continue;
        drawn += 1;
        assert.ok(TRIM_KEY_GREYS.includes(hex(mask.rgba, i)), `${target}/${shape}: ${hex(mask.rgba, i)}`);
        assert.ok(faces.some((f) => x >= f.x && y >= f.y && x < f.x + f.w && y < f.y + f.h), `${target}/${shape} outside a face`);
      }
      assert.ok(drawn >= 20, `${target}/${shape}`);
    }
  }
});

test('pot pictures and glider wings draw, deterministically', () => {
  for (const shape of POT_PICTURES) {
    const pot = generateMask({ target: 'pot_pattern', shape, colour: '#b06a48' });
    assert.deepEqual([pot.width, pot.height], [16, 16]);
    assert.deepEqual([...pot.rgba], [...generateMask({ target: 'pot_pattern', shape, colour: '#b06a48' }).rgba]);
  }
  const wings = generateMask({ target: 'glider_wings', colour: '#8a6ab0' });
  assert.deepEqual([wings.width, wings.height], [64, 32]);
  assert.ok(wings.rgba[(5 * 64 + 26) * 4 + 3] > 0, 'the wing front at (24, 2) is painted');
  assert.equal(wings.rgba[3], 0);
  assert.deepEqual(Object.keys(MASK_TARGETS).sort(), ['banner_pattern', 'glider_wings', 'pot_pattern', 'shield_pattern', 'trim_layer_1', 'trim_layer_2']);
});
