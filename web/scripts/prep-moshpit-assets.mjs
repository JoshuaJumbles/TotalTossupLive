// @ts-check
/**
 * Brings one sheet exported from Joshua's Moshpit sheet editor into the
 * repo in the form the app ships.
 *
 *   node web/scripts/prep-moshpit-assets.mjs "<folder>/Sheet 8.json" moshpit8
 *   node web/scripts/prep-moshpit-assets.mjs "<folder>/OGSheet1.json" moshpitOg1 --no-art
 *
 * The editor exports a sheet as two files with one name: the .json (who
 * stands where, how strong, which room) and the .png (the sheet as drawn).
 * This writes:
 *
 *   worker/src/families/<name>Data.ts     the fighters and the rooms
 *   web/src/assets/moshpit/<name>.png     the drawing, 1200 wide, ink only
 *   web/src/lib/<name>SheetArt.ts         the drawing and its layout
 *
 * --no-art writes the first alone, for a sheet only the tests play.
 *
 * The export names a cell by its four flips ("1100"), which read as a
 * binary number is the cell number the engine uses (see
 * shared/src/moshpit.ts). A fighter's squares off the grid are not in the
 * export: they are worked out here from its shape, where it is anchored
 * and which way it faces, exactly as the editor does, and checked against
 * the cells and the count the export does give.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { darkInk, inkOnly } from './ink.mjs'

const GRID = 4
/** The width the drawing ships at, whatever its layout. */
const ART_WIDTH = 1200

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const noArt = args.includes('--no-art')
const [source, name] = args.filter((arg) => !arg.startsWith('--'))
if (!source || !name || !/^[a-z][A-Za-z0-9]*$/.test(name)) {
  console.error('usage: node web/scripts/prep-moshpit-assets.mjs <sheet.json> <camelCaseName> [--no-art]')
  process.exit(2)
}

/** @param {string} problem @returns {never} */
const fail = (problem) => {
  console.error(`${source}: ${problem}`)
  process.exit(1)
}

const sheet = JSON.parse(readFileSync(source, 'utf8'))
if (sheet.format !== 'total-tossup-moshpit.sheet') fail(`is a "${sheet.format}", not a Moshpit sheet`)
if (sheet.version !== 2) fail(`is version ${sheet.version} of the format; this reads version 2`)
const { grid } = sheet
if (grid.rows !== GRID || grid.columns !== GRID || grid.origin !== 'bottom-left') fail('is not a four by four grid counted from the bottom left')
const buffer = { rows: grid.bufferRows, columns: grid.bufferColumns }

// --- The fighters ----------------------------------------------------------

const SIDES = { human: 'humans', demon: 'demons' }
const onGrid = ({ row, column }) => row >= 0 && row < GRID && column >= 0 && column < GRID
const onBoard = ({ row, column }) =>
  row >= -buffer.rows && row < GRID + buffer.rows && column >= -buffer.columns && column < GRID + buffer.columns

const byId = new Map(sheet.entities.map((entity) => [entity.id, entity]))
const entities = sheet.placements.map((placement) => {
  const entity = byId.get(placement.entity)
  if (!entity) fail(`places an entity it does not define (${placement.entity})`)
  if (!SIDES[entity.team]) fail(`has ${entity.name} on team "${entity.team}"`)

  // A shape is defined facing right; facing left it is mirrored inside
  // its own bounding box, like the art drawn on it.
  const wide = Math.max(...entity.footprint.map((offset) => offset.columns)) + 1
  const covered = entity.footprint.map((offset) => ({
    row: placement.anchor.row + offset.rows,
    column: placement.anchor.column + (placement.facing === 'left' ? wide - 1 - offset.columns : offset.columns),
  }))
  if (!covered.every(onBoard)) fail(`has ${entity.name} hanging further over the edge than the board allows`)

  const cells = covered.filter(onGrid).map((square) => square.row * GRID + square.column).sort((a, b) => a - b)
  const overhang = covered.filter((square) => !onGrid(square))
  const exported = placement.cells.map((flips) => parseInt(flips, 2)).sort((a, b) => a - b)
  if (cells.join() !== exported.join() || overhang.length !== placement.squaresOffGrid) {
    fail(`has ${entity.name} on cells ${exported} with ${placement.squaresOffGrid} off the grid, but its shape works out as ${cells} with ${overhang.length}`)
  }
  if (cells.length === 0) fail(`has ${entity.name} wholly off the grid`)
  return { name: entity.name, side: SIDES[entity.team], strength: entity.strength, cells, overhang }
})

// Reading order on the sheet: top row first, left to right.
const top = (entity) => Math.max(...entity.cells.map((cell) => Math.floor(cell / GRID)), ...entity.overhang.map((square) => square.row))
const left = (entity) => Math.min(...entity.cells.map((cell) => cell % GRID), ...entity.overhang.map((square) => square.column))
entities.sort((a, b) => top(b) - top(a) || left(a) - left(b))

const rooms = Array.from({ length: GRID * GRID }, (_, cell) => {
  const room = sheet.rooms[cell.toString(2).padStart(4, '0')]
  if (!Number.isInteger(room)) fail(`puts cell ${cell} in no room`)
  return room
})

const constant = name.replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase()
const quoted = (text) => `'${text.replace(/['\\]/g, '\\$&')}'`
const written = `// Written by web/scripts/prep-moshpit-assets.mjs from "${sheet.name}", a sheet`

const dataPath = resolve(here, '../../worker/src/families', `${name}Data.ts`)
writeFileSync(
  dataPath,
  [
    written,
    '// exported from the Moshpit sheet editor. Change the sheet there and run the',
    '// script again rather than editing this.',
    '',
    "import type { MoshpitEntity } from '@total-tossup-live/shared';",
    '',
    '/** Every fighter on the Sheet, in reading order from its top left. */',
    `export const ${constant}_ENTITIES: MoshpitEntity[] = [`,
    ...entities.map((e) => {
      const hanging = e.overhang.map((square) => `{ row: ${square.row}, column: ${square.column} }`).join(', ')
      const overhang = e.overhang.length > 0 ? `, overhang: [${hanging}]` : ''
      return `  { name: ${quoted(e.name)}, side: '${e.side}', strength: ${e.strength}, cells: [${e.cells.join(', ')}]${overhang} },`
    }),
    '];',
    '',
    '/** The room each cell is in, by cell number: the bottom row first. */',
    `export const ${constant}_ROOMS = [`,
    ...[0, 1, 2, 3].map((row) => `  ${rooms.slice(row * GRID, row * GRID + GRID).join(', ')},`),
    '];',
    '',
  ].join('\n'),
)
const hangingCount = entities.reduce((sum, entity) => sum + entity.overhang.length, 0)
console.log(`Wrote ${dataPath}: ${entities.length} fighters, ${new Set(rooms).size} room(s), ${hangingCount} square(s) off the grid`)

// --- The drawing -----------------------------------------------------------

if (!noArt) {
  const drawing = source.replace(/\.json$/i, '.png')
  if (!existsSync(drawing)) fail(`has no drawing beside it (looked for ${drawing}); pass --no-art to bring in the data alone`)

  const columns = GRID + 2 * buffer.columns
  const boardRows = GRID + 2 * buffer.rows
  const { width, height } = await sharp(drawing).metadata()
  if (Math.abs(width / height - columns / boardRows) > 0.002) {
    fail(`has a drawing of ${width}x${height}, which is not the ${columns} by ${boardRows} squares its layout makes`)
  }

  const assets = resolve(here, '../src/assets/moshpit')
  mkdirSync(assets, { recursive: true })
  // The editor draws in black on white, opaque. Every drawing in the app
  // is a mask tinted with the live colour scheme, so it ships as its ink
  // alone: how dark a pixel was becomes how solid it is.
  const sized = await sharp(drawing).resize(ART_WIDTH).ensureAlpha().png().toBuffer()
  await (await inkOnly(sized, await darkInk(sized))).toFile(join(assets, `${name}.png`))

  const artPath = resolve(here, '../src/lib', `${name}SheetArt.ts`)
  writeFileSync(
    artPath,
    [
      written,
      '// exported from the Moshpit sheet editor. Run the script again rather than',
      '// editing this.',
      '',
      `import image from '../assets/moshpit/${name}.png'`,
      "import type { MoshpitSheetArt } from '../components/MoshpitNightSheetScreen'",
      '',
      `export const ${constant}_SHEET_ART: MoshpitSheetArt = {`,
      '  image,',
      `  buffer: { rows: ${buffer.rows}, columns: ${buffer.columns} },`,
      '}',
      '',
    ].join('\n'),
  )
  console.log(`Wrote ${artPath} and its drawing, ${columns} by ${boardRows} squares`)
}
