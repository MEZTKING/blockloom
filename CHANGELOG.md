# Changelog

## @blockloom/core 1.17.0 (tag `core-v1.17.0`)

No golden moved: with no training pictures yet, every item draws as before.

### Added

- **Training system for item pictures.**
  - **Folders:** `training/items/<shape>/` has one folder per item shape. `training/README.md` says where pictures go: 16×16 PNG, see-through background, `SOURCE.md` with `Author:` and `Licence:`.
  - **The rule:** only pictures you drew or may use, never the game's textures. The trainer refuses a folder without a proper `SOURCE.md` and says why. It leaves out pictures of the wrong size or without a see-through background.
  - **Training:** `npm run train` (`scripts/train.mjs`) learns a model per shape and writes `core/trained/items/<shape>.json` and `core/trained/index.js`. Models are small and deterministic, and need no network or neural network.
  - **Report:** `npm run train -- --report` writes a sheet per shape (the training pictures, then eight variants in three colours) and scores (silhouette overlap, palette distance, clear border, closed outline) to `docs/training/`.
  - **Drawing:** `generate({ kind: 'item', shape })` draws from a shape's model when there is one. `trained: false` forces the hand-written drawing, `model` draws from a given model, and `recipe.trained` records which model was used.
  - **Exports:** `learnItemModel`, `drawFromModel`, `scoreModel`, `modelHash`, `LEARN_FORMAT` and `TRAINED_ITEMS`. `scripts/lib/png-read.mjs` reads PNGs without dependencies.
  - **Tests:** synthetic pictures only. They check the PNG round trip, the provenance refusals, left-out pictures, that an empty folder changes nothing, the leave-one-out silhouette overlap, recolouring of the main part while the second part keeps its colour, order independence, and that training twice writes the same bytes.
- Once pictures are trained, trained shapes draw differently from the hand-written ones: raise `ITEM_ART_ENGINE_VERSION` and accept the moved goldens.
- **Later:** the same for blocks (`training/blocks/<material>/`), plants and skins, and MSM's "My style" feeding the same model format.

## @blockloom/core 1.16.0 (tag `core-v1.16.0`)

Item art goes to **1.2.0**.

### Changed (output moved)

These follow MSM's look at every shape at 8×:

- `boat`: a hull seen from the side, with the bow and stern rising at the ends, a lit gunwale, planked sides and a paddle laid across.
- `mace`: a studded head, with a wrapped grip and a pommel.
- `horse_armor`: a flat barding panel seen side-on, with a saddle-cloth top edge, the neck plate rising at one end, a scalloped hem, rivets and a leather strap (second colour, brown by default).
- `wolf_armor`: a plated vest seen from above, with a collar, two buckled straps across it and rivets.
- `crop` stage 0: three short sprouts with a pair of leaves each.
- Moved: `core/itemshape-golden.json` cases for mace, boat, horse_armor and wolf_armor (8), and `core/plant-golden.json` cases for crop stage 0 (2).

### Added

- **Contact sheets:** `node scripts/contact-sheets.mjs` writes every family at 8× to `docs/sheets/`, and `docs/sheets/README.md` says what's in each sheet.
- **Skin faces:** `generateSkin({ face, eyeColour })` puts eyes on the head box's front, plus a mouth or a snout with nostrils on animal layouts. It's off by default, so no skin golden moved. There are 2 new skin goldens and a test that the face stays on the head front.
- **U14 parity faces:** `bed_top`, `bed_side`, `bed_foot`, `cake_top`, `cake_side`, `cake_inner`, `cake_bottom`, `sign_board`, `sign_post`, `worktable_front` and `barrel_front`, drawn from the material's own ramp. Where the shape doesn't fill the block, the rest is see-through. There are 6 new block goldens; no golden moved.

## @blockloom/core 1.15.0 (tag `core-v1.15.0`)

New painting engine **1.0.0**. Item art stays at 1.1.0: the game pictures are new shapes and no existing item moved. This release only adds; no golden moved.

### Added

- **Paintings (U16):** `generate({ kind: 'painting', scene, width, height, palette, seed })` and `generatePainting()`.
  - Six scenes: `landscape`, `sea`, `night`, `mountains`, `meadow` and `abstract`, built from layered bands with a wooden frame.
  - Width and height go in 16-pixel steps, from 16 to 64.
  - A `palette` replaces the scene's colours.
- **Game pictures (U16):** item shapes `heart`, `beacon` (revive beacon), `generator` (generator mark) and `card` (catalogue card), listed in `GAME_PICTURE_SHAPES`.
- **`core/painting-golden.json`** pins 21 cases. Tests check the sizes, the frame, the palette and the game pictures' border and outline.

## @blockloom/core 1.14.0 (tag `core-v1.14.0`)

New icon engine **1.0.0**. This release only adds: no golden moved.

### Added

- **Effect icons (U15):** `generate({ kind: 'icon', shape })` and `generateIcon()` draw an 18×18 `drop`, `heart`, `star`, `flame` or `swirl`, with a clear border and one dark outline.
- **Particles (U15):** `generate({ kind: 'particle', shape, frames })` and `generateParticle()` draw an 8×8 `spark`, `orb`, `puff` or `leaf` in `frames` frames, four by default, stacked as a vertical strip.
- `ICON_SHAPES`, `PARTICLE_SHAPES` and `ICON_ENGINE_VERSION`.
- **`core/icon-golden.json`** pins 18 cases. Tests check the icon border and outline, and that particle frames change.

## @blockloom/core 1.13.0 (tag `core-v1.13.0`)

The block engine stays at **2.0.0**. This release only adds: no golden moved, and 8 were added.

### Added

- **Shaped faces, `generate({ variant })` (U14):** each is drawn from the material's own ramp, so tints and palettes apply.
  - Stone: `polished`, `pillar_side` and `pillar_top`.
  - Wood: `stripped_side` and `stripped_top`.
  - Doors: `door_top` (see-through windows), `door_bottom` and `trapdoor` (see-through holes).
  - `block_front` and `block_front_lit`, a furnace-like front glowing in `accent`.
  - `portal`, partly see-through. With `frames`, it returns a vertical strip of animation frames.
  - `portal_frame`.
- `FACE_VARIANTS`. Tests check transparency, palette use, the portal strip and the lit glow. The golden test reads `variant`, `frames` and `accent`.

### Not yet

- Of U14, the vanilla-parity bed, cake, sign and job-site faces are still to come.

## @blockloom/core 1.12.0 (tag `core-v1.12.0`)

New mask engine **1.0.0**. This release only adds; no golden moved.

### Added

- **`generateMask({ target, shape, grey | greys | colour, seed })` (U11):**
  - `banner_pattern` and `shield_pattern`: 12 shapes in one grey (default MSM's #e4e4e0), on the cloth or plate faces only.
  - `trim_layer_1` and `trim_layer_2`: `bands`, `edges` or `studs`, in the given trim-key greys only, on the worn armour faces.
  - `pot_pattern`: `sun`, `fish` or `leaf`.
  - `glider_wings`: the wing box in cloth.
- `MASK_TARGETS`, `BANNER_SHAPES`, `TRIM_STYLES`, `POT_PICTURES`, `PATTERN_MASK_GREY`, `TRIM_KEY_GREYS` and `MASK_ENGINE_VERSION`.
- **`core/mask-golden.json`** pins 26 cases. Tests check that patterns use one grey inside their faces, and trims use only key greys on armour faces.

## @blockloom/core 1.11.0 (tag `core-v1.11.0`)

Adds only; no golden moved. The skin engine stays at 1.0.0.

### Added

- **Worn layers (U10):** named skin layouts, each with its own default coat.
  - `armor_layer_1` (helmet, chest, arms and boots) and `armor_layer_2` (waist and legs) are 64×32.
  - `horse_armor_layer` is 64×64 and `wolf_armor_layer` is 64×32. Their boxes come from MSM's layouts.
  - New coat `metal`: plates with a lit rim and rivets, with `accent` as trim on each box's bottom edge.
- **Villager and boat sheets (U12):**
  - `villager_robe` is 64×64, with the body and coat boxes MSM uses, and the new `cloth` coat (weave, folds, `accent` on the hem).
  - `boat_layer` (128×64) and `chest_boat_layer` (128×128) are wood all over, with the new `planks` coat. Pass `boxes` if you want only the faces painted.
- 7 new skin goldens (19 in all), and a test of the named layouts' sizes, coats and face positions.

## @blockloom/core 1.10.0 (tag `core-v1.10.0`)

Adds only; no golden moved. Item art stays at 1.1.0; plant sprites share its version.

### Added

- **`generate({ kind: 'plant', shape, stage, ... })` (U13).** It draws `sapling`, `crop` (stages 0 to 3), `strand`, `stalk`, `lichen` (two colours), `dripleaf`, `pot`, `berry_bush` (ages 0 to 3), `torch`, `lantern`, `chain` and `candle`.
  - These are cut-out sprites with no outline. Strands, stalks and chains run off the top and bottom edges so they join when stacked.
  - Slot ids such as `crop_stage2` or `berry_bush_age_3` work as the shape.
  - `PLANT_KINDS` lists the shapes, and `generatePlantSprite()` is the lower-level call.
- **`core/plant-golden.json`** pins 36 cases. Tests check that crops and bushes grow from stage to stage, and that stacking shapes reach both edges.

## @blockloom/core 1.9.0 (tag `core-v1.9.0`)

New skin engine **1.0.0**. The block engine (2.0.0) and item art (1.1.0) are unchanged; this release only adds, and no golden moved.

### Added

- **`generateSkin({ boxes | layout, width, height, coat, colour, accent, seed })` (U9).** It paints a coat (`fur`, `scales`, `smooth`, `stone` or `slime`) onto each box's six faces at their usual box-UV places. Pixels outside the faces stay see-through.
  - The coat is drawn from points on the box in 3D, so the edges agree when a box is folded.
  - `accent` is the belly or the spots.
  - Without boxes, the coat covers the whole sheet evenly, at any width and height.
- `SKIN_LAYOUTS` (`humanoid` 64×64 and `quadruped` 64×32), `SKIN_COATS`, `skinFaces(box)` and `SKIN_ENGINE_VERSION`.
- **`core/skin-golden.json`** pins 12 cases. Tests check painted faces and see-through gaps, even sheets, every layout inside its sheet, and that the coat agrees across a fold.

## @blockloom/core 1.8.0 (tag `core-v1.8.0`)

Item art stays at **1.1.0**, and the block engine at **2.0.0**. This release only adds: no golden moved.

### Added

- **Animated item states (U8):** `generate({ kind: 'item', shape: 'bow' | 'crossbow' | 'shield', state })`. A slot id such as `bow_pulling_2`, `crossbow_arrow` or `crossbow_firework` also works as the `shape`.
  - The states are `standby` and `pulling_0` to `pulling_2`, plus `arrow` and `firework` for the crossbow.
  - Each frame is painted last, so its pixels are identical in every state; only the string, arrow, bolt or rocket moves.
  - `ITEM_STATES` lists the states, and `itemFrameMask(shape)` returns the frame's pixels.
  - The shield is a heater shape from the front: metal rim and boss, with a field in the second colour.
- **`core/itemstate-golden.json`** pins all 11 states in two colours (22 cases). A test checks that every state keeps its frame and a clear border.

## @blockloom/core 1.7.0 (tag `core-v1.7.0`)

Item art **1.1.0** (was 1.0.0). The block engine stays at 2.0.0: no block golden moved, and one was added.

### Added

- **`generate({ kind: 'item', shape, tint | promptColor | colour | palette, secondColor, seed, size })` (U7).** It draws the 34 shapes MSM names, listed in `ITEM_SHAPES`. 25 are new: `spear`, `mace`, `knife`, `boomerang`, `disc`, `spawn_egg`, `ball`, `flask`, `totem`, `smithing_template`, `pattern_sheet`, `pottery_sherd`, `pie`, `seeds`, `produce`, `boat`, `flag`, `timer`, `glider`, `helmet`, `chestplate`, `leggings`, `boots`, `horse_armor` and `wolf_armor`. Every shape is drawn clean-room in code.
- **`secondColor`** colours a shape's second part. Without one, a shape uses its own second colour or a darker shade of the first.
- **`tintStrength` (U21):** from 0 to 1, how far a tint moves a material's ramp. Each step is blended in OKLab from the material's own colour towards the tinted one, so a milder tint keeps sand warm and stone cool. Left out, it is 1 and output does not move. The bridge passes it through. New block golden: sand side with a Frost tint at strength 0.5.
- **`core/itemshape-golden.json`** pins every shape in two colours (68 cases). `tests/itemshape.test.mjs` checks the transparent border and the closed outline for every shape, in five colours and four seeds.

### Changed (output moved)

- Every item keeps a see-through one-pixel border; sword, fruit, potion, bottle and dust moved inwards.
- An item has one outline colour: the darkest outline shade of its parts. Before, each part had its own, so a tool's wooden handle had a brown outline.
- Moved in `core/itemart-golden.json` (15 of 25): `dust`, `sword`, `dagger`, `pickaxe`, `axe`, `shovel`, `hoe`, `fruit`, `cookie`, `potion` and `bottle` in their own colours, plus `sword`/diamond, `pickaxe`/netherite, `potion`/#4fb04f and `axe`/gold at 32 px.

### Deprecated

- `generateItem()` (fixed templates): use `generate({ kind: 'item', shape })`. It still works and its goldens are unchanged. `generateItemPicture()` stays as the lower-level call behind `generate({ kind: 'item' })`.

## @blockloom/core 1.6.0 (tag `core-v1.6.0`, 2026-12-06)

Block engine **2.0.0** (was 1.0.0 up to core 1.5.0). Item pictures are new at **1.0.0**. `generateItem()` (item engine 1.0.0), the item motif sheets (1.0.0) and the theme sheets (1.0.0) did not change.

### Fixed

- **`generate({ tint })` drew every pixel black (U1).** The tint became `{ h, s, l }`, while the palette reads `{ hue, sat, light }`. A tint now resolves to `{ hue, sat, light, tint }`, with `light` measured from the material's base lightness. The bridge had its own conversion, which measured from 0.5; it now uses the core's.
- **Grey tints added colour (U5).** Every tint was lifted to at least 0.24 saturation. A `promptColor` under 0.12 saturation (`GREY_TINT_SATURATION`) now only darkens or lightens, and no step becomes more colourful (in OKLab chroma) than the material's own.
- **Light tints flattened faces.** Ramps that ran past white or black merged several steps into one colour; they now keep every step distinct. A tinted oak_log side had 3 colours and a lightness spread of 0.04; it now has 6 to 8 and 0.19.
- **Tinted grass side.** The tint used to colour the soil; now it colours the grass fringe with the same ramp as the top, and the soil stays soil.
- **Tint hue.** Tinted ramps hold the OKLab hue of the colour asked at every step. The worst hue error over MSM's four theme colours is now about 1° for every material except the grass side, whose soil stays untinted on purpose (it was up to 73° on oxidised copper and 9° on the log side).
- **A brick crossing the tile edge** took two tones; it now takes one.

### Changed (output moved)

Measured with MSM's checks (worst over own colours, Ruby, Frost, Moss and Amber, seeds 1 to 4, three finishes, 16 px, side face):

| face | colours | spread | seam (worst picture) | speckle | tint error ° | pixels seen |
|---|---|---|---|---|---|---|
| copper_block | 19–96 → 4–5 | 0.04 → 0.19 | 0.37 → 0.54 | 0.02 → 0.07 | 8.7 → 0.5 | |
| exposed_copper | 21–100 → 6–7 | 0.03 → 0.17 | 0.39 → 0.56 | 0.02 → 0.05 | 22.8 → 0.7 | |
| weathered_copper | 11–98 → 5–7 | 0.03 → 0.17 | 0.40 → 0.82 | 0.02 → 0.06 | 41.5 → 0.8 | |
| oxidized_copper | 8–57 → 4–7 | 0.03 → 0.16 | 0.41 → 0.67 | 0.02 → 0.02 | 73.3 → 1.1 | |
| oak_log | 3–5 → 6–8 | 0.04 → 0.19 | 0.75 → 0.36 | 0.00 → 0.01 | 9.1 → 0.9 | |
| leaves_cutout | 5–8 → 5–8 | 0.11 → 0.11 | 0.75 → 0.56 | 0.09 → 0.04 | 3.9 → 0.2 | 93 → 171 |
| stone | 4–7 → 6–8 | 0.09 → 0.15 | 0.64 → 0.72 | 0.04 → 0.01 | 4.8 → 0.4 | |
| sand | 3–5 → 5–6 | 0.07 → 0.14 | 0.61 → 0.52 | 0.01 → 0.03 | 5.5 → 0.8 | |
| gravel | 5–8 → 8 | 0.11 → 0.21 | 0.55 → 1.00 | 0.04 → 0.04 | 2.2 → 1.0 | |
| cobblestone | 19–23 → 21–23 | 0.26 → 0.30 | 0.37 → 1.00 | 0.04 → 0.04 | 5.9 → 4.2 | |
| bricks | 31–35 → 31–34 | 0.29 → 0.29 | 0.48 → 1.00 | 0.01 → 0.01 | 2.6 → 1.7 | |

The seam column is the worst single picture. For a face with sparse, strong features (bark ridges, sheen bands, leaf gaps) that number mostly reflects how few edge pairs one picture has. Averaged over 100 seeds, the per-picture score is 0.90 for oak_log and 0.95 for copper_block. `tests/tiling.test.mjs` checks the tiling structurally.

- **Copper (all four stages):** a sheet with a diagonal sheen and small hammer marks, on a short ramp of at most seven colours. Patina comes from its own ramp, gathers in creases, spreads with each stage (about 19%, 58% and 93% of the face) and follows the tint. A despeckle pass that respects the tile wrap keeps short ramps clean.
- **leaves_cutout:** overlapping leaf clumps lit from the top left, with see-through gaps, instead of one stray shape.
- **oak_log side:** wandering vertical bark ridges with dark crevices and lit edges.
- **Stone, dirt, sand, grass top and gravel** each have their own structure, so they stay apart in a tint: chiselled dashes, crumbly clods with paired crumbs, diagonal ripples, blade strokes, and outlined pebbles.
- **Ores:** veins are lit in zones instead of a per-pixel checker. Veins of radius two or more cast an unbroken dark shadow on the lower right, so they read on light and cold-tinted rock. Ore speckle is lower than before for every ore (gold 0.15 → 0.09, lapis 0.19 → 0.16).
- **Flecks** take the accent step that stands out from the rock under them, so they stay visible on cold tints. Ore vein steps closer than 0.17 OKLab lightness to the rock's middle shade are moved away from it, so every deepslate ore vein differs from its body by at least 0.15 in every theme colour.
- **Phase:** cell lattices sit half a cell off, and bricks, planks and prismarine half a unit off, so the tile edge runs through features. The repeat looks the same.

### Added

- **`palette` (U2):** two to eight `#rrggbb` colours, darkest first, used by every renderer as its ramp.
- **Deepslate ores (U3):** `deepslate_gold_ore`, `deepslate_diamond_ore`, `deepslate_redstone_ore`, `deepslate_emerald_ore`, `deepslate_copper_ore` and `deepslate_lapis_ore` (`host: 'deepslate'`), with prompt words and resource-pack paths. That makes 96 materials.
- **`depth`, `dither` and `clutter` (U4):** each from 0 to 3, each replacing that part of the finish.
- **`tiles` on every material (U6):** `'both'` (every material but one) or `'horizontal'` (`grass_block`, whose side has grass above soil). The tiling test checks each material against its flag.
- **Tiling test (U6):** `tests/tiling.test.mjs` covers every material, face and finish. `tests/quality.mjs` holds the OKLab checks.
- **Item pictures:** `generateItemPicture()`, `listItemArtKinds()`, `listItemArtMaterials()`, `itemRamp()` and `ITEM_ART_ENGINE_VERSION` (1.0.0). It draws 17 kinds of clean-room 16×16 item, pinned by `core/itemart-golden.json`.
- **Exports:** `promptColorFromTint(hex, materialId)` and `GREY_TINT_SATURATION`. Types for all of the above are in `index.d.ts`.
- **Golden tooling:** `scripts/core-goldens.mjs` and `scripts/itemart-goldens.mjs` list the cases that moved; `--write` accepts them knowingly.

### Goldens

`core/golden.json` (engine 2.0.0, seed 20261124) has 26 cases, 6 of them new: tinted stone, tinted oak planks top, oak log side with a Frost tint, deepslate diamond ore, palette cobblestone, and oak planks with depth 1.6, dither 0 and clutter 2.

Of the 20 cases from engine 1.0.0, 18 moved:

| case | why |
|---|---|
| mossy cobblestone with tiny cyan crystals | cell phase |
| cracked deepslate with glowing amber veins | crack phase, fleck contrast |
| frosted oak planks (32) | board phase |
| ancient gilded stone (top) | new stone structure |
| red stained glass | colour words hold their OKLab hue |
| oxidized copper block | new copper |
| cutout leaves | new leaves |
| iron block (top, 32) | ramp no longer clips at white |
| blue concrete | colour words hold their OKLab hue |
| nether bricks | ramp no longer clips at black; brick phase |
| rugged sand | new sand structure |
| smooth snow (32) | ramp no longer clips at white |
| ice | cell phase |
| gold ore | stone structure, vein shading and shadow |
| white wool | grey colour word no longer tints it green; ramp no longer clips |
| grass block (top) | blade strokes |
| oak log (side, 32) | bark ridges |
| prismarine | slab phase |

Two kept their hash: **diamond block** and **terracotta (bottom)**.
