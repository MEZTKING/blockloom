/* Picture quality checks used by the tests: colour count, value levels, seam score, speckle and
 * tint hue error, all in OKLab. They follow the measures MCSuperMods applies to Blockloom output
 * (its art-quality report), so a number here means the same thing there. Not part of the core. */

const srgbToLinear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export function rgbToOklab([r8, g8, b8]) {
  const r = srgbToLinear(r8);
  const g = srgbToLinear(g8);
  const b = srgbToLinear(b8);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function toLab({ width, height, rgba }) {
  const n = width * height;
  const lab = new Float64Array(n * 3);
  const opaque = new Uint8Array(n);
  let opaqueCount = 0;
  for (let i = 0; i < n; i++) {
    if (rgba[i * 4 + 3] === 0) continue;
    const [L, a, b] = rgbToOklab([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]]);
    lab[i * 3] = L;
    lab[i * 3 + 1] = a;
    lab[i * 3 + 2] = b;
    opaque[i] = 1;
    opaqueCount++;
  }
  return { width, height, lab, opaque, opaqueCount };
}

function dist(p, i, j) {
  const { lab } = p;
  return Math.hypot(lab[i * 3] - lab[j * 3], lab[i * 3 + 1] - lab[j * 3 + 1], lab[i * 3 + 2] - lab[j * 3 + 2]);
}

export function colourCount({ width, height, rgba }) {
  const seen = new Set();
  for (let i = 0; i < width * height; i++) {
    if (rgba[i * 4 + 3] === 0) continue;
    seen.add((rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2]);
  }
  return seen.size;
}

export function valueCheck(image) {
  const p = toLab(image);
  const buckets = new Set();
  for (let i = 0; i < p.width * p.height; i++) if (p.opaque[i]) buckets.add(Math.round(p.lab[i * 3] / 0.01));
  if (!buckets.size) return { levels: 0, gap: 0, spread: 0 };
  const sorted = [...buckets].sort((a, b) => a - b);
  let gap = 0;
  for (let i = 1; i < sorted.length; i++) gap = Math.max(gap, sorted[i] - sorted[i - 1]);
  return { levels: sorted.length, gap: gap * 0.01, spread: (sorted[sorted.length - 1] - sorted[0]) * 0.01 };
}

/** 1 tiles seamlessly; lower shows a seam (wrapped edge pairs differ more than inside pairs). */
export function seamScore(image) {
  const p = toLab(image);
  const { width, height, opaque } = p;
  const dir = (horizontal) => {
    let edge = 0, edgeN = 0, inside = 0, insideN = 0;
    const along = horizontal ? width : height;
    const across = horizontal ? height : width;
    for (let k = 0; k < across; k++) {
      for (let t = 0; t < along; t++) {
        const next = (t + 1) % along;
        const i = horizontal ? k * width + t : t * width + k;
        const j = horizontal ? k * width + next : next * width + k;
        if (!opaque[i] || !opaque[j]) continue;
        const d = dist(p, i, j);
        if (next === 0) { edge += d; edgeN++; } else { inside += d; insideN++; }
      }
    }
    const e = edgeN ? edge / edgeN : 0;
    const n = insideN ? inside / insideN : 0;
    return Math.min(1, (n + 0.002) / (e + 0.002));
  };
  const horizontal = dir(true);
  const vertical = dir(false);
  return { score: Math.min(horizontal, vertical), horizontal, vertical };
}

export function speckleShare(image, distance = 0.08) {
  const p = toLab(image);
  const { width, height, opaque } = p;
  let counted = 0, speckled = 0;
  const check = (i, j) => (j === i || !opaque[j] ? 0 : dist(p, i, j) > distance ? 2 : 1);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!opaque[i]) continue;
      const marks = [
        check(i, y * width + ((x + 1) % width)),
        check(i, y * width + ((x + width - 1) % width)),
        check(i, ((y + 1) % height) * width + x),
        check(i, ((y + height - 1) % height) * width + x),
      ];
      if (marks.every((m) => m === 0)) continue;
      counted++;
      if (marks.every((m) => m !== 1)) speckled++;
    }
  }
  return counted ? speckled / counted : 0;
}

export function oklabHue(rgb) {
  const [, a, b] = rgbToOklab(rgb);
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}

/** Chroma-weighted drawn hue against the asked colour's OKLab hue, in degrees (180 when grey). */
export function tintError(image, askedRgb) {
  const asked = oklabHue(askedRgb);
  const p = toLab(image);
  let a = 0, b = 0, chroma = 0;
  for (let i = 0; i < p.width * p.height; i++) {
    if (!p.opaque[i]) continue;
    a += p.lab[i * 3 + 1];
    b += p.lab[i * 3 + 2];
    chroma += Math.hypot(p.lab[i * 3 + 1], p.lab[i * 3 + 2]);
  }
  if (!p.opaqueCount || chroma / p.opaqueCount < 0.02) return 180;
  const drawn = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  const d = Math.abs(drawn - asked) % 360;
  return d > 180 ? 360 - d : d;
}

export function measure(image) {
  const values = valueCheck(image);
  return {
    colours: colourCount(image),
    levels: values.levels,
    gap: values.gap,
    spread: values.spread,
    seam: seamScore(image).score,
    speckle: speckleShare(image),
    opaque: toLab(image).opaqueCount,
  };
}
