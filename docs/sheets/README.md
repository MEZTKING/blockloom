# Contact sheets

Every family the core draws, at 8× on a checked ground (the checks show through see-through pixels). Regenerate with `node scripts/contact-sheets.mjs` after a change; the pictures are deterministic, so an unchanged engine writes the same files.

| Sheet | What it shows, in reading order |
|---|---|
| [blocks.png](blocks.png) | All 96 materials, side face, own colours, seed 1, in `listMaterials()` order. |
| [blocks-tinted.png](blocks-tinted.png) | One row each for stone, cobblestone, dirt, sand, gravel, grass block (side), oak log, oak planks, bricks, copper block, oxidised copper, cut-out leaves and deepslate diamond ore. Columns: own colours, Ruby, Frost, Moss, Amber. |
| [faces.png](faces.png) | The shaped faces (`variant`), in `FACE_VARIANTS` order. |
| [items.png](items.png) | The 34 item shapes, then the 4 game pictures, in `ITEM_SHAPES` order. Each shape in three colours: its own, red, blue. |
| [item-states.png](item-states.png) | Bow: standby, then pulling 0 to 2. Crossbow: standby, pulling 0 to 2, arrow, firework. Then the shield. |
| [plants.png](plants.png) | Sapling, crop (stages 0 to 3), strand, stalk, lichen, dripleaf, pot, berry bush (ages 0 to 3), torch, lantern, chain, candle. |
| [skins.png](skins.png) | First row: humanoid smooth and furred with faces, then a quadruped furred with a face. Second row: a quadruped scaled with a face, armour layers 1 and 2. Third row: horse armour, wolf armour, villager robe. |
| [icons.png](icons.png) | Effect icons: drop, heart, star, flame, swirl (18×18). |
| [particles.png](particles.png) | Spark, orb, puff and leaf, each as a strip of its four 8×8 frames. |
| [paintings.png](paintings.png) | Landscape 32×16, sea 32×32, night 16×16, mountains 64×32, meadow 32×16, abstract 32×32. |
