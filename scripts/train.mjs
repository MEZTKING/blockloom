#!/usr/bin/env node
/* Learn item models from the pictures in training/ and write them to core/trained/.
 *   npm run train               train every shape folder that has pictures
 *   npm run train -- --report   also write a sheet and scores per shape to docs/training/
 * Works with empty folders: then there are no models and every item keeps its drawing. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { trainItems, writeModels, writeReport } from './lib/train-lib.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const result = trainItems(join(root, 'training'));

for (const [shape, problems] of Object.entries(result.problems)) {
  console.log(`${shape}: some pictures were left out:`);
  for (const problem of problems) console.log(`  - ${problem}`);
}
for (const [shape, reason] of Object.entries(result.refused)) console.log(`${shape}: not trained, because ${reason}`);
for (const [shape, model] of Object.entries(result.models)) {
  const note = model.examples < 3 ? ' (fewer than 3 pictures: add more for a steadier model)' : '';
  console.log(`${shape}: learned from ${model.examples} picture${model.examples === 1 ? '' : 's'}${note}`);
}

const { changed, hashes } = writeModels(join(root, 'core'), result.models);
const trained = Object.keys(hashes);
console.log(trained.length ? `${trained.length} model(s) written to core/trained/.` : 'No pictures yet: no models; every item keeps its hand-written drawing.');
if (changed) {
  console.log('The models changed, so trained items will draw differently: raise ITEM_ART_ENGINE_VERSION in core/itemart.js and accept the moved goldens with `node scripts/itemart-goldens.mjs --write`.');
}
if (process.argv.includes('--report')) {
  writeReport(join(root, 'docs', 'training'), result);
  console.log('Report written to docs/training/report.md.');
}
if (Object.keys(result.refused).length) process.exitCode = 1;
