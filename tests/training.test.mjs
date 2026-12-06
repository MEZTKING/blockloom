/* The training system, on tiny synthetic pictures drawn here (never real ones). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TRAINED_ITEMS, generate, learnItemModel, modelHash } from '../core/index.js';
import { rgbToOklab } from '../core/learn.js';
import { encodePng } from '../server/png.mjs';
import { readPng } from '../scripts/lib/png-read.mjs';
import { trainItems, writeModels } from '../scripts/lib/train-lib.mjs';

/* A synthetic sword: a diagonal blade in `blade` colour, a brown grip, a dark outline. */
function sword({ shift = 0, long = 0, blade = [200, 200, 210] } = {}) {
  const rgba = new Uint8ClampedArray(16 * 16 * 4);
  const fillPx = (x, y, rgb) => { if (x >= 1 && y >= 1 && x <= 14 && y <= 14) rgba.set([...rgb, 255], (y * 16 + x) * 4); };
  const body = [];
  for (let k = 0; k <= 6 + long; k++) body.push([5 + k + shift, 10 - k, k % 3 === 0 ? blade.map((c) => c + 30) : blade]);
  for (let k = 0; k <= 6 + long; k++) body.push([5 + k + shift, 11 - k, blade.map((c) => c - 50)]);
  for (let k = 0; k < 3; k++) body.push([2 + k + shift, 13 - k, [110, 74, 40]], [3 + k + shift, 13 - k, [80, 52, 30]]);
  const inside = new Set(body.map(([x, y]) => `${x},${y}`));
  for (const [x, y] of body) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    if (!inside.has(`${x + dx},${y + dy}`)) fillPx(x + dx, y + dy, [20, 18, 24]);
  }
  for (const [x, y, rgb] of body) fillPx(x, y, rgb);
  return { width: 16, height: 16, rgba };
}

const variants = [{}, { shift: 1 }, { long: 1 }, { shift: -1 }, { long: -1 }, { shift: 1, long: -1 }];

function folder(pictures, source = 'Author: Blockloom tests\nLicence: CC0\n') {
  const root = mkdtempSync(join(tmpdir(), 'blockloom-train-'));
  const dir = join(root, 'items', 'sword');
  mkdirSync(dir, { recursive: true });
  pictures.forEach((p, k) => writeFileSync(join(dir, `sword-${k}.png`), encodePng(16, 16, p.rgba)));
  if (source !== null) writeFileSync(join(dir, 'SOURCE.md'), source);
  return root;
}

const iou = (a, b) => {
  let both = 0, either = 0;
  for (let i = 3; i < a.length; i += 4) {
    if (a[i] && b[i]) both += 1;
    if (a[i] || b[i]) either += 1;
  }
  return either ? both / either : 1;
};

test('the PNG reader reads what the encoder writes', () => {
  const picture = sword();
  const back = readPng(encodePng(16, 16, picture.rgba));
  assert.deepEqual([back.width, back.height], [16, 16]);
  assert.deepEqual([...back.rgba], [...picture.rgba]);
});

test('the trainer refuses pictures without a proper SOURCE.md and says why', () => {
  const noSource = folder([sword()], null);
  assert.match(trainItems(noSource).refused.sword, /no SOURCE\.md/);
  const noLicence = folder([sword()], 'Author: someone\n');
  assert.match(trainItems(noLicence).refused.sword, /licence/i);
  const template = folder([sword()], 'Author: <your name>\nLicence: <for example CC0>\n');
  assert.ok(trainItems(template).refused.sword);
  for (const root of [noSource, noLicence, template]) rmSync(root, { recursive: true, force: true });
});

test('pictures of the wrong size or without a see-through background are left out', () => {
  const root = folder([sword()]);
  const solid = new Uint8ClampedArray(16 * 16 * 4).fill(255);
  writeFileSync(join(root, 'items', 'sword', 'solid.png'), encodePng(16, 16, solid));
  writeFileSync(join(root, 'items', 'sword', 'big.png'), encodePng(32, 32, new Uint8ClampedArray(32 * 32 * 4)));
  const result = trainItems(root);
  assert.equal(result.models.sword.examples, 1);
  assert.equal(result.problems.sword.length, 2);
  rmSync(root, { recursive: true, force: true });
});

test('an empty training folder trains nothing and changes nothing', () => {
  const root = mkdtempSync(join(tmpdir(), 'blockloom-train-'));
  mkdirSync(join(root, 'items', 'sword'), { recursive: true });
  const result = trainItems(root);
  assert.deepEqual(Object.keys(result.models), []);
  assert.deepEqual(result.skipped, ['sword']);
  const core = mkdtempSync(join(tmpdir(), 'blockloom-core-'));
  writeModels(core, {});
  rmSync(root, { recursive: true, force: true });
  rmSync(core, { recursive: true, force: true });
  // With no models in the repository, every item draws as before.
  if (!Object.keys(TRAINED_ITEMS).length) {
    for (const shape of ['sword', 'gem', 'boat']) {
      assert.deepEqual([...generate({ kind: 'item', shape, seed: 3 }).rgba], [...generate({ kind: 'item', shape, seed: 3, trained: false }).rgba]);
      assert.equal(generate({ kind: 'item', shape }).recipe.trained, null);
    }
  }
});

test('a learned model reproduces held-out examples (leave one out)', () => {
  const pictures = variants.map(sword);
  for (let k = 0; k < pictures.length; k++) {
    const model = learnItemModel(pictures.filter((_, j) => j !== k), { shape: 'sword' });
    let best = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const drawn = generate({ kind: 'item', shape: 'sword', model, seed, colour: '#c8c8d2' });
      // Compare silhouettes centred the same way the model centres them.
      best = Math.max(best, iou(drawn.rgba, recentre(pictures[k].rgba)));
    }
    assert.ok(best >= 0.6, `held out ${k}: overlap ${best.toFixed(2)}`);
  }
});

test('a model learns parts, outline and shading, recolours the main part and is order-free', () => {
  const pictures = variants.map(sword);
  const model = learnItemModel(pictures, { shape: 'sword' });
  assert.equal(model.outline.on, true);
  assert.ok(model.second && model.second.length === 3, 'the grip is a second part with its own colours');
  assert.ok(model.shading.shades >= 2);
  assert.equal(modelHash(learnItemModel([...pictures].reverse(), { shape: 'sword' })), modelHash(model), 'the order of the pictures does not matter');
  const red = generate({ kind: 'item', shape: 'sword', model, colour: '#c41c34', seed: 2 });
  assert.equal(red.recipe.trained.hash, modelHash(model));
  assert.equal(red.recipe.trained.examples, pictures.length);
  // The blade turns red; the grip keeps its learned brown.
  const [, ra, rb] = rgbToOklab([0xc4, 0x1c, 0x34]);
  const askedHue = (Math.atan2(rb, ra) * 180) / Math.PI;
  let redPixels = 0, brownPixels = 0;
  for (let i = 0; i < red.rgba.length; i += 4) {
    if (!red.rgba[i + 3]) continue;
    const [L, a, b] = rgbToOklab([red.rgba[i], red.rgba[i + 1], red.rgba[i + 2]]);
    const hue = (Math.atan2(b, a) * 180) / Math.PI;
    if (Math.hypot(a, b) > 0.04 && Math.abs(hue - askedHue) < 20) redPixels += 1;
    if (L > 0.3 && Math.hypot(a, b) > 0.03 && hue > 40 && hue < 90) brownPixels += 1;
  }
  assert.ok(redPixels >= 6, `red blade pixels ${redPixels}`);
  assert.ok(brownPixels >= 2, `brown grip pixels ${brownPixels}`);
  // Deterministic, and trained: false still gives the drawing.
  assert.deepEqual([...red.rgba], [...generate({ kind: 'item', shape: 'sword', model, colour: '#c41c34', seed: 2 }).rgba]);
  assert.equal(generate({ kind: 'item', shape: 'sword', model, trained: false }).recipe.trained, null);
});

test('the trainer writes models the core can import, and removes stale ones', () => {
  const root = folder(variants.map(sword));
  const core = mkdtempSync(join(tmpdir(), 'blockloom-core-'));
  const first = writeModels(core, trainItems(root).models);
  assert.equal(first.changed, true);
  assert.ok(first.hashes.sword);
  assert.equal(writeModels(core, trainItems(root).models).changed, false, 'training again writes the same bytes');
  assert.equal(writeModels(core, {}).changed, true);
  rmSync(root, { recursive: true, force: true });
  rmSync(core, { recursive: true, force: true });
});

/* Centre a picture the way the model does, for a fair overlap. */
function recentre(rgba) {
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i < 256; i++) if (rgba[i * 4 + 3]) { sx += i % 16; sy += Math.floor(i / 16); n += 1; }
  const dx = Math.round(7.5 - sx / n), dy = Math.round(7.5 - sy / n);
  const out = new Uint8ClampedArray(256 * 4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const X = x + dx, Y = y + dy;
    if (X < 0 || Y < 0 || X > 15 || Y > 15) continue;
    out.set(rgba.subarray((y * 16 + x) * 4, (y * 16 + x) * 4 + 4), (Y * 16 + X) * 4);
  }
  return out;
}
