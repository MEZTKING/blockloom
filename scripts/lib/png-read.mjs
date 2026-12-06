/* A small PNG reader for the trainer: 8-bit RGBA, RGB, grey, grey+alpha and palette images
 * (1, 2, 4 or 8 bits) with tRNS, not interlaced. Returns { width, height, rgba }. Node only. */
import { inflateSync } from 'node:zlib';

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export function readPng(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!SIGNATURE.every((b, i) => data[i] === b)) throw new Error('not a PNG file');
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let pos = 8;
  let width = 0, height = 0, depth = 0, type = 0, interlace = 0;
  let palette = null, transparency = null;
  const idat = [];
  while (pos < data.length) {
    const length = view.getUint32(pos);
    const name = String.fromCharCode(...data.subarray(pos + 4, pos + 8));
    const body = data.subarray(pos + 8, pos + 8 + length);
    if (name === 'IHDR') {
      width = view.getUint32(pos + 8);
      height = view.getUint32(pos + 12);
      depth = body[8];
      type = body[9];
      interlace = body[12];
    } else if (name === 'PLTE') palette = body;
    else if (name === 'tRNS') transparency = body;
    else if (name === 'IDAT') idat.push(body);
    else if (name === 'IEND') break;
    pos += 12 + length;
  }
  if (interlace) throw new Error('interlaced PNGs are not supported: save it without interlacing');
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!channels) throw new Error(`unsupported PNG colour type ${type}`);
  if (type !== 3 && depth !== 8) throw new Error(`unsupported PNG bit depth ${depth}: save it as 8-bit`);
  const raw = inflateSync(Buffer.concat(idat.map((c) => Buffer.from(c))));
  const bitsPerPixel = channels * depth;
  const stride = Math.ceil((width * bitsPerPixel) / 8);
  const bpp = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const pixels = new Uint8Array(stride * height);
  let previous = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? out[i - bpp] : 0;
      const b = previous[i];
      const c = i >= bpp ? previous[i - bpp] : 0;
      let value = line[i];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[i] = value & 255;
    }
    pixels.set(out, y * stride);
    previous = out;
  }
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const row = y * stride;
      if (type === 3) {
        const bit = x * depth;
        const index = (pixels[row + (bit >> 3)] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
        rgba[o] = palette[index * 3];
        rgba[o + 1] = palette[index * 3 + 1];
        rgba[o + 2] = palette[index * 3 + 2];
        rgba[o + 3] = transparency && index < transparency.length ? transparency[index] : 255;
      } else {
        const p = row + x * channels;
        if (type === 0 || type === 4) {
          rgba[o] = rgba[o + 1] = rgba[o + 2] = pixels[p];
          rgba[o + 3] = type === 4 ? pixels[p + 1] : 255;
        } else {
          rgba[o] = pixels[p];
          rgba[o + 1] = pixels[p + 1];
          rgba[o + 2] = pixels[p + 2];
          rgba[o + 3] = type === 6 ? pixels[p + 3] : 255;
        }
      }
    }
  }
  return { width, height, rgba };
}
