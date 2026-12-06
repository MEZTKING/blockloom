# Training pictures

Blockloom can learn how an item should look from pictures you give it. Put example pictures in the shape's folder, run the trainer, and from then on `generate({ kind: 'item', shape })` draws that shape the way your pictures do: the same silhouette, number of shades, lighting, outline and highlights, in any colour asked for. Shapes without pictures keep their hand-written drawing.

## Where to put pictures

```
training/items/<shape>/your-picture.png
training/items/<shape>/SOURCE.md
```

There is one folder per item shape: `sword`, `pickaxe`, `axe`, `shovel`, `hoe`, `spear`, `mace`, `knife`, `boomerang`, `gem`, `ingot`, `disc`, `spawn_egg`, `ball`, `bottle`, `flask`, `totem`, `smithing_template`, `pattern_sheet`, `pottery_sherd`, `fruit`, `pie`, `seeds`, `produce`, `boat`, `flag`, `timer`, `glider`, `helmet`, `chestplate`, `leggings`, `boots`, `horse_armor`, `wolf_armor`, `heart`, `beacon`, `generator` and `card`.

Each picture must be:

- a **PNG**, **16 × 16** pixels, not interlaced;
- on a **see-through background**: only the item is drawn;
- **one item per picture**, in roughly the same pose as the others in its folder, for example a sword's blade pointing to the top right.

Three or more pictures per shape give a steadier result; 8 to 20 is better. They may be in any colours: the trainer learns the shading and recolours the main part to the colour asked. A second part in its own colours, such as a wooden handle, keeps the colours your pictures give it.

## The rule: only pictures you may use

Only use pictures you drew yourself, or ones whose maker lets you use them. **Never** use Minecraft's own textures, or a resource pack copied from the game or from someone else without permission. This is Blockloom's and MCSuperMods' clean-room rule.

Every folder with pictures needs a `SOURCE.md` (copy `training/SOURCE.template.md`) with two lines:

```
Author: <who made the pictures>
Licence: <the licence, for example: my own work, or CC0>
```

The trainer will not use a folder without them, and says why.

## Train

```bash
npm run train                # learn every folder that has pictures
npm run train -- --report    # also write docs/training/: a sheet and scores per shape
```

The trainer writes small models to `core/trained/items/<shape>.json` and `core/trained/index.js`. Look at `docs/training/<shape>.png`: the first row is your pictures, then eight drawn variants in the model's own colour, red and blue. Scores in `docs/training/report.md`:

- silhouette overlap (1 is the same shape);
- palette distance (0 is the same colours);
- whether every variant keeps a clear border and a closed outline.

Once the models are right, commit `training/`, `core/trained/` and the moved goldens. Trained items draw differently from the hand-written ones, so this is a new item art version: raise `ITEM_ART_ENGINE_VERSION` in `core/itemart.js`, then run `node scripts/itemart-goldens.mjs --write`.

To draw a shape without its model, pass `trained: false`. To draw from a model you hold yourself, for example one learned in an app, pass `model`.

## Later

The same layout is planned for blocks (`training/blocks/<material>/`), plants and skins.
