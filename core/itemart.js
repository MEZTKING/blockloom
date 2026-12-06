/* Blockloom item pictures — deterministic 16 x 16 item sprites built from geometric parts.
 *
 * Clean-room: every shape is drawn here from polygons, thick strokes and ellipses with a
 * generic outline and top-left light pass; no pixels are copied from any game's textures.
 * No DOM, canvas, network, randomness or AI: the same options give the same bytes.
 * Sizes 32 and 64 are whole-pixel scales of the 16 x 16 drawing.
 */
export const ITEM_ART_ENGINE_VERSION = '1.0.0';

const N = 16;
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));

function hash(x, y, seed) {
  let h = Math.imul((x | 0) + 0x9e3779b9, 0x85ebca6b);
  h ^= Math.imul((y | 0) + 0x7f4a7c15, 0xc2b2ae35);
  h ^= Math.imul((seed | 0) + 0x27d4eb2f, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967295;
}

/* ---------- colour: OKLab ramps ---------- */

const toLinear = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const toSrgb = (v) => { const c = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(clamp(c) * 255); };

function rgbToOklab([r8, g8, b8]) {
  const r = toLinear(r8), g = toLinear(g8), b = toLinear(b8);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklchToRgb(L, C, h) {
  let chroma = C;
  for (let i = 0; i < 24; i++) {
    const a = chroma * Math.cos(h), b = chroma * Math.sin(h);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const lin = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (lin.every((v) => v >= -1e-6 && v <= 1 + 1e-6) || chroma < 1e-4) return lin.map(toSrgb);
    chroma *= 0.88;
  }
  return [toSrgb(L ** 3), toSrgb(L ** 3), toSrgb(L ** 3)];
}

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/* A six-step ramp around a colour: shadows cooler and a little more saturated, lights warmer
 * and paler, the classic pixel-art hue shift, kept small so the colour asked still reads. */
export function itemRamp(hex, steps = 6) {
  const [L, a, b] = rgbToOklab(hexToRgb(hex));
  const C = Math.hypot(a, b);
  const h = Math.atan2(b, a);
  const span = Math.min(0.5, Math.max(0.36, 0.42));
  const low = clamp(L - span * 0.55, 0.12, 0.8);
  const high = clamp(L + span * 0.45, low + 0.25, 0.97);
  const ramp = [];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const Li = low + (high - low) * t;
    const away = Math.abs(Li - L);
    const Ci = C * clamp(1 - away * (Li > L ? 1.6 : 0.6), 0.25, 1.15);
    const warm = C < 0.02 ? 0 : (t - 0.5) * 0.18; // radians, towards yellow when lit
    ramp.push(oklchToRgb(Li, Ci, h + warm * Math.sign(Math.sin(1.4 - h) || 1)));
  }
  return ramp;
}

function outlineOf(ramp) {
  const [L, a, b] = rgbToOklab(ramp[0]);
  return oklchToRgb(Math.max(0.08, L * 0.62), Math.hypot(a, b) * 0.8, Math.atan2(b, a));
}

/* ---------- presets ---------- */

export const ITEM_ART_MATERIALS = [
  { id: 'iron', name: 'Iron', colour: '#cfcfcf' },
  { id: 'gold', name: 'Gold', colour: '#f2c94c' },
  { id: 'copper', name: 'Copper', colour: '#c8714a' },
  { id: 'diamond', name: 'Diamond', colour: '#4fd8d0' },
  { id: 'emerald', name: 'Emerald', colour: '#36c46c' },
  { id: 'netherite', name: 'Netherite', colour: '#4a4048' },
  { id: 'amethyst', name: 'Amethyst', colour: '#9a6ad6' },
  { id: 'ruby', name: 'Ruby', colour: '#d0344a' },
  { id: 'lapis', name: 'Lapis', colour: '#3b62c9' },
  { id: 'quartz', name: 'Quartz', colour: '#e6ddd0' },
  { id: 'obsidian', name: 'Obsidian', colour: '#3a2c4a' },
  { id: 'stone', name: 'Stone', colour: '#8c8c8c' },
  { id: 'wood', name: 'Wood', colour: '#a0763f' },
];

const HANDLE = '#7a5430';
const LEAF = '#4f9a3a';
const GLASS = '#cfe6ee';
const CORK = '#a8784a';

export const ITEM_ART_KINDS = [
  { id: 'ingot', name: 'Ingot', family: 'material', colour: '#cfcfcf' },
  { id: 'gem', name: 'Gem', family: 'material', colour: '#4fd8d0' },
  { id: 'nugget', name: 'Nugget', family: 'material', colour: '#f2c94c' },
  { id: 'dust', name: 'Dust', family: 'material', colour: '#c8202a' },
  { id: 'shard', name: 'Shard', family: 'material', colour: '#9a6ad6' },
  { id: 'sword', name: 'Sword', family: 'weapon', colour: '#cfcfcf' },
  { id: 'dagger', name: 'Dagger', family: 'weapon', colour: '#cfcfcf' },
  { id: 'pickaxe', name: 'Pickaxe', family: 'tool', colour: '#cfcfcf' },
  { id: 'axe', name: 'Axe', family: 'tool', colour: '#cfcfcf' },
  { id: 'shovel', name: 'Shovel', family: 'tool', colour: '#cfcfcf' },
  { id: 'hoe', name: 'Hoe', family: 'tool', colour: '#cfcfcf' },
  { id: 'fruit', name: 'Fruit', family: 'food', colour: '#c8322e' },
  { id: 'bread', name: 'Bread', family: 'food', colour: '#c58a42' },
  { id: 'meat', name: 'Meat', family: 'food', colour: '#b0503e' },
  { id: 'cookie', name: 'Cookie', family: 'food', colour: '#c08544' },
  { id: 'potion', name: 'Potion', family: 'bottle', colour: '#d03a8c' },
  { id: 'bottle', name: 'Bottle', family: 'bottle', colour: '#3a8fd0' },
];

const KIND_BY_ID = new Map(ITEM_ART_KINDS.map((kind) => [kind.id, kind]));
const MATERIAL_BY_ID = new Map(ITEM_ART_MATERIALS.map((material) => [material.id, material]));

export function listItemArtKinds() {
  return ITEM_ART_KINDS.map((kind) => ({ ...kind }));
}

export function listItemArtMaterials() {
  return ITEM_ART_MATERIALS.map((material) => ({ ...material }));
}

/* ---------- geometry ---------- */

function inPolygon(px, py, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function segmentDistance(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1));
  return { d: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)), t, side: (px - ax) * dy - (py - ay) * dx };
}

const polygon = (points) => (x, y) => inPolygon(x + 0.5, y + 0.5, points);
const stroke = (a, b, r) => (x, y) => segmentDistance(x + 0.5, y + 0.5, a, b).d <= r;
const ellipse = (cx, cy, rx, ry) => (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
const union = (...masks) => (x, y) => masks.some((mask) => mask(x, y));
const minus = (mask, cut) => (x, y) => mask(x, y) && !cut(x, y);

/* ---------- canvas ---------- */

function createCanvas() {
  return { ramp: new Array(N * N).fill(null), t: new Float64Array(N * N), lit: new Uint8Array(N * N), alpha: new Uint8Array(N * N) };
}

/* Fill `mask` with `ramp`; `shade(x, y)` gives a lightness 0..1, or null for the generic light
 * pass (rounded shading from the silhouette, light from the top left). */
function fill(canvas, mask, ramp, shade = null, alpha = 255) {
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (!mask(x, y)) continue;
      const i = y * N + x;
      canvas.ramp[i] = ramp;
      canvas.alpha[i] = alpha;
      const value = shade ? shade(x, y) : null;
      canvas.lit[i] = value === null ? 1 : 0;
      canvas.t[i] = value === null ? 0.5 : value;
    }
  }
}

function filled(canvas, x, y) {
  return x >= 0 && y >= 0 && x < N && y < N && canvas.ramp[y * N + x] !== null;
}

/* Generic light: brighter towards the top-left edge of each part, darker towards the
 * bottom-right, from a chamfer distance to the part's own edge. */
function lightPass(canvas) {
  const D = new Float64Array(N * N).fill(99);
  const same = (i, x, y) => filled(canvas, x, y) && canvas.ramp[y * N + x] === canvas.ramp[i];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (canvas.ramp[i] === null) continue;
    if (!same(i, x - 1, y) || !same(i, x + 1, y) || !same(i, x, y - 1) || !same(i, x, y + 1)) D[i] = 1;
  }
  for (let pass = 0; pass < 6; pass++) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (canvas.ramp[i] === null) continue;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (same(i, x + dx, y + dy)) D[i] = Math.min(D[i], D[(y + dy) * N + x + dx] + 1);
      }
    }
  }
  const at = (i, x, y) => (same(i, x, y) ? D[y * N + x] : 0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (!canvas.lit[i]) continue;
    const slope = at(i, x + 1, y + 1) - at(i, x - 1, y - 1);
    let t = 0.5 + clamp(slope, -2, 2) * 0.14;
    if (D[i] === 1 && (!same(i, x - 1, y) || !same(i, x, y - 1)) && same(i, x + 1, y + 1)) t += 0.22;
    if (D[i] === 1 && (!same(i, x + 1, y) || !same(i, x, y + 1))) t -= 0.2;
    canvas.t[i] = clamp(t);
  }
}

function render(canvas, seed, { outline = true } = {}) {
  lightPass(canvas);
  const rgba = new Uint8ClampedArray(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const ramp = canvas.ramp[i];
    if (!ramp) continue;
    const index = clamp(Math.floor(canvas.t[i] * ramp.length), 0, ramp.length - 1);
    rgba.set([...ramp[index], canvas.alpha[i]], i * 4);
  }
  if (outline) {
    const edge = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (filled(canvas, x, y)) continue;
      const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => (filled(canvas, x + dx, y + dy) ? canvas.ramp[(y + dy) * N + x + dx] : null)).find(Boolean);
      if (near) edge.push([y * N + x, outlineOf(near)]);
    }
    for (const [i, rgb] of edge) rgba.set([...rgb, 255], i * 4);
  }
  return rgba;
}

/* ---------- kinds ---------- */

const pickOf = (seed, salt) => (n) => Math.floor(hash(salt, 1, seed) * n);

const DRAW = {
  ingot(c, { main, seed }) {
    // A tapered bar seen from above and in front: lit top, mid front, dark end.
    const k = pickOf(seed, 3)(2);
    const top = [[2.5, 8.5], [9.5, 4.5 - k], [13.5, 6.5 - k], [6.5, 10.5]];
    const front = [[2.5, 8.5], [6.5, 10.5], [6.5, 14], [2.5, 12]];
    const side = [[6.5, 10.5], [13.5, 6.5 - k], [13.5, 10 - k], [6.5, 14]];
    fill(c, polygon(side), main, (x, y) => 0.4 + (hash(x, y, seed) > 0.85 ? 0.12 : 0));
    fill(c, polygon(front), main, () => 0.18);
    fill(c, polygon(top), main, (x, y) => {
      const edge = inPolygon(x + 0.5, y + 1.5, top) ? 0 : 0.18;
      return 0.7 + edge + (hash(x, y, seed + 1) > 0.9 ? 0.1 : 0);
    });
  },

  gem(c, { main, seed }) {
    // A cut stone: a lit table and facets shaded by the way each one faces the light.
    const cut = pickOf(seed, 5)(3);
    const outer = cut === 0
      ? [[8, 2], [12.5, 4.5], [14, 8], [12.5, 11.5], [8, 14], [3.5, 11.5], [2, 8], [3.5, 4.5]]
      : cut === 1
        ? [[5, 3], [11, 3], [13.5, 5.5], [13.5, 10.5], [11, 13], [5, 13], [2.5, 10.5], [2.5, 5.5]]
        : [[8, 1.5], [13, 6], [8, 14.5], [3, 6]];
    const cx = 8, cy = cut === 2 ? 7 : 8;
    const table = outer.map(([x, y]) => [cx + (x - cx) * 0.45, cy + (y - cy) * 0.45]);
    fill(c, polygon(outer), main, (x, y) => {
      if (inPolygon(x + 0.5, y + 0.5, table)) return x + y < cx + cy - 1 ? 0.92 : 0.74;
      const angle = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
      const facing = Math.cos(angle - (-3 * Math.PI) / 4);
      return clamp(0.42 + facing * 0.36);
    });
  },
  nugget(c, { main, seed }) {
    const random = pickOf(seed, 7);
    const lumps = [[6, 9, 3.2, 2.8], [10.5, 7.5, 2.6, 2.3], [8.5, 11.5, 2.4, 2], [5.5 + random(2), 5.5, 1.8, 1.6]];
    fill(c, union(...lumps.map(([x, y, rx, ry]) => ellipse(x, y, rx, ry))), main);
  },
  dust(c, { main, seed }) {
    // A heap of powder: a peaked mound with loose grains on and around it.
    const heap = (x, y) => {
      const cx = x + 0.5 - 8;
      const top = 6 + Math.abs(cx) * 0.85 + (hash(x, 3, seed + 8) > 0.6 ? 0.5 : 0);
      return y + 0.5 >= top && y + 0.5 <= 13.5 && Math.abs(cx) <= 6.5;
    };
    fill(c, heap, main);
    lightPass(c);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (heap(x, y)) {
        c.lit[i] = 0;
        if (hash(x, y, seed + 9) > 0.82) c.t[i] = clamp(c.t[i] + 0.3);
      } else if (y >= 10 && y <= 13 && x >= 2 && x <= 13 && hash(x, y, seed + 10) > 0.9) {
        c.ramp[i] = main;
        c.t[i] = 0.6;
        c.alpha[i] = 255;
      }
    }
  },

  shard(c, { main, seed }) {
    const lean = pickOf(seed, 11)(3) - 1;
    const shards = [
      [[7, 2 + lean], [9.5, 6], [8, 14], [5, 7]],
      [[11.5, 5], [13, 9], [11, 14], [9.5, 9]],
      [[4, 8], [5.5, 11], [4.5, 14], [2.5, 11]],
    ];
    for (const points of shards) {
      const midX = (Math.min(...points.map((p) => p[0])) + Math.max(...points.map((p) => p[0]))) / 2;
      fill(c, polygon(points), main, (x) => (x + 0.5 < midX ? 0.8 : 0.42));
    }
  },
  sword(c, { main, handle, seed }) {
    const long = pickOf(seed, 13)(2);
    const tip = [13.5 - long, 2.5 + long];
    fill(c, stroke([5, 11], [12 - long, 4 + long], 1.15), main, (x, y) => {
      const { side } = segmentDistance(x + 0.5, y + 0.5, [5, 11], [12 - long, 4 + long]);
      return side < -0.4 ? 0.85 : side > 0.6 ? 0.3 : 0.58;
    });
    fill(c, stroke([12 - long, 4 + long], tip, 0.6), main, () => 0.85);
    fill(c, stroke([3, 9], [7, 13], 0.75), handle, () => 0.62);
    fill(c, stroke([2.5, 13.5], [4.5, 11.5], 0.75), handle);
    fill(c, ellipse(2, 14, 1, 1), main, () => 0.7);
  },
  dagger(c, { main, handle }) {
    fill(c, stroke([6.5, 9.5], [11.5, 4.5], 1.1), main, (x, y) => {
      const { side } = segmentDistance(x + 0.5, y + 0.5, [6.5, 9.5], [11.5, 4.5]);
      return side < -0.3 ? 0.85 : 0.45;
    });
    fill(c, stroke([11.5, 4.5], [12.5, 3.5], 0.55), main, () => 0.9);
    fill(c, stroke([4.5, 8.5], [7.5, 11.5], 0.8), main, () => 0.35);
    fill(c, stroke([3.5, 12.5], [5.5, 10.5], 0.75), handle);
  },
  pickaxe(c, { main, handle }) {
    // A curved head across the top of the handle, tapering to two points.
    fill(c, stroke([3, 13], [10, 6], 0.75), handle);
    const curve = (t) => {
      const [a, b, d] = [[3.2, 3.6], [11.5, 1.2], [12.6, 12.6]];
      const u = 1 - t;
      return [u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]];
    };
    fill(c, (x, y) => {
      for (let k = 0; k <= 40; k++) {
        const t = k / 40;
        const [px, py] = curve(t);
        const r = 0.55 + Math.sin(t * Math.PI) * 0.75;
        if (Math.hypot(x + 0.5 - px, y + 0.5 - py) <= r) return true;
      }
      return false;
    }, main);
  },

  axe(c, { main, handle }) {
    fill(c, stroke([3, 13], [11, 5], 0.75), handle);
    fill(c, polygon([[8, 3], [11, 2], [13.5, 4], [14, 8], [12, 9.5], [9.5, 6.5]]), main);
  },
  shovel(c, { main, handle }) {
    fill(c, stroke([3, 13], [9.5, 6.5], 0.75), handle);
    fill(c, (x, y) => {
      const u = (x + 0.5 - 11.3 + (y + 0.5 - 4.7)) / Math.SQRT2;
      const v = (x + 0.5 - 11.3 - (y + 0.5 - 4.7)) / Math.SQRT2;
      return (u / 2.2) ** 2 + (v / 3.6) ** 2 <= 1;
    }, main);
  },
  hoe(c, { main, handle }) {
    fill(c, stroke([3, 13], [11, 5], 0.75), handle);
    fill(c, union(stroke([8.5, 3.5], [12, 3.5], 1), stroke([12, 3.5], [12.5, 6], 0.9)), main);
  },
  fruit(c, { main, seed }) {
    const tall = pickOf(seed, 17)(2) * 0.4;
    fill(c, minus(ellipse(8, 9.5, 5.2, 4.9 + tall), ellipse(8, 4.2 - tall, 1.4, 1.2)), main);
    fill(c, stroke([8, 5], [8.8, 2.6], 0.5), itemRamp(HANDLE), () => 0.4);
    fill(c, ellipse(10.6, 3.6, 1.6, 0.9), itemRamp(LEAF));
  },
  bread(c, { main, seed }) {
    const loaf = (x, y) => {
      const u = (x + 0.5 - 8 + (y + 0.5 - 8.5)) / Math.SQRT2;
      const v = (-(x + 0.5 - 8) + (y + 0.5 - 8.5)) / Math.SQRT2;
      return (u / 6.6) ** 2 + (v / 3.4) ** 2 <= 1;
    };
    fill(c, loaf, main);
    const offset = pickOf(seed, 19)(2);
    lightPass(c);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!loaf(x, y)) continue;
      const along = x + y + offset;
      if (along % 4 === 0 && Math.abs(x - y) < 4) c.t[y * N + x] = 0.95;
      c.lit[y * N + x] = 0;
    }
  },
  meat(c, { main, seed }) {
    const body = union(ellipse(7.5, 9, 5.6, 4.4), ellipse(10.5, 7, 3.4, 3));
    fill(c, body, main, null);
    lightPass(c);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (!body(x, y)) continue;
      c.lit[i] = 0;
      const inner = ellipse(7.8, 8.8, 4.2, 3.1)(x, y) || ellipse(10.3, 7.2, 2.2, 1.9)(x, y);
      if (!inner) c.t[i] = 0.9; // fat rim
      else if (hash(x, y, seed + 23) > 0.86) c.t[i] = 0.75; // marbling
    }
  },
  cookie(c, { main, seed }) {
    const disc = ellipse(8, 8.5, 6, 5.6);
    const chips = itemRamp('#4a2a1a');
    fill(c, disc, main);
    lightPass(c);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (!disc(x, y)) continue;
      c.lit[i] = 0;
      if (!ellipse(8, 8.5, 4.8, 4.4)(x, y)) continue;
      if (hash(Math.floor((x + 1) / 3), Math.floor((y + 1) / 3), seed + 29) > 0.55 && hash(x, y, seed + 31) > 0.45) {
        c.ramp[i] = chips;
        c.t[i] = (x + y) % 3 === 0 ? 0.6 : 0.3;
      }
    }
  },

  potion(c, { main }) {
    const glass = itemRamp(GLASS);
    const body = ellipse(8, 10.2, 4.6, 4.1);
    const neck = polygon([[7, 3.5], [9, 3.5], [9, 7], [7, 7]]);
    fill(c, union(body, neck), glass, (x, y) => (x < 7 && y < 10 ? 0.95 : 0.7), 170);
    fill(c, (x, y) => body(x, y) && y + 0.5 >= 9, main);
    fill(c, polygon([[6.5, 1.5], [9.5, 1.5], [9.5, 3.5], [6.5, 3.5]]), itemRamp(CORK));
    fill(c, (x, y) => (x === 6 && y === 9) || (x === 5 && y === 10), glass, () => 0.99, 255);
  },
  bottle(c, { main }) {
    const glass = itemRamp(GLASS);
    const body = polygon([[4.5, 7], [6.5, 5.5], [9.5, 5.5], [11.5, 7], [11.5, 14], [4.5, 14]]);
    const neck = polygon([[7, 2.5], [9, 2.5], [9, 6], [7, 6]]);
    fill(c, union(body, neck), glass, (x, y) => (x < 6 ? 0.95 : 0.7), 170);
    fill(c, (x, y) => body(x, y) && y + 0.5 >= 8.5, main);
    fill(c, polygon([[6.5, 1], [9.5, 1], [9.5, 2.5], [6.5, 2.5]]), itemRamp(CORK));
    fill(c, (x, y) => x === 5 && y >= 8 && y <= 11, glass, () => 0.99, 255);
  },
};

function normalizeHex(value) {
  const hex = String(value || '').trim();
  return /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : null;
}

/**
 * Draw one item picture.
 * @param {object} [options]
 * @param {string} [options.kind='ingot'] One of listItemArtKinds().
 * @param {string} [options.material] A preset from listItemArtMaterials() (iron, gold, ...).
 * @param {string} [options.colour] #rrggbb; wins over the material. `color` is accepted too.
 * @param {string[]} [options.palette] Two to eight #rrggbb colours, darkest first; wins over both.
 * @param {number} [options.seed=1] Picks the variant (gem cut, blade length, ...).
 * @param {number} [options.size=16] 16, 32 or 64.
 */
export function generateItemPicture(options = {}) {
  const kind = KIND_BY_ID.get(options.kind) || ITEM_ART_KINDS[0];
  const material = MATERIAL_BY_ID.get(options.material) || null;
  const colour = normalizeHex(options.colour ?? options.color) || material?.colour || kind.colour;
  const palette = Array.isArray(options.palette) && options.palette.length >= 2 && options.palette.length <= 8
    && options.palette.every((hex) => normalizeHex(hex))
    ? options.palette.map((hex) => normalizeHex(hex))
    : null;
  const seed = Math.max(1, Math.min(999999999, Math.round(Number(options.seed) || 1)));
  const requested = Math.round(Number(options.size) || 16);
  const size = requested <= 16 ? 16 : requested <= 32 ? 32 : 64;
  const main = palette ? palette.map(hexToRgb) : itemRamp(colour);
  const canvas = createCanvas();
  DRAW[kind.id](canvas, { main, handle: itemRamp(HANDLE), seed });
  const native = render(canvas, seed);
  const scale = size / N;
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const from = (Math.floor(y / scale) * N + Math.floor(x / scale)) * 4;
      rgba.set(native.subarray(from, from + 4), (y * size + x) * 4);
    }
  }
  return {
    width: size,
    height: size,
    rgba,
    recipe: {
      kind: kind.id,
      family: kind.family,
      material: material?.id || null,
      colour: palette ? null : colour,
      palette,
      seed,
      size,
      engineVersion: ITEM_ART_ENGINE_VERSION,
    },
    version: ITEM_ART_ENGINE_VERSION,
  };
}
