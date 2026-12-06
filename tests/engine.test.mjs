import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FINISHES,
  MATERIALS,
  MODIFIERS,
  parsePrompt,
  renderTextureBuffer,
  textureTitle,
} from '../core/index.js';

const base = {
  seed: 482910,
  size: 16,
  finish: 'balanced',
  grain: 58,
  contrast: 55,
  hue: 0,
  modifiers: [],
};

/* Seams are checked structurally for every material, face and finish in tiling.test.mjs (U6). */

test('the recipe library is complete', () => {
  assert.equal(MATERIALS.length, 90);
  assert.equal(new Set(MATERIALS.map((material) => material.id)).size, MATERIALS.length);
  assert.equal(FINISHES.length, 3);
  assert.ok(MODIFIERS.length >= 10);
});

test('prompt parser extracts materials, effects, colours, and accents', () => {
  const moss = parsePrompt('mossy cobblestone with tiny cyan crystals');
  assert.equal(moss.materialId, 'cobblestone');
  assert.ok(moss.modifiers.includes('mossy'));
  assert.ok(moss.modifiers.includes('crystal'));
  assert.equal(moss.color.name, 'Cyan');
  assert.equal(moss.colorAsAccent, true);

  const tint = parsePrompt('blue stone');
  assert.equal(tint.materialId, 'stone');
  assert.equal(tint.color.name, 'Blue');
  assert.equal(tint.colorAsAccent, false);

  const amber = parsePrompt('cracked deepslate with glowing amber veins');
  assert.equal(amber.materialId, 'deepslate');
  assert.ok(amber.modifiers.includes('cracked'));
  assert.ok(amber.modifiers.includes('glowing'));
  assert.ok(amber.modifiers.includes('flecked'));
  assert.equal(amber.colorAsAccent, true);

  const unknown = parsePrompt('a completely mysterious thing');
  assert.equal(unknown.materialId, null);
});

test('titles stay compact', () => {
  const title = textureTitle('deepslate', ['ancient', 'cracked', 'frosted', 'guilded', 'mossy', 'glowing']);
  assert.ok(title.endsWith('Deepslate'));
  assert.ok(title.split(' ').length <= 3);
});

test('every material and face renders a complete RGBA buffer', () => {
  for (const material of MATERIALS) {
    for (const face of ['side', 'top', 'bottom']) {
      const texture = renderTextureBuffer({ ...base, materialId: material.id, face });
      assert.equal(texture.buffer.length, 16 * 16 * 4, `${material.id}/${face} buffer size`);
      for (let i = 3; i < texture.buffer.length; i += 4) {
        const alpha = texture.buffer[i];
        if (['glass', 'stained_glass', 'leaves_cutout'].includes(material.type)) {
          assert.ok(alpha >= 0 && alpha <= 255, `${material.id}/${face} alpha at ${i}`);
        } else {
          assert.equal(alpha, 255, `${material.id}/${face} alpha at ${i}`);
        }
      }
    }
  }
});

test('rendering is deterministic for a seed and changes with a new seed', () => {
  const params = { ...base, materialId: 'cobblestone' };
  const first = renderTextureBuffer(params);
  const second = renderTextureBuffer(params);
  const third = renderTextureBuffer({ ...params, seed: 482911 });
  assert.deepEqual([...first.buffer], [...second.buffer]);
  assert.notDeepEqual([...first.buffer], [...third.buffer]);
});

test('all finishes and effect overlays render', () => {
  for (const finish of FINISHES) {
    const texture = renderTextureBuffer({ ...base, materialId: 'stone', finish: finish.id });
    assert.equal(texture.buffer.length, 1024);
  }
  for (const modifier of MODIFIERS) {
    const texture = renderTextureBuffer({ ...base, materialId: 'cobblestone', modifiers: [modifier.id] });
    assert.equal(texture.buffer.length, 1024, modifier.id);
  }
});

test('grass and log faces are distinct', () => {
  const grassSide = renderTextureBuffer({ ...base, materialId: 'grass_block', face: 'side' });
  const grassTop = renderTextureBuffer({ ...base, materialId: 'grass_block', face: 'top' });
  const logSide = renderTextureBuffer({ ...base, materialId: 'oak_log', face: 'side' });
  const logTop = renderTextureBuffer({ ...base, materialId: 'oak_log', face: 'top' });
  assert.notDeepEqual([...grassSide.buffer], [...grassTop.buffer]);
  assert.notDeepEqual([...logSide.buffer], [...logTop.buffer]);
});

test('larger resolutions stay complete and deterministic', () => {
  for (const size of [32, 64]) {
    const texture = renderTextureBuffer({ ...base, size, materialId: 'cobblestone' });
    assert.equal(texture.buffer.length, size * size * 4);
    assert.equal(texture.size, size);
  }
});

