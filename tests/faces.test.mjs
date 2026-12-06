/* U14: shaped faces drawn from a material's own ramp. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FACE_VARIANTS, generate } from '../core/index.js';

const alphaCount = (image, test) => { let n = 0; for (let i = 3; i < image.rgba.length; i += 4) if (test(image.rgba[i])) n += 1; return n; };

test('every shaped face draws, deterministically, and records its variant', () => {
  for (const variant of FACE_VARIANTS) {
    for (const materialId of ['stone', 'oak_planks', 'oak_log', 'obsidian']) {
      const a = generate({ recipe: { materialId }, variant, seed: 4 });
      assert.equal(a.recipe.variant, variant);
      assert.deepEqual([...a.rgba], [...generate({ recipe: { materialId }, variant, seed: 4 }).rgba], `${variant}/${materialId}`);
      assert.notDeepEqual([...a.rgba], [...generate({ recipe: { materialId }, seed: 4 }).rgba], `${variant}/${materialId} differs from the plain face`);
    }
  }
  assert.equal(generate({ recipe: { materialId: 'stone' }, variant: 'nonsense' }).recipe.variant, null);
});

test('doors have see-through windows, trapdoors holes, the rest is solid', () => {
  const opts = { recipe: { materialId: 'oak_planks' }, seed: 2 };
  assert.ok(alphaCount(generate({ ...opts, variant: 'door_top' }), (a) => a === 0) >= 16);
  assert.equal(alphaCount(generate({ ...opts, variant: 'door_bottom' }), (a) => a === 0), 0);
  assert.ok(alphaCount(generate({ ...opts, variant: 'trapdoor' }), (a) => a === 0) >= 16);
  for (const variant of ['polished', 'pillar_side', 'pillar_top', 'stripped_side', 'stripped_top', 'block_front', 'portal_frame']) {
    assert.equal(alphaCount(generate({ ...opts, variant }), (a) => a < 255), 0, variant);
  }
});

test('shaped faces follow a tint and a palette', () => {
  const palette = ['#101820', '#30485a', '#6a8ca0', '#c8dce6'];
  const face = generate({ recipe: { materialId: 'stone' }, variant: 'pillar_side', palette });
  const allowed = new Set(palette);
  for (let i = 0; i < face.rgba.length; i += 4) {
    allowed.has(`#${[0, 1, 2].map((k) => face.rgba[i + k].toString(16).padStart(2, '0')).join('')}`) || assert.fail('colour outside the palette');
  }
});

test('a portal is see-through, animates as a strip of frames, and each frame tiles', () => {
  const strip = generate({ recipe: { materialId: 'obsidian' }, tint: '#8a3ad0', variant: 'portal', frames: 8, size: 16, seed: 3 });
  assert.equal(strip.width, 16);
  assert.equal(strip.height, 128);
  assert.ok(alphaCount(strip, (a) => a < 255) > 500);
  const frame = (k) => strip.rgba.slice(k * 1024, (k + 1) * 1024);
  assert.notDeepEqual([...frame(0)], [...frame(1)]);
  const single = generate({ recipe: { materialId: 'obsidian' }, tint: '#8a3ad0', variant: 'portal', seed: 3 });
  assert.equal(single.height, 16);
});

test('a lit front glows in the accent asked for', () => {
  const plain = generate({ recipe: { materialId: 'cobblestone' }, variant: 'block_front', seed: 1 });
  const lit = generate({ recipe: { materialId: 'cobblestone' }, variant: 'block_front_lit', accent: '#f0a030', seed: 1 });
  const at = (img) => [...img.rgba.slice((11 * 16 + 7) * 4, (11 * 16 + 7) * 4 + 3)];
  const [r, g, b] = at(lit);
  assert.ok(r > g && g > b && r > 150, `glow ${[r, g, b]}`);
  assert.notDeepEqual(at(plain), at(lit));
});

test('bed, cake and sign faces keep see-through space where the shape does not fill the block', () => {
  const clear = (variant, materialId) => alphaCount(generate({ recipe: { materialId }, variant, seed: 3 }), (a) => a === 0);
  assert.ok(clear('bed_side', 'wool_red') >= 7 * 16, 'the bed stands nine pixels high');
  assert.ok(clear('cake_side', 'terracotta') >= 8 * 16 && clear('cake_inner', 'terracotta') >= 8 * 16, 'the cake is half a block high');
  assert.equal(clear('sign_post', 'oak_planks'), 14 * 16, 'the post is two pixels wide');
  for (const variant of ['bed_top', 'bed_foot', 'cake_top', 'cake_bottom', 'sign_board', 'worktable_front', 'barrel_front']) {
    assert.equal(clear(variant, 'oak_planks'), 0, variant);
  }
});
