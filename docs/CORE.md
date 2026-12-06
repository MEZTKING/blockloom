# @blockloom/core v1.17.0

Deterministic Minecraft texture generation with **no DOM, canvas, network, or AI dependency**.

It is the same engine used by the Blockloom app, local bridge, and CLI. Same inputs + same engine version = the same RGBA output.

## Install / import

The package lives in [`core/`](../core) and is published with the `core-v1.17.0` tag. Install the release tarball:

```bash
npm install https://github.com/MEZTKING/blockloom/releases/download/core-v1.17.0/blockloom-core-1.17.0.tgz
```

Or copy `core/` into your project. It is plain ESM with no dependencies.

## API

`generate()` returns one face; `generateSet()` returns the same resolved recipe and all three faces from one seed.

```js
import {
  ENGINE_VERSION,
  generate,
  parsePrompt,
  listMaterials,
  listModifiers,
  MATERIALS,
  MATERIAL_GROUPS,
  FINISHES,
} from '@blockloom/core';
```

### `generate(options)`

```js
const {
  width,
  height,
  rgba,      // Uint8ClampedArray, RGBA, row-major
  recipe,    // resolved recipe including material, seed, finish, version
  version,   // ENGINE_VERSION
} = generate({
  prompt: 'mossy cobblestone with cyan crystals', // or recipe
  seed: 42,
  size: 16,
  face: 'side',        // side | top | bottom
  finish: 'balanced',  // rugged | balanced | smooth
  grain: 58,
  contrast: 55,
  hue: 0,
});
```

`recipe` may be a material id, a material object from `listMaterials()`, or an explicit object:

```js
generate({
  recipe: {
    materialId: 'stained_glass_blue',
    modifiers: ['glowing'],
    accent: '#61d7ff',
    tint: '#4b8fe8',
  },
  seed: 7,
  size: 32,
});
```

`prompt` and `recipe` can be combined; explicit recipe fields win.

### Colour: `tint`, `promptColor` and `palette`

```js
generate({ recipe: 'stone', tint: '#4b8fe8' });          // move the ramp to a colour
generate({ recipe: { materialId: 'stone', promptColor: { hue: 214, sat: 0.77, light: 0.08 } } });
generate({ recipe: 'cobblestone', palette: ['#1b2a3a', '#2f5d62', '#5e8b7e', '#a7c4bc', '#dfeeea'] });
```

- `tint` is an absolute `#rrggbb`. It resolves to a `promptColor` whose `light` is an offset from the material's own base lightness, so the ramp centres on the tint's lightness. `promptColorFromTint(hex, materialId)` returns the same object for your own use.
- Every step of a tinted ramp holds the OKLab hue of the colour asked, so the face reads as that colour from shade to light.
- A `promptColor` with `sat` under `GREY_TINT_SATURATION` (0.12) is a grey: it only darkens or lightens, and no step becomes more colourful than the material's own.
- On a grass block the tint colours the grass on the top and on the side's fringe alike; the soil under the fringe keeps its own colour.
- `palette` is a person's own ramp: two to eight `#rrggbb` colours, darkest first. Every renderer draws with it in place of the material's ramp (copper uses it for metal and patina). A malformed palette is ignored and recorded as `null`. Accents (ore veins, overlays) keep their own colours.

### The finish's parts: `depth`, `dither`, `clutter`

A finish sets four multipliers (`FINISH_CONFIG`). `depth`, `dither` and `clutter` can each be given on their own, from 0 to 3, and replace that part of the finish; left out, the finish's own value applies. `grain` works as before (0 to 100).

```js
generate({ recipe: 'oak_planks', finish: 'balanced', depth: 1.6, dither: 0, clutter: 2 });
```

### A milder tint: `tintStrength` (U21)

`tintStrength` (0 to 1) says how far a tint moves the material's ramp: each step is blended in OKLab from the material's own colour towards the tinted one. 1, the default, is the full tint; 0.5 keeps half of the material's own colouring, so sand stays warm and stone stays cool under a cold tint.

```js
generate({ recipe: 'sand', tint: '#8fd3ff', tintStrength: 0.5 });
```

### Shaped faces: `variant` (U14)

```js
generate({ recipe: 'stone_bricks', variant: 'pillar_side' });
generate({ recipe: 'oak_planks', variant: 'door_top', tint: '#8fd3ff' });
generate({ recipe: 'cobblestone', variant: 'block_front_lit', accent: '#f0a030' });
generate({ recipe: 'obsidian', variant: 'portal', frames: 8, tint: '#8a3ad0' }); // a 16 x 128 strip
```

`FACE_VARIANTS`: `polished`, `pillar_side`, `pillar_top`, `stripped_side`, `stripped_top`, `door_top`, `door_bottom`, `trapdoor`, `block_front`, `block_front_lit`, `portal`, `portal_frame`. Each draws a structured face from the material's own ramp, so a tint, `tintStrength` and `palette` work as on any face. Door windows and trapdoor holes are see-through; `portal` is partly see-through, and with `frames` (1 to 32) it returns the frames as a vertical strip, the way resource packs animate. `block_front_lit` and `portal_frame` glow in `accent` (orange by default for the lit front). These faces belong to one block each, so they repeat block by block rather than tiling seamlessly.

The parity faces work the same way:

- **Bed:** `bed_top`, `bed_side` and `bed_foot`. The blanket is in the material's colour (`wool_red` for a red bed), with a pale pillow and a wooden frame. The side is nine pixels high on two legs.
- **Cake:** `cake_top`, `cake_side`, `cake_inner` and `cake_bottom`. Frosting and sponge come from the material, and berries and filling from `accent`. The side and the inner face are half a block high.
- **Sign:** `sign_board` and `sign_post`, in the material's wood (oak if the material isn't wood). The post is two pixels wide.
- **Job-site fronts:** `worktable_front` (cubbies with tools) and `barrel_front` (staves and two iron hoops), alongside `block_front` and `block_front_lit`.

Unfilled space is see-through.

All of these are recorded in the resolved `recipe` (`palette`, `depth`, `dither`, `clutter`, `tintStrength` are `null` when not given).

### Weapons and items

```js
import { generateItem, listItemTypes, listItemMaterials } from '@blockloom/core';

const item = generateItem({
  type: 'sword',       // sword | axe | pickaxe | shovel | bow | shield
  material: 'diamond', // wood | stone | iron | gold | diamond | netherite | copper | emerald
  seed: 42,
  size: 16,
});
item.rgba;             // transparent RGBA
item.recipe.itemId;    // 'diamond_sword'
item.version;          // ITEM_ENGINE_VERSION
```

Item sprites are deterministic 16×16 templates scaled to 16/32/64. `core/item-golden.json` pins 12 item hashes. `ITEM_ENGINE_VERSION` is separate from the block `ENGINE_VERSION`.

## Items through `generate()` (U7)

```js
import { generate, ITEM_SHAPES } from '@blockloom/core';

generate({ kind: 'item', shape: 'helmet', tint: '#cfcfcf' });
generate({ kind: 'item', shape: 'spawn_egg', promptColor: { hue: 40, sat: 0.4, light: 0.2 }, secondColor: '#2a6a2a' });
generate({ kind: 'item', shape: 'disc', tint: '#2e2e34', secondColor: '#d0344a', seed: 3, size: 32 });
```

`ITEM_SHAPES` lists the 34 shapes: `sword`, `pickaxe`, `axe`, `shovel`, `hoe`, `spear`, `mace`, `knife`, `boomerang`, `gem`, `ingot`, `disc`, `spawn_egg`, `ball`, `bottle`, `flask`, `totem`, `smithing_template`, `pattern_sheet`, `pottery_sherd`, `fruit`, `pie`, `seeds`, `produce`, `boat`, `flag`, `timer`, `glider`, `helmet`, `chestplate`, `leggings`, `boots`, `horse_armor`, `wolf_armor`.

- Colour: `palette`, else `tint` or `colour`, else `promptColor` (its `light` is an offset from mid lightness 0.5, as an item has no material), else `material`, else the shape's own.
- `secondColor` (a `#rrggbb` or a `promptColor`) colours the second part: spots on an egg, a disc's label, a flag's stripe, a pie's filling, a template's motif. Without one, a shape uses its own second colour, or a darker shade of the first.
- Every shape is 16×16 with a see-through one-pixel border and one closed outline colour (the darkest colour drawn), lit from the top left. Armour is the worn piece from the front; horse and wolf armour are the piece alone, from the side.
- The result is `generateItemPicture()`'s, with `recipe.kind: 'item'` and `recipe.shape`. `core/itemshape-golden.json` pins every shape in two colours.

### Trained items

Blockloom can learn an item shape from your pictures: see [training/README.md](../training/README.md).

- `npm run train` learns a small model per shape folder that has pictures. A model holds the examples' centred silhouettes, a per-pixel silhouette map, the main part and a second part (with its own colours), the number of shades and their lightness steps, the hue turn, the light direction, noise, highlights and the outline. The trainer writes them to `core/trained/`.
- `generate({ kind: 'item', shape })` then draws that shape from its model, in the colour asked. Seeds 1 to n take the n examples' silhouettes in turn; later seeds take the blended map. Shapes without pictures keep their drawing.
- `trained: false` forces the drawing; `model` draws from a model you pass. `recipe.trained` records the model's fingerprint.
- `learnItemModel(pictures)`, `drawFromModel(model, { colour, seed })` and `scoreModel(model, pictures)` are pure and work in a browser too.
- `npm run train -- --report` writes a sheet and scores per shape to `docs/training/`.
- A folder is only used with a `SOURCE.md` naming its author and licence. Never use the game's textures.

### Animated items (U8)

```js
generate({ kind: 'item', shape: 'bow', state: 'pulling_1' });
generate({ kind: 'item', shape: 'crossbow_firework' }); // a slot id names the state too
```

`ITEM_STATES` lists them: `bow` (`standby`, `pulling_0` to `pulling_2`), `crossbow` (`standby`, `pulling_0` to `pulling_2`, `arrow`, `firework`) and `shield` (`standby`). The frame (bow limbs and grip, crossbow stock and prod, the shield) is painted last, so its pixels are identical in every state; only the string and what it holds move. `itemFrameMask(shape)` returns those pixels. `core/itemstate-golden.json` pins every state in two colours.

## Paintings and game pictures (U16)

```js
generate({ kind: 'painting', scene: 'sea', width: 32, height: 32, seed: 4 });
generate({ kind: 'painting', scene: 'mountains', width: 64, height: 32, palette: myColours });
generate({ kind: 'item', shape: 'beacon' }); // heart, beacon, generator, card
```

A painting is a framed scene (`PAINTING_SCENES`: `landscape`, `sea`, `night`, `mountains`, `meadow`, `abstract`) built from layered bands (sky lighter towards the horizon, a sun or moon, far and near hills, ground or water) with a one-pixel wooden frame. Width and height are rounded to multiples of 16 (one block each), from 16 to 64. A `palette` replaces the scene's colours: each layer takes a band of it, the ground darkest. The community game pictures (`GAME_PICTURE_SHAPES`: `heart`, `beacon` — a revive beacon, `generator` — a generator mark, `card` — a catalogue card) are item shapes with the usual outline and border. `PAINTING_ENGINE_VERSION = 1.0.0`; `core/painting-golden.json` pins 21 cases.

## Effect icons and particles (U15)

```js
generate({ kind: 'icon', shape: 'heart', tint: '#d0344a' });        // 18 x 18
generate({ kind: 'particle', shape: 'leaf', tint: '#5a9a3a' });     // 8 x 32: four 8 x 8 frames
generateParticle({ shape: 'spark', frames: 6 });                     // 8 x 48
```

Icons (`ICON_SHAPES`: `drop`, `heart`, `star`, `flame`, `swirl`) are 18×18 with a clear one-pixel border and one dark outline, lit from the top left. Particles (`PARTICLE_SHAPES`: `spark` flares and fades, `orb` pulses, `puff` grows and thins, `leaf` spins) are 8×8 frames stacked as a vertical strip, four by default. `ICON_ENGINE_VERSION = 1.0.0`; `core/icon-golden.json` pins 18 cases.

## Masks in fixed greys (U11)

```js
import { generateMask } from '@blockloom/core';

generateMask({ target: 'banner_pattern', shape: 'chevrons' });          // one pale grey on clear
generateMask({ target: 'trim_layer_1', shape: 'studs', greys: myKey }); // only the key's greys
generateMask({ target: 'pot_pattern', shape: 'fish', colour: '#b06a48' });
generateMask({ target: 'glider_wings', colour: '#8a6ab0' });
```

- `banner_pattern` and `shield_pattern` (64×64) draw a `BANNER_SHAPES` shape (`diamond`, `ring`, `chevrons`, `star`, `cross`, `saltire`, `border`, `stripes`, `circle`, `half`, `checks`, `wave`) in one grey (`grey`, default `PATTERN_MASK_GREY` #e4e4e0, MSM's) on the banner's two cloth faces (20×40 at (1,1) and (22,1)) or the shield plate (12×22 at (1,1)); everything else is clear.
- `trim_layer_1` and `trim_layer_2` (64×32) draw a `TRIM_STYLES` style (`bands`, `edges`, `studs`) on the worn armour faces of `armor_layer_1` / `armor_layer_2`, using only the greys given in `greys` (dark to light, at least three). Pass your own trim key; the default `TRIM_KEY_GREYS` is eight even greys around #969696.
- `pot_pattern` (16×16) is a pot face picture (`sun`, `fish`, `leaf`) in clay colours; `glider_wings` (64×32) paints the wing box (u 22, v 0, 10×20×2) in the `cloth` coat.
- `MASK_ENGINE_VERSION = 1.0.0`; `core/mask-golden.json` pins 26 cases.

## Plant and fixture sprites (U13)

```js
generate({ kind: 'plant', shape: 'crop', stage: 2, tint: '#6aa83a', secondColor: '#e0c040' });
generate({ kind: 'plant', shape: 'berry_bush_age_3' }); // a slot id names the stage too
```

`PLANT_KINDS` lists them: `sapling`, `crop` (stages 0 to 3, the same plant growing), `strand`, `stalk`, `lichen` (two colours), `dripleaf`, `pot`, `berry_bush` (ages 0 to 3), `torch`, `lantern`, `chain` and `candle`. They are cut-outs that sit in the world, so they have no outline; `strand`, `stalk` and `chain` run off the top and bottom edges so they join when stacked. Colour works as for items (`tint`, `colour`, `promptColor`, `palette`, `secondColor`). `core/plant-golden.json` pins every shape and stage in two colours.

## Skins on box layouts (U9)

```js
import { generateSkin, SKIN_LAYOUTS, skinFaces } from '@blockloom/core';

generateSkin({ layout: 'humanoid', coat: 'fur', colour: '#8a6a4a', accent: '#e0d0b0', seed: 4 });
generateSkin({ boxes: [{ u: 0, v: 0, w: 8, h: 8, d: 8 }, { u: 28, v: 8, w: 10, h: 16, d: 8 }], width: 64, height: 32, coat: 'scales', colour: '#3a8a5a' });
generateSkin({ width: 64, height: 32, coat: 'smooth', colour: '#c8a080' }); // an even coat over the whole sheet
```

- Each box `{ u, v, w, h, d }` unfolds in the usual box-UV way: `top` and `bottom` (w×d) on row `v` from column `u + d`, then `east` (d×h), `front` (w×h), `west` (d×h) and `back` (w×h) on row `v + d` from column `u`. `skinFaces(box)` returns where each face sits.
- Coats: `fur`, `scales`, `smooth`, `stone`, `slime` (slightly see-through). `accent` is the belly (`fur`, `smooth`: the bottom and the lower front) or the spots (`scales`, `stone`); it defaults to a darker shade of `colour`.
- Every face pixel is mapped to a point on the box in 3D and the coat is drawn from that point, so neighbouring faces agree when the box is folded. Pixels outside every face stay see-through. Tops are lit, bottoms shaded.
- `SKIN_LAYOUTS.humanoid` (64×64) and `SKIN_LAYOUTS.quadruped` (64×32) are ready-made layouts. Leave out `boxes` and `layout` to paint the whole sheet evenly (for variants of any width and height).
- Worn layers (U10) and villager and boat sheets (U12) are named layouts with their own default coat: `armor_layer_1` and `armor_layer_2` (64×32, `metal`), `horse_armor_layer` (64×64) and `wolf_armor_layer` (64×32, `metal`), `villager_robe` (64×64, `cloth`: the body and coat boxes), and `boat_layer` (128×64) and `chest_boat_layer` (128×128), wood all over (`planks`). `metal` draws plates with a lit rim and rivets and puts `accent` on each box's bottom edge as trim; `cloth` draws a weave with folds and puts `accent` on the hem.
- `face: true` puts eyes (a white and a pupil in `eyeColour`) on the front of the `head` box (or the first box), and a mouth, or on animal layouts a snout of the accent with two nostrils; `face: 'mouth'` or `'snout'` picks one. Off by default, so existing skins do not change.
- `SKIN_ENGINE_VERSION = 1.0.0`; `core/skin-golden.json` pins 21 cases.

## Item pictures

```js
import { generateItemPicture, listItemArtKinds, listItemArtMaterials } from '@blockloom/core';

generateItemPicture({ kind: 'ingot', material: 'gold', seed: 3 });
generateItemPicture({ kind: 'potion', colour: '#4fb04f' });
generateItemPicture({ kind: 'gem', palette: ['#101820', '#30485a', '#6a8ca0', '#c8dce6'], size: 32 });
```

17 kinds of transparent 16×16 item: `ingot`, `gem`, `nugget`, `dust`, `shard` (materials); `sword`, `dagger` (weapons); `pickaxe`, `axe`, `shovel`, `hoe` (tools); `fruit`, `bread`, `meat`, `cookie` (food); `potion`, `bottle` (bottles).

- Shapes are built from polygons, thick strokes and ellipses, outlined and lit from the top left. They are drawn in this code, clean-room: no pixels come from any game's textures.
- Colour: `palette` (two to eight colours, darkest first, used as given), else `colour` (`color` also works), else one of 13 `material` presets (`iron`, `gold`, `copper`, `diamond`, `emerald`, `netherite`, `amethyst`, `ruby`, `lapis`, `quartz`, `obsidian`, `stone`, `wood`), else the kind's own. A colour becomes a six-step OKLab ramp (`itemRamp(hex)`) that keeps its hue, with a small warm/cool shift.
- `seed` picks a variant (gem cut, blade length, ingot pitch, fruit shape); `size` 32 and 64 are whole-pixel scales.
- `ITEM_ART_ENGINE_VERSION = 1.2.0`; `core/itemart-golden.json` pins 25 hashes and `core/itemshape-golden.json` 68; `node scripts/itemart-goldens.mjs` lists moved cases (`--write` to accept them).

`generateItem()` above is unchanged but deprecated: use `generate({ kind: 'item', shape })`. `generateItemPicture()` stays as the lower-level call that `generate()` uses.

## Item motif sheets

```js
import { listItemThemes, generateItemThemeSheet, generateItemMotif } from '@blockloom/core';

listItemThemes().forEach((t) => console.log(t.id, t.motifs.length));
const sheet = generateItemThemeSheet({ themeId: 'royal_sword', seed: 42, size: 16 });
sheet.motifs.length; // 16
generateItemMotif({ themeId: 'rune_shield', motifId: 'crescent_glyph', size: 16 }).recipe.motifName;
```

Five component-built families, 16 motifs each:

- `royal_sword` — blade, guard, grip, pommel, gem, inlay
- `runic_pickaxe` — head arc, binding, rune script, haft, gem
- `jade_axe` — lobe/wedge head, bronze edge, binding, inset, haft
- `celestial_bow` — limb arc, string, grip, filigree, tip ornament
- `rune_shield` — rim, frame, ward, glyph, boss

All sprites are transparent 16×16 cut-outs drawn with the same style rules as the Bloxal reference sets: an 11-step colour ramp per material, directional light with a bright lit edge and a near-black shaded edge, and per-component material assignment. `ITEM_THEME_ENGINE_VERSION = 1.0.0`; `core/itemtheme-golden.json` pins 80 hashes. Sizes 32/64 are whole-pixel scales, not native detail.

## Theme sheets

```js
import { THEMES, detectTheme, generateThemeSheet, generateThemeMotif } from '@blockloom/core';

detectTheme('black and white checkerboard tiles with brass trim'); // 'brass_checker'
const sheet = generateThemeSheet({ themeId: 'brass_checker', seed: 42, size: 16 });
sheet.motifs.length; // 16
sheet.motifs[0].recipe.motifName;
```

Four families, each with 16 distinct motif slots:

- `brass_checker`
- `gold_marble`
- `aztec_temple`
- `celestial`

`THEME_ENGINE_VERSION = 1.0.0`; `core/theme-golden.json` pins 16 hashes.

## Prompt themes

The parser recognises a small semantic theme layer:

- `celestial` — words such as `heaven`, `city of heaven`, `celestial`, `sky city`, `above the clouds`, `angelic`, `nimbus`, `halo`.
- If no material is named, it resolves to **Marble** (`#bfbcb8` base) and adds a sky-blue accent plus a restrained blue-white vein overlay.
- The resolved `recipe.theme` is recorded in JSON and cache metadata.

This is the first theme-specific path. It is not yet a full 16-motif architectural generator.

## Other exports

```js
parsePrompt('oxidized copper block');
// { materialId: 'oxidized_copper', modifiers: [], color: null, ... }

listMaterials(); // 96 recipes: stone, glass, stained glass, wool, concrete, metals, copper stages, leaves, ores, deepslate ores…
listModifiers(); // effect vocabulary
listItemTypes();
listItemMaterials();
ENGINE_VERSION;  // '2.0.0'
```

## Browser worker

The core uses no DOM, so it runs directly in a worker:

```js
// texture.worker.js
import { generate } from '/core/index.js';

self.onmessage = (event) => {
  const texture = generate(event.data);
  self.postMessage({
    width: texture.width,
    height: texture.height,
    rgba: texture.rgba,
    recipe: texture.recipe,
    version: texture.version,
  }, [texture.rgba.buffer]);
};
```

```js
const worker = new Worker('/texture.worker.js', { type: 'module' });
worker.onmessage = ({ data }) => {
  const image = new ImageData(new Uint8ClampedArray(data.rgba), data.width, data.height);
  ctx.putImageData(image, 0, 0);
};
worker.postMessage({ prompt: 'frosted oak planks', seed: 9, size: 32, face: 'side' });
```

## Node

```js
import { generate } from '@blockloom/core';
import { writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';

const texture = generate({ prompt: 'red concrete', seed: 12, size: 16, face: 'side' });
const png = new PNG({ width: texture.width, height: texture.height });
png.data = Buffer.from(texture.rgba);
await writeFile('red_concrete.png', PNG.sync.write(png));
```

No `pngjs` is included in core; any PNG encoder works. The Blockloom bridge includes a dependency-free one in `server/png.mjs`.

## Golden hashes

`core/golden.json` is the machine-readable source of truth used by the golden tests. MSM can read it for its own seed tests:

```js
import golden from '@blockloom/core/golden.json' with { type: 'json' };
// { engineVersion, seed, hash: 'sha256', cases: [{ prompt, face, size, tint?, palette?, depth?, dither?, clutter?, hash }] }
```

## Determinism and versioning

- Same `recipe`, `seed`, `size`, `face`, `finish`, `grain`, `contrast`, `hue`, `tint`, `palette`, `depth`, `dither`, `clutter` and `ENGINE_VERSION` → identical bytes.
- `ENGINE_VERSION` increases whenever renderer output changes; [CHANGELOG.md](../CHANGELOG.md) lists which goldens moved and why.
- `tests/golden.test.mjs` pins SHA-256 hashes for 25 cases, including tinted, palette and finish-part cases.
- `node scripts/core-goldens.mjs` lists every case that moved; `--write` accepts them and records the engine version.
- Do not compare hashes across engine versions without regenerating goldens.

## Recipes as data

[`core/data.js`](../core/data.js) contains the recipe vocabulary:

- 96 materials
- 9 UI families
- 11 effects
- 19 colour words
- 3 finishes

Another app can read `MATERIALS`, `MATERIAL_GROUPS`, `FINISHES`, and `MODIFIERS` directly to build its own picker.

New families include bricks, glass and 16 stained glass colours, 16 wool colours, 16 concrete colours, metal blocks, four copper ageing stages, transparent cut-out leaves, and a deepslate ore for each of the six ores (`deepslate_gold_ore` … `deepslate_lapis_ore`, `host: 'deepslate'`; prompts such as `deepslate diamond ore`).

## Tiling

Every material tiles on every face and finish. `tests/tiling.test.mjs` checks all 96 materials × side/top/bottom × three finishes, and a set of tinted faces: averaged over eight seeds, the wrapped edge (last column against the first, last row against the first) may be no harsher than the harshest boundary inside the tile, in OKLab over seen pixels and in alpha. Pattern lines that repeat at the tile's period (mortar, board joints) count as inside boundaries. A gradient control proves the check catches a seam. The grass side is checked side by side only, as grass sits above soil by design.

Cell lattices sit half a cell off, and bricks, planks and prismarine half a unit off, so the tile's edge runs through features rather than along their rims. The repeat is the same; a seam measure that compares the edge pairs of one picture with its inside pairs (such as MSM's seam score) then reads close to 1 for patterned faces.

`tests/quality.mjs` holds the OKLab checks used by the tests (colour count, value levels and spread, seam score, speckle, tint hue error); they follow the measures MCSuperMods applies to Blockloom output.

## Licence and credit

MIT. Credit: **Blockloom / Lelouch**. The MIT licence in the repository root applies.

## Release

Tag: `core-v1.17.0`

## Next generators

The generators beyond block faces (items, animated items, plants, skins, worn layers, masks, shaped faces, icons, particles and paintings) are listed above. Each has its own engine version and goldens. To see them all at once, look at the contact sheets in [docs/sheets/](sheets/README.md).
