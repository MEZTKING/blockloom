#!/usr/bin/env node
/* Render every family the core draws into contact sheets at 8x in docs/sheets/, so the
 * pictures can be looked at without running anything. `node scripts/contact-sheets.mjs`. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GAME_PICTURE_SHAPES, ICON_SHAPES, ITEM_SHAPES, ITEM_STATES, PAINTING_SCENES, PARTICLE_SHAPES, PLANT_KINDS,
  SKIN_LAYOUTS, generate, generateIcon, generateParticle, generateSkin, listMaterials,
} from '../core/index.js';
import { encodePng } from '../server/png.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const out = join(root, 'docs/sheets');
mkdirSync(out, { recursive: true });
const SCALE = 8;
const GAP = 8;

/* Lay pictures out in rows of at most `perRow`, each scaled by SCALE on a checked ground. */
function sheet(name, pictures, perRow) {
  const rows = [];
  for (let i = 0; i < pictures.length; i += perRow) rows.push(pictures.slice(i, i + perRow));
  const width = Math.max(...rows.map((row) => row.reduce((w, p) => w + p.width * SCALE + GAP, GAP)));
  const height = rows.reduce((h, row) => h + Math.max(...row.map((p) => p.height * SCALE)) + GAP, GAP);
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < buf.length; i += 4) buf.set([40, 40, 46, 255], i);
  let y0 = GAP;
  for (const row of rows) {
    let x0 = GAP;
    for (const p of row) {
      for (let y = 0; y < p.height * SCALE; y++) {
        for (let x = 0; x < p.width * SCALE; x++) {
          const si = (Math.floor(y / SCALE) * p.width + Math.floor(x / SCALE)) * 4;
          const di = ((y0 + y) * width + x0 + x) * 4;
          const a = p.rgba[si + 3] / 255;
          const ground = ((x >> 4) + (y >> 4)) & 1 ? 74 : 60;
          for (let k = 0; k < 3; k++) buf[di + k] = Math.round(p.rgba[si + k] * a + ground * (1 - a));
        }
      }
      x0 += p.width * SCALE + GAP;
    }
    y0 += Math.max(...row.map((p) => p.height * SCALE)) + GAP;
  }
  writeFileSync(join(out, `${name}.png`), encodePng(width, height, buf));
  console.log(`docs/sheets/${name}.png ${width}x${height}, ${pictures.length} pictures`);
}

const tints = [undefined, '#c41c34', '#8fd3ff', '#4c8a2c', '#de9420'];
const materials = listMaterials();
sheet('blocks', materials.map((m) => generate({ recipe: { materialId: m.id }, seed: 1, size: 16 })), 12);
sheet('blocks-tinted', ['stone', 'cobblestone', 'dirt', 'sand', 'gravel', 'grass_block', 'oak_log', 'oak_planks', 'bricks', 'copper_block', 'oxidized_copper', 'leaves_cutout', 'deepslate_diamond_ore']
  .flatMap((materialId) => tints.map((tint) => generate({ recipe: { materialId }, seed: 1, ...(tint ? { tint } : {}) }))), 5);
sheet('faces', ['polished', 'pillar_side', 'pillar_top', 'stripped_side', 'stripped_top', 'door_top', 'door_bottom', 'trapdoor', 'block_front', 'block_front_lit', 'portal', 'portal_frame', 'bed_top', 'bed_side', 'bed_foot', 'cake_top', 'cake_side', 'cake_inner', 'cake_bottom', 'sign_board', 'sign_post', 'worktable_front', 'barrel_front']
  .map((variant) => {
    const materialId = /bed/.test(variant) ? 'wool_red' : /cake/.test(variant) ? 'terracotta' : /door|sign|stripped|worktable|barrel/.test(variant) ? (variant.startsWith('stripped') ? 'oak_log' : 'oak_planks') : /portal$/.test(variant) ? 'obsidian' : 'stone_bricks';
    return generate({ recipe: { materialId }, variant, seed: 1, ...(variant === 'portal' ? { tint: '#8a3ad0' } : {}), ...(/cake/.test(variant) ? { accent: '#c0303a' } : {}) });
  }), 8);
sheet('items', [...ITEM_SHAPES, ...GAME_PICTURE_SHAPES].flatMap((shape) => [undefined, '#c41c34', '#3b62c9'].map((tint) => generate({ kind: 'item', shape, seed: 1, ...(tint ? { tint } : {}) }))), 12);
sheet('item-states', Object.entries(ITEM_STATES).flatMap(([shape, states]) => states.map((state) => generate({ kind: 'item', shape, state }))), 6);
sheet('plants', PLANT_KINDS.flatMap((kind) => (kind.stages ? [0, 1, 2, 3] : [undefined]).map((stage) => generate({ kind: 'plant', shape: kind.id, ...(stage === undefined ? {} : { stage }) }))), 9);
sheet('skins', [
  generateSkin({ layout: 'humanoid', coat: 'smooth', colour: '#c8a080', face: true, seed: 2 }),
  generateSkin({ layout: 'humanoid', coat: 'fur', colour: '#6a8a4a', face: true, eyeColour: '#c03030', seed: 2 }),
  generateSkin({ layout: 'quadruped', coat: 'fur', colour: '#e0a0a8', accent: '#f0c0c8', face: true, seed: 2 }),
  generateSkin({ layout: 'quadruped', coat: 'scales', colour: '#3a8a5a', accent: '#e0c040', face: true, seed: 2 }),
  ...['armor_layer_1', 'armor_layer_2', 'horse_armor_layer', 'wolf_armor_layer', 'villager_robe'].map((layout) => generateSkin({ layout, colour: layout === 'villager_robe' ? '#6a4a8a' : '#b8bcc4', accent: '#e0c040', seed: 2 })),
], 3);
sheet('icons', ICON_SHAPES.map((shape) => generateIcon({ shape })), 5);
sheet('particles', PARTICLE_SHAPES.map((shape) => generateParticle({ shape })), 4);
sheet('paintings', PAINTING_SCENES.map((scene, k) => generate({ kind: 'painting', scene, width: [32, 32, 16, 64, 32, 32][k], height: [16, 32, 16, 32, 16, 32][k], seed: 2 })), 3);
console.log(`${Object.keys(SKIN_LAYOUTS).length} skin layouts available`);
