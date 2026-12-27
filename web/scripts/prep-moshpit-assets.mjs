/**
 * Turns a sheet exported from Joshua's Moshpit sheet editor into the data
 * the worker plays it from.
 *
 *   node web/scripts/prep-moshpit-assets.mjs "<folder>/OGSheet1.json" moshpitOne
 *
 * writes worker/src/families/moshpitOneData.ts: who stands on which
 * cells, how strong each is, and the room every cell is in. The export
 * names a cell by its four flips ("1100"), which read as a binary number
 * is the cell number the engine uses (see shared/src/moshpit.ts).
 *
 * Only the editor's compact layout is handled: a four by four grid with
 * nothing hanging over its edge. The art is not handled yet.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [source, name] = process.argv.slice(2);
if (!source || !name || !/^[a-z][A-Za-z0-9]*$/.test(name)) {
  console.error('usage: node web/scripts/prep-moshpit-assets.mjs <sheet.json> <camelCaseName>');
  process.exit(2);
}

const fail = (problem) => {
  console.error(`${source}: ${problem}`);
  process.exit(1);
};

const sheet = JSON.parse(readFileSync(source, 'utf8'));
if (sheet.format !== 'total-tossup-moshpit.sheet') fail(`is a "${sheet.format}", not a Moshpit sheet`);
if (sheet.version !== 2) fail(`is version ${sheet.version} of the format; this reads version 2`);
const { grid } = sheet;
if (grid.rows !== 4 || grid.columns !== 4 || grid.bufferRows !== 0 || grid.bufferColumns !== 0 || grid.origin !== 'bottom-left') {
  fail('is not a plain four by four grid, which is the only layout the engine plays');
}

const SIDES = { human: 'humans', demon: 'demons' };
const cellNumber = (flips) => {
  if (!/^[01]{4}$/.test(flips)) fail(`names a cell "${flips}"`);
  return parseInt(flips, 2);
};

const byId = new Map(sheet.entities.map((entity) => [entity.id, entity]));
const entities = sheet.placements
  .map((placement) => {
    const entity = byId.get(placement.entity);
    if (!entity) fail(`places an entity it does not define (${placement.entity})`);
    if (placement.squaresOffGrid !== 0) fail(`has ${entity.name} hanging over the edge of the grid`);
    if (!SIDES[entity.team]) fail(`has ${entity.name} on team "${entity.team}"`);
    return {
      name: entity.name,
      side: SIDES[entity.team],
      strength: entity.strength,
      cells: placement.cells.map(cellNumber).sort((a, b) => a - b),
    };
  })
  // Reading order on the Sheet: top row first, left to right.
  .sort((a, b) => {
    const place = (entity) => -Math.floor(Math.max(...entity.cells) / 4) * 4 + (Math.min(...entity.cells) % 4);
    return place(a) - place(b);
  });

const rooms = Array.from({ length: 16 }, (_, cell) => {
  const room = sheet.rooms[cell.toString(2).padStart(4, '0')];
  if (!Number.isInteger(room)) fail(`puts cell ${cell} in no room`);
  return room;
});

const constant = name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
const lines = [
  `// Written by web/scripts/prep-moshpit-assets.mjs from ${sheet.name}.json, a`,
  "// sheet exported from the Moshpit sheet editor. Change the sheet there and",
  '// run the script again rather than editing this.',
  '',
  "import type { MoshpitEntity } from '@total-tossup-live/shared';",
  '',
  '/** Every fighter on the Sheet, in reading order from its top left. */',
  `export const ${constant}_ENTITIES: MoshpitEntity[] = [`,
  ...entities.map(
    (e) => `  { name: '${e.name.replace(/['\\]/g, '\\$&')}', side: '${e.side}', strength: ${e.strength}, cells: [${e.cells.join(', ')}] },`,
  ),
  '];',
  '',
  '/** The room each cell is in, by cell number: the bottom row first. */',
  `export const ${constant}_ROOMS = [`,
  ...[0, 1, 2, 3].map((row) => `  ${rooms.slice(row * 4, row * 4 + 4).join(', ')},`),
  '];',
  '',
];

const out = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'worker', 'src', 'families', `${name}Data.ts`);
writeFileSync(out, lines.join('\n'));
console.log(`Wrote ${out}: ${entities.length} fighters, ${new Set(rooms).size} room(s)`);
