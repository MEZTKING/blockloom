/* The trainer's work, kept apart from the command so tests can run it on their own folders. */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawFromModel, learnItemModel, modelHash, scoreModel } from '../../core/learn.js';
import { encodePng } from '../../server/png.mjs';
import { readPng } from './png-read.mjs';

/* SOURCE.md must say who made the pictures and under what licence. */
export function readSource(folder) {
  const path = join(folder, 'SOURCE.md');
  if (!existsSync(path)) {
    return { ok: false, reason: 'there is no SOURCE.md here. Add one saying who made these pictures (Author:) and the licence you may use them under (Licence:). Only pictures you drew or have the right to use; never textures copied from the game or from a resource pack.' };
  }
  const text = readFileSync(path, 'utf8');
  const field = (names) => {
    for (const name of names) {
      const match = new RegExp(`^\\s*[-*]?\\s*\\**${name}\\**\\s*:\\s*(.+)$`, 'im').exec(text);
      if (match && match[1].trim() && !/^<.*>$/.test(match[1].trim())) return match[1].trim();
    }
    return null;
  };
  const author = field(['Author', 'Made by']);
  const licence = field(['Licence', 'License']);
  if (!author) return { ok: false, reason: 'SOURCE.md does not say who made the pictures: add a line "Author: <your name>".' };
  if (!licence) return { ok: false, reason: 'SOURCE.md does not give a licence: add a line "Licence: <for example CC0, or: my own work>".' };
  return { ok: true, author, licence };
}

/* The pictures of one folder, each checked: a PNG, 16 x 16, with a see-through background. */
export function readPictures(folder) {
  const pictures = [];
  const problems = [];
  for (const name of readdirSync(folder).filter((f) => f.toLowerCase().endsWith('.png')).sort()) {
    try {
      const image = readPng(readFileSync(join(folder, name)));
      if (image.width !== 16 || image.height !== 16) {
        problems.push(`${name}: it is ${image.width} x ${image.height}; item pictures must be 16 x 16 pixels.`);
        continue;
      }
      let clear = 0;
      for (let i = 3; i < image.rgba.length; i += 4) if (image.rgba[i] === 0) clear += 1;
      if (clear < 16) {
        problems.push(`${name}: the background is not see-through; save it with a transparent background.`);
        continue;
      }
      pictures.push({ name, ...image });
    } catch (error) {
      problems.push(`${name}: could not be read (${error.message}).`);
    }
  }
  return { pictures, problems };
}

/**
 * Train every shape folder under `root/items`. Returns { models, refused, skipped, problems }.
 * A folder with no pictures is skipped quietly; one with pictures but no proper SOURCE.md is
 * refused with the reason.
 */
export function trainItems(root) {
  const base = join(root, 'items');
  const result = { models: {}, refused: {}, skipped: [], problems: {}, sources: {}, pictures: {} };
  if (!existsSync(base)) return result;
  for (const shape of readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
    const folder = join(base, shape);
    const hasPictures = readdirSync(folder).some((f) => f.toLowerCase().endsWith('.png'));
    if (!hasPictures) { result.skipped.push(shape); continue; }
    const source = readSource(folder);
    if (!source.ok) { result.refused[shape] = source.reason; continue; }
    const { pictures, problems } = readPictures(folder);
    if (problems.length) result.problems[shape] = problems;
    if (!pictures.length) { result.refused[shape] = 'none of the pictures could be used (see the problems above).'; continue; }
    result.models[shape] = learnItemModel(pictures, { shape });
    result.sources[shape] = source;
    result.pictures[shape] = pictures;
  }
  return result;
}

/* Write the models: one JSON per shape and core/trained/index.js, which the core imports. */
export function writeModels(coreDir, models) {
  const dir = join(coreDir, 'trained', 'items');
  mkdirSync(dir, { recursive: true });
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    if (!models[file.slice(0, -5)]) rmSync(join(dir, file));
  }
  const shapes = Object.keys(models).sort();
  for (const shape of shapes) writeFileSync(join(dir, `${shape}.json`), `${JSON.stringify(models[shape], null, 2)}\n`);
  const body = shapes.map((shape) => `  ${JSON.stringify(shape)}: ${JSON.stringify(models[shape])},`).join('\n');
  const text = '/* Trained models, written by `npm run train` from the pictures in training/. Do not edit by\n'
    + ' * hand: run the trainer again. Empty until pictures are added, so nothing changes until then. */\n'
    + (shapes.length ? `export const TRAINED_ITEMS = {\n${body}\n};\n` : 'export const TRAINED_ITEMS = {};\n');
  const path = join(coreDir, 'trained', 'index.js');
  const before = existsSync(path) ? readFileSync(path, 'utf8') : '';
  writeFileSync(path, text);
  return { changed: before !== text, hashes: Object.fromEntries(shapes.map((s) => [s, modelHash(models[s])])) };
}

/* A sheet per shape at 8x: the training pictures, then 8 drawn variants in 3 colours. */
export function writeReport(outDir, result) {
  mkdirSync(outDir, { recursive: true });
  const lines = ['# Training report', '', 'Written by `npm run train -- --report`. Each sheet shows the training pictures on the first row, then eight drawn variants in the model\'s own colour, red and blue. Judge by eye; the numbers only help.', ''];
  lines.push('| Shape | Pictures | Silhouette overlap | Palette distance | Clear border | Closed outline | Model | Sheet |', '|---|---|---|---|---|---|---|---|');
  const S = 8, G = 8;
  for (const shape of Object.keys(result.models).sort()) {
    const model = result.models[shape];
    const pictures = result.pictures[shape];
    const score = scoreModel(model, pictures);
    const rows = [pictures.map((p) => p.rgba), ...[undefined, '#c41c34', '#3b62c9'].map((colour) => Array.from({ length: 8 }, (_, k) => drawFromModel(model, { colour, seed: k + 1 })))];
    const columns = Math.max(8, pictures.length);
    const W = columns * (16 * S + G) + G, H = rows.length * (16 * S + G) + G;
    const buf = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < buf.length; i += 4) buf.set([40, 40, 46, 255], i);
    rows.forEach((row, r) => row.forEach((rgba, c) => {
      for (let y = 0; y < 16 * S; y++) for (let x = 0; x < 16 * S; x++) {
        const si = (Math.floor(y / S) * 16 + Math.floor(x / S)) * 4;
        const di = ((G + r * (16 * S + G) + y) * W + G + c * (16 * S + G) + x) * 4;
        const a = rgba[si + 3] / 255, ground = ((x >> 4) + (y >> 4)) & 1 ? 74 : 60;
        for (let k = 0; k < 3; k++) buf[di + k] = Math.round(rgba[si + k] * a + ground * (1 - a));
      }
    }));
    writeFileSync(join(outDir, `${shape}.png`), encodePng(W, H, buf));
    lines.push(`| ${shape} | ${pictures.length} | ${score.overlap} | ${score.paletteDistance} | ${score.border ? 'yes' : 'NO'} | ${score.closed === null ? 'no outline' : score.closed ? 'yes' : 'NO'} | ${modelHash(model)} | [${shape}.png](${shape}.png) |`);
  }
  for (const [shape, reason] of Object.entries(result.refused)) lines.push('', `**${shape} was not trained:** ${reason}`);
  for (const [shape, problems] of Object.entries(result.problems)) lines.push('', `**${shape}, pictures left out:**`, ...problems.map((p) => `- ${p}`));
  if (!Object.keys(result.models).length) lines.push('', 'No shape has pictures yet: every item is drawn by its hand-written drawing.');
  writeFileSync(join(outDir, 'report.md'), `${lines.join('\n')}\n`);
}
