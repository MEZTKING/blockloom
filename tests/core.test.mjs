import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ENGINE_VERSION,
  MATERIAL_GROUPS,
  MATERIALS,
  generate,
  generateSet,
  getMaterial,
  listMaterials,
  listModifiers,
  parsePrompt,
  textureTitle,
} from '../core/index.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

test('core API returns deterministic RGBA and a resolved recipe', () => {
  const first = generate({
    prompt: 'mossy cobblestone with tiny cyan crystals',
    seed: 123,
    size: 16,
    face: 'side',
    finish: 'balanced',
  });
  const second = generate({
    prompt: 'mossy cobblestone with tiny cyan crystals',
    seed: 123,
    size: 16,
    face: 'side',
    finish: 'balanced',
  });
  assert.equal(first.width, 16);
  assert.equal(first.height, 16);
  assert.ok(first.rgba instanceof Uint8ClampedArray);
  assert.equal(first.rgba.length, 16 * 16 * 4);
  assert.equal(first.version, ENGINE_VERSION);
  assert.equal(first.recipe.materialId, 'cobblestone');
  assert.deepEqual([...first.rgba], [...second.rgba]);
});

test('explicit recipes and prompt recipes resolve the same way', () => {
  const recipe = listMaterials().find((material) => material.id === 'oxidized_copper');
  const byRecipe = generate({ recipe, seed: 4, size: 16, face: 'side' });
  const byPrompt = generate({ prompt: 'oxidized copper block', seed: 4, size: 16, face: 'side' });
  assert.equal(byRecipe.recipe.materialId, 'oxidized_copper');
  assert.equal(byPrompt.recipe.materialId, 'oxidized_copper');
  assert.deepEqual([...byRecipe.rgba], [...byPrompt.rgba]);
});

test('new families are present and parseable', () => {
  assert.equal(MATERIALS.length, 96);
  assert.ok(MATERIAL_GROUPS.includes('Glass'));
  assert.ok(MATERIAL_GROUPS.includes('Wool'));
  assert.ok(MATERIAL_GROUPS.includes('Concrete'));
  assert.ok(MATERIAL_GROUPS.includes('Metal'));
  assert.equal(parsePrompt('red stained glass').materialId, 'stained_glass_red');
  assert.equal(parsePrompt('blue concrete').materialId, 'concrete_blue');
  assert.equal(parsePrompt('weathered copper').materialId, 'weathered_copper');
  assert.equal(parsePrompt('cutout leaves').materialId, 'leaves_cutout');
  assert.equal(getMaterial('leaves_cutout').type, 'leaves_cutout');
  assert.equal(listModifiers().length, 11);
  assert.match(textureTitle('leaves_cutout', []), /Cutout Leaves/);
});

test('transparent families emit alpha and opaque families stay opaque', () => {
  for (const id of ['glass', 'stained_glass_blue', 'leaves_cutout']) {
    const result = generate({ recipe: id, seed: 1, size: 16, face: 'side' });
    const alpha = new Set();
    for (let i = 3; i < result.rgba.length; i += 4) alpha.add(result.rgba[i]);
    assert.ok([...alpha].some((value) => value < 255), `${id} should contain transparency`);
  }
  const opaque = generate({ recipe: 'bricks', seed: 1, size: 16, face: 'side' });
  for (let i = 3; i < opaque.rgba.length; i += 4) assert.equal(opaque.rgba[i], 255);
});

test('core modules contain no DOM, canvas, network, or randomness', () => {
  for (const file of ['engine.js', 'data.js', 'items.js', 'itemthemes.js', 'themes.js', 'index.js']) {
    const source = readFileSync(join(root, 'core', file), 'utf8');
    assert.doesNotMatch(source, /\bdocument\.|\bwindow\.|HTMLCanvasElement|\bfetch\s*\(/, file);
    assert.doesNotMatch(source, /Math\.random|Date\.now/, file);
  }
});

test('generateSet returns side, top, and bottom from one recipe', () => {
  const set = generateSet({ prompt: 'cutout leaves', seed: 11, size: 16 });
  assert.equal(set.version, ENGINE_VERSION);
  assert.equal(set.recipe.materialId, 'leaves_cutout');
  assert.deepEqual(Object.keys(set.faces), ['side', 'top', 'bottom']);
  for (const face of ['side', 'top', 'bottom']) {
    const single = generate({ recipe: set.recipe, seed: 11, size: 16, face });
    assert.deepEqual([...set.faces[face].rgba], [...single.rgba]);
  }
});

test('a tint colours the ramp instead of turning it black (U1)', async () => {
  const { tintError, valueCheck } = await import('./quality.mjs');
  for (const [hex, rgb] of [['#4b8fe8', [0x4b, 0x8f, 0xe8]], ['#c41c34', [0xc4, 0x1c, 0x34]]]) {
    for (const materialId of ['stone', 'oak_planks', 'sand']) {
      const texture = generate({ recipe: { materialId }, tint: hex, seed: 5, size: 16 });
      let dark = 0;
      for (let i = 0; i < texture.rgba.length; i += 4) {
        if (texture.rgba[i] + texture.rgba[i + 1] + texture.rgba[i + 2] < 30) dark += 1;
      }
      assert.ok(dark < 16, `${materialId} ${hex}: ${dark} black pixels`);
      assert.ok(tintError(texture, rgb) < 12, `${materialId} ${hex} hue error`);
      assert.ok(valueCheck(texture).spread > 0.05, `${materialId} ${hex} flat`);
    }
  }
});

function meanLab(image, rows = [0, image.height]) {
  return import('./quality.mjs').then(({ toLab }) => {
    const lab = toLab(image);
    let L = 0, a = 0, b = 0, chroma = 0, n = 0;
    for (let y = rows[0]; y < rows[1]; y++) {
      for (let x = 0; x < image.width; x++) {
        const i = y * image.width + x;
        if (!lab.opaque[i]) continue;
        L += lab.lab[i * 3]; a += lab.lab[i * 3 + 1]; b += lab.lab[i * 3 + 2];
        chroma += Math.hypot(lab.lab[i * 3 + 1], lab.lab[i * 3 + 2]);
        n += 1;
      }
    }
    return { L: L / n, a: a / n, b: b / n, chroma: chroma / n, hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
  });
}

test('a grey tint darkens or lightens without adding colour (U5)', async () => {
  for (const materialId of ['stone', 'wool', 'sand', 'oak_planks', 'deepslate']) {
    const own = await meanLab(generate({ recipe: { materialId }, seed: 4 }));
    for (const light of [-0.25, 0.2]) {
      const grey = await meanLab(generate({ recipe: { materialId, promptColor: { hue: 200, sat: 0.05, light } }, seed: 4 }));
      assert.ok(grey.chroma <= own.chroma + 0.012, `${materialId} ${light}: chroma ${grey.chroma} over ${own.chroma}`);
      if (light > 0 && own.L > 0.8) continue; // already near white: nothing left to lighten
      assert.ok(light < 0 ? grey.L < own.L - 0.05 : grey.L > own.L + 0.03, `${materialId} ${light}: lightness ${grey.L} vs ${own.L}`);
    }
  }
});

test('a tinted grass side colours the grass like the top and leaves the dirt alone', async () => {
  const { oklabHue } = await import('./quality.mjs');
  for (const tint of ['#c41c34', '#8fd3ff', '#de9420']) {
    const set = generateSet({ recipe: { materialId: 'grass_block' }, tint, seed: 6, size: 16 });
    const plain = generateSet({ recipe: { materialId: 'grass_block' }, seed: 6, size: 16 });
    const fringe = await meanLab(set.faces.side, [0, 3]);
    const top = await meanLab(set.faces.top);
    const soil = await meanLab(set.faces.side, [12, 16]);
    const plainSoil = await meanLab(plain.faces.side, [12, 16]);
    const asked = oklabHue([1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16)));
    const turn = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
    assert.ok(turn(fringe.hue, asked) < 15, `${tint}: grass fringe hue ${fringe.hue} vs ${asked}`);
    assert.ok(turn(fringe.hue, top.hue) < 12, `${tint}: fringe ${fringe.hue} vs top ${top.hue}`);
    assert.ok(turn(soil.hue, plainSoil.hue) < 4, `${tint}: soil hue moved ${soil.hue} vs ${plainSoil.hue}`);
  }
});

test('deepslate ores exist for every ore and their veins stand out in any tint (U3)', async () => {
  const { toLab } = await import('./quality.mjs');
  const ores = listMaterials().filter((material) => material.type === 'ore' && !material.host);
  for (const ore of ores) {
    const deep = listMaterials().find((material) => material.id === `deepslate_${ore.id}`);
    assert.ok(deep, `deepslate_${ore.id}`);
    assert.equal(deep.ore, ore.ore);
    assert.equal(parsePrompt(`deepslate ${ore.ore} ore`).materialId, deep.id);
    for (const tint of [undefined, '#8fd3ff', '#c41c34']) {
      const plain = toLab(generate({ recipe: { materialId: 'deepslate' }, seed: 9, ...(tint ? { tint } : {}) }));
      const image = toLab(generate({ recipe: { materialId: deep.id }, seed: 9, ...(tint ? { tint } : {}) }));
      // The pixels the ore changed: the strongest of them must differ clearly from the rock.
      let strongest = 0;
      for (let i = 0; i < 256; i++) {
        const d = Math.hypot(...[0, 1, 2].map((k) => image.lab[i * 3 + k] - plain.lab[i * 3 + k]));
        strongest = Math.max(strongest, d);
      }
      assert.ok(strongest > 0.25, `${deep.id} ${tint}: vein contrast ${strongest.toFixed(3)}`);
    }
  }
});

test('a palette option becomes the ramp the renderers draw with (U2)', () => {
  const palette = ['#1b2a3a', '#2f5d62', '#5e8b7e', '#a7c4bc', '#dfeeea'];
  const allowed = new Set(palette);
  for (const materialId of ['stone', 'dirt', 'sand', 'oak_log', 'copper_block', 'leaves_cutout']) {
    const texture = generate({ recipe: { materialId }, palette, seed: 3 });
    assert.deepEqual(texture.recipe.palette, palette);
    const used = new Set();
    for (let i = 0; i < texture.rgba.length; i += 4) {
      if (texture.rgba[i + 3] === 0) continue;
      used.add(`#${[0, 1, 2].map((k) => texture.rgba[i + k].toString(16).padStart(2, '0')).join('')}`);
    }
    for (const hex of used) assert.ok(allowed.has(hex), `${materialId} drew ${hex} outside the palette`);
    assert.ok(used.size >= 3, `${materialId} used ${used.size} of the palette`);
  }
  // Too short, too long or malformed palettes are ignored.
  for (const bad of [['#000000'], Array(9).fill('#123456'), ['#123456', 'red']]) {
    assert.equal(generate({ recipe: { materialId: 'stone' }, palette: bad }).recipe.palette, null);
  }
});

test('depth, dither and clutter override the finish one by one (U4)', () => {
  const base = { recipe: { materialId: 'stone' }, seed: 8, finish: 'balanced' };
  const plain = generate(base).rgba;
  // The balanced finish's own values change nothing.
  assert.deepEqual([...generate({ ...base, depth: 1, dither: 1, clutter: 1 }).rgba], [...plain]);
  for (const part of ['depth', 'dither', 'clutter']) {
    const moved = generate({ ...base, [part]: 2.2 });
    assert.equal(moved.recipe[part], 2.2);
    assert.notDeepEqual([...moved.rgba], [...plain], part);
  }
  assert.equal(generate({ ...base, depth: 9 }).recipe.depth, 3);
  assert.equal(generate(base).recipe.depth, null);
});

test('MSM acceptance numbers: tinted log side, cut-out leaves, deepslate veins (U18, U20, U3)', async () => {
  const { colourCount, valueCheck, toLab } = await import('./quality.mjs');
  const finishes = ['rugged', 'balanced', 'smooth'];
  for (let seed = 1; seed <= 4; seed++) {
    for (const finish of finishes) {
      const log = generate({ recipe: { materialId: 'oak_log' }, tint: '#8fd3ff', seed, finish });
      assert.ok(colourCount(log) >= 5, `oak_log Frost ${seed}/${finish}: ${colourCount(log)} colours`);
      assert.ok(valueCheck(log).spread >= 0.09, `oak_log Frost ${seed}/${finish}: spread`);
      const leaves = toLab(generate({ recipe: { materialId: 'leaves_cutout' }, seed, finish }));
      assert.ok(leaves.opaqueCount / 256 >= 0.6, `leaves_cutout ${seed}/${finish}: ${leaves.opaqueCount} opaque`);
    }
  }
  for (const material of listMaterials().filter((item) => item.host === 'deepslate')) {
    for (const tint of [undefined, '#c41c34', '#8fd3ff', '#4c8a2c', '#de9420']) {
      for (let seed = 1; seed <= 4; seed++) {
        const options = { seed, ...(tint ? { tint } : {}) };
        const ore = toLab(generate({ ...options, recipe: { materialId: material.id } }));
        const rock = toLab(generate({ ...options, recipe: { materialId: 'deepslate' } }));
        let body = 0;
        for (let i = 0; i < 256; i++) body += rock.lab[i * 3];
        body /= 256;
        let strongest = 0;
        for (let i = 0; i < 256; i++) {
          if (Math.abs(ore.lab[i * 3] - rock.lab[i * 3]) > 1e-9) strongest = Math.max(strongest, Math.abs(ore.lab[i * 3] - body));
        }
        assert.ok(strongest >= 0.15, `${material.id} ${tint} ${seed}: vein lightness ${strongest.toFixed(3)}`);
      }
    }
  }
});

test('every material says whether it tiles (U6)', () => {
  for (const material of listMaterials()) assert.ok(['both', 'horizontal'].includes(material.tiles), material.id);
  assert.equal(listMaterials().find((material) => material.id === 'grass_block').tiles, 'horizontal');
});

test('tintStrength blends a tint back towards the material (U21)', async () => {
  const { tintError } = await import('./quality.mjs');
  const frost = [0x8f, 0xd3, 0xff];
  const at = (tintStrength) => generate({ recipe: { materialId: 'sand' }, tint: '#8fd3ff', seed: 2, ...(tintStrength === undefined ? {} : { tintStrength }) });
  assert.deepEqual([...at(1).rgba], [...at().rgba], 'strength 1 is the full tint');
  assert.deepEqual([...at(0).rgba], [...generate({ recipe: { materialId: 'sand' }, seed: 2 }).rgba], 'strength 0 is the material');
  assert.ok(tintError(at(1), frost) < tintError(at(0.6), frost));
  assert.ok(tintError(at(0.6), frost) < tintError(at(0.2), frost));
  assert.equal(at(0.6).recipe.tintStrength, 0.6);
  assert.equal(at(7).recipe.tintStrength, 1);
});
