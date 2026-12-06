/* U6: every material tiles on every face and finish. A face tiles when its wrapped edge (the last
 * column against the first, the last row against the first) is no harsher than the boundaries
 * inside it. Averaged over seeds, so a single picture's small sample of 16 edge pairs does not
 * decide; pattern lines (mortar, board joints) that repeat at the tile's period count as inside
 * boundaries, so a brick wall whose mortar meets the edge still tiles. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FINISHES, generate, listMaterials } from '../core/index.js';
import { toLab } from './quality.mjs';

const SEEDS = 8;
const SIZE = 16;

export function boundaryProfile(materialId, face, finish, options = {}) {
  const images = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    images.push(generate({ seed, size: SIZE, face, finish, recipe: { materialId }, ...options }));
  }
  return profileOf(images);
}

export function profileOf(images) {
  const columns = new Float64Array(SIZE);
  const rows = new Float64Array(SIZE);
  const alphaColumns = new Float64Array(SIZE);
  const alphaRows = new Float64Array(SIZE);
  const columnPairs = new Float64Array(SIZE);
  const rowPairs = new Float64Array(SIZE);
  for (const image of images) {
    const lab = toLab(image);
    const distance = (i, j, pairs, k) => {
      if (!lab.opaque[i] || !lab.opaque[j]) return 0;
      pairs[k] += 1;
      return Math.hypot(lab.lab[i * 3] - lab.lab[j * 3], lab.lab[i * 3 + 1] - lab.lab[j * 3 + 1], lab.lab[i * 3 + 2] - lab.lab[j * 3 + 2]);
    };
    const alpha = (i, j) => (image.rgba[i * 4 + 3] > 0) !== (image.rgba[j * 4 + 3] > 0) ? 1 : 0;
    for (let k = 0; k < SIZE; k++) {
      for (let t = 0; t < SIZE; t++) {
        const a = t * SIZE + k;
        const b = t * SIZE + ((k + 1) % SIZE);
        const c = k * SIZE + t;
        const d = ((k + 1) % SIZE) * SIZE + t;
        columns[k] += distance(a, b, columnPairs, k);
        rows[k] += distance(c, d, rowPairs, k);
        alphaColumns[k] += alpha(a, b);
        alphaRows[k] += alpha(c, d);
      }
    }
  }
  // Colour boundaries are mean distances over the seen pairs (times the seeds, for the epsilon).
  const mean = (sums, pairs) => sums.map((sum, k) => (pairs[k] ? (sum / pairs[k]) * SEEDS : 0));
  return { columns: mean(columns, columnPairs), rows: mean(rows, rowPairs), alphaColumns, alphaRows };
}

/** How much harsher the wrapped boundary is than the harshest inside boundary (1 = no harsher). */
export function wrapExcess(profile) {
  const inside = Math.max(...profile.slice(0, SIZE - 1));
  return (profile[SIZE - 1] + 0.02 * SEEDS) / (inside + 0.02 * SEEDS);
}

const LIMIT = 1.15;

test('the tiling check catches a face that does not wrap', () => {
  const images = Array.from({ length: SEEDS }, (_, seed) => {
    const rgba = new Uint8ClampedArray(SIZE * SIZE * 4);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = (y * SIZE + x) * 4;
        rgba.set([60 + x * 9 + seed, 70 + x * 8, 80 + y * 2, 255], i);
      }
    }
    return { width: SIZE, height: SIZE, rgba };
  });
  const profile = profileOf(images);
  assert.ok(wrapExcess(profile.columns) > 3, 'a left-to-right ramp must read as a seam');
  assert.ok(wrapExcess(profile.rows) > LIMIT, 'a top-to-bottom ramp must read as a seam');
});

test('every material tiles seamlessly on every face and finish (U6)', () => {
  const failures = [];
  for (const material of listMaterials()) {
    for (const face of ['side', 'top', 'bottom']) {
      for (const { id: finish } of FINISHES) {
        const profile = boundaryProfile(material.id, face, finish);
        const checks = {
          columns: wrapExcess(profile.columns),
          rows: wrapExcess(profile.rows),
          'alpha columns': wrapExcess(profile.alphaColumns),
          'alpha rows': wrapExcess(profile.alphaRows),
        };
        assert.ok(['both', 'horizontal'].includes(material.tiles), material.id);
        // A material flagged 'horizontal' repeats side by side only on its side face.
        if (material.tiles === 'horizontal' && face === 'side') {
          delete checks.rows;
          delete checks['alpha rows'];
        }
        for (const [direction, excess] of Object.entries(checks)) {
          if (excess > LIMIT) failures.push(`${material.id}/${face}/${finish} ${direction} ${excess.toFixed(2)}`);
        }
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('tinted and palette faces tile too', () => {
  const failures = [];
  for (const materialId of ['stone', 'dirt', 'sand', 'gravel', 'oak_planks', 'oak_log', 'bricks', 'cobblestone', 'copper_block', 'oxidized_copper', 'leaves_cutout', 'grass_block']) {
    for (const options of [{ tint: '#8fd3ff' }, { tint: '#c41c34' }]) {
      const profile = boundaryProfile(materialId, 'top', 'balanced', options);
      for (const [direction, values] of Object.entries(profile)) {
        const excess = wrapExcess(values);
        if (excess > LIMIT) failures.push(`${materialId} ${JSON.stringify(options)} ${direction} ${excess.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(failures, []);
});
