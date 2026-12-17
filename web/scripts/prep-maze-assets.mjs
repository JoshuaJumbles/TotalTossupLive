// @ts-check
/**
 * Brings one Maze Sheet's source art into the repo in the form the app
 * ships.
 *
 *   node web/scripts/prep-maze-assets.mjs <source folder> <sheet>
 *   node web/scripts/prep-maze-assets.mjs ~/Dropbox/.../Maze/Firestorm firestorm
 *
 * It expects Joshua's own export names in the source folder:
 *
 *   <Sheet>Panel.png   the scene, transparent background, maze included
 *   <Sheet>Panel.svg   everything the pen adds apart from the maze line,
 *                      drawn in place over that scene, as named groups:
 *                        red-room-1, red-room-2 ...  a flourish per room,
 *                                                    in the order reached
 *                        red-finish                  the one at the End
 *                        blue-tier-1, blue-tier-2 .. one path per mark, if
 *                                                    that side marks
 *                                                    characters instead
 *   <Sheet>-data.json  the maze, from TotalTossupMazeTool's Data export
 *
 * Blue is the humans and red the demons, as in the maze tool.
 *
 * It writes web/src/assets/<sheet>/<sheet>-scene.png (1200 wide, ink
 * only) and web/src/lib/<sheet>MazeArt.ts. Nothing has to say where the
 * maze sits in the panel: its outer walls are found in the scene itself.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve, join } from 'node:path'
import sharp from 'sharp'
import { inkOnly, usualInk } from './ink.mjs'
import { pathLength } from './svgPathLength.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const [source, sheet] = process.argv.slice(2)
if (!source || !sheet) {
  console.error('usage: node web/scripts/prep-maze-assets.mjs <source folder> <sheet>')
  process.exit(1)
}

const files = readdirSync(source)
const find = (pattern, what) => {
  const match = files.find((f) => pattern.test(f))
  if (!match) throw new Error(`no ${what} in ${source} (looked for ${pattern})`)
  return join(source, match)
}

const TEAMS = { blue: 'humans', red: 'demons' }
const round = (n) => Number(n.toFixed(2))

// --- The scene -----------------------------------------------------------

const out = resolve(here, '../src/assets', sheet)
mkdirSync(out, { recursive: true })
const scenePath = find(/Panel\.png$/i, 'scene panel')
/** The share of the panel's height along its bottom edge that is left out:
 * a line drawn at the foot of the artboard can show there, and no Sheet
 * draws anything that low. */
const BOTTOM_EDGE = 0.01
const scaled = await sharp(scenePath).resize(1200).ensureAlpha().png().toBuffer({ resolveWithObject: true })
const edge = Math.ceil(scaled.info.height * BOTTOM_EDGE)
const sized = await sharp(scaled.data)
  .composite([
    {
      input: { create: { width: scaled.info.width, height: edge, channels: 4, background: '#000' } },
      left: 0,
      top: scaled.info.height - edge,
      blend: 'dest-out',
    },
  ])
  .png()
  .toBuffer()
await (await inkOnly(sized, await usualInk(sized))).toFile(join(out, `${sheet}-scene.png`))

// --- Where the maze sits -------------------------------------------------

const maze = JSON.parse(readFileSync(find(/-data\.json$/i, 'maze data'), 'utf8'))
if (maze.version !== 1) throw new Error(`the maze data is version ${maze.version}; this script reads version 1`)

/** The maze's outer walls in the panel, as a rect in panel pixels. The top
 * wall is the first row with an unbroken dark run most of the way across;
 * its run gives the left edge and the width, and the maze export's own
 * proportions give the height, which the bottom wall then has to bear out. */
async function findMaze() {
  const { data, info } = await sharp(scenePath)
    .flatten({ background: 'white' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const runAt = (y) => {
    let best = { start: 0, length: 0 }
    let start = 0
    for (let x = 0; x <= info.width; x++) {
      if (x < info.width && data[(y * info.width + x) * info.channels] < 110) continue
      if (x - start > best.length) best = { start, length: x - start }
      start = x + 1
    }
    return best
  }
  for (let y = 0; y < info.height; y++) {
    if (runAt(y).length < info.width * 0.7) continue
    // A few rows in, clear of the wall's soft edge.
    const { start, length } = runAt(y + 10)
    const height = (length * maze.image.height) / maze.image.width
    const bottom = runAt(Math.round(y + height - 10))
    if (Math.abs(bottom.length - length) > length * 0.01) {
      throw new Error('the walls in the panel are not the same shape as the maze data -- is it the right maze?')
    }
    return { x: start, y, width: length, panelWidth: info.width, panelHeight: info.height }
  }
  throw new Error('could not find the maze in the panel: no wall runs most of the way across')
}
const found = await findMaze()

// --- The SVG -------------------------------------------------------------

const svg = readFileSync(find(/Panel\.svg$/i, 'marks SVG'), 'utf8').replace(/href="data:[^"]*"/g, 'href=""')
const viewBox = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1].trim().split(/\s+/).map(Number)
if (!viewBox) throw new Error('no viewBox on the SVG')
const [minX, minY, vbWidth, vbHeight] = viewBox
if (Math.abs(vbWidth / vbHeight - found.panelWidth / found.panelHeight) > 0.002) {
  throw new Error(`the SVG is ${vbWidth}x${vbHeight} but the panel is ${found.panelWidth}x${found.panelHeight}: different shapes`)
}
// Illustrator leaves the width out when it is the default.
const strokeWidth = Number(/stroke-width:\s*([\d.]+)/.exec(svg)?.[1] ?? 1)

const groups = new Map()
for (const [, id, body] of svg.matchAll(/<g id="([^"]+)"[^>]*>([\s\S]*?)<\/g>/g)) {
  const strokes = [...body.matchAll(/<path[^>]*?\bd="([^"]+)"/g)].map((m) => ({ d: m[1], length: round(pathLength(m[1])) }))
  if (strokes.length > 0) groups.set(id, strokes)
}

// --- The routes ----------------------------------------------------------

const unit = vbWidth / found.panelWidth
const scale = (found.width * unit) / maze.image.width
const frame = {
  x: minX + found.x * unit,
  y: minY + found.y * unit,
  width: maze.image.width * scale,
  height: maze.image.height * scale,
}
const cell = maze.image.cellSize * scale
/** A position counted in cells, where a cell's centre is at its whole number. */
const place = (x, y) => ({
  x: round(frame.x + maze.image.inset * scale + (x + 0.5) * cell),
  y: round(frame.y + maze.image.inset * scale + (y + 0.5) * cell),
})
/** Just inside a room's doorway: from the room's own cell `from`, most of
 * the way back to the edge it shares with the corridor to `to`. Not on the
 * edge itself, which is the middle of the wall's thickness -- a line that
 * turned there would cut across the wall's corner. */
const DOORWAY = 0.22
const doorway = (from, to) =>
  place(from.x + Math.sign(to.x - from.x) * DOORWAY, from.y + Math.sign(to.y - from.y) * DOORWAY)

const rooms = new Map(maze.rooms.map((room) => [room.id, room]))
const used = new Set()
const routes = {}
for (const [team, route] of Object.entries(maze.routes)) {
  if (route.crossings.length > 0) throw new Error(`${team}'s path has crossings, which the renderers do not draw yet`)
  const last = route.stops.length - 1
  routes[TEAMS[team]] = route.stops.map((stop, i) => {
    if (stop.step !== i) throw new Error(`${team}'s stops skip from step ${i - 1} to ${stop.step}`)
    if (stop.corner) return place(stop.corner.x, stop.corner.y)
    const { x, y, width, height } = rooms.get(stop.room)
    const before = route.stops[i - 1]
    const after = route.stops[i + 1]
    const group = i === last ? `${team}-finish` : stop.room
    if (i > 0 && !groups.has(group)) console.warn(`  no "${group}" group: nothing will be drawn in that room`)
    used.add(group)
    return {
      center: place(x + (width - 1) / 2, y + (height - 1) / 2),
      ...(stop.enter && { enter: doorway(stop.enter, before.corner ?? before.exit) }),
      ...(stop.exit && { exit: doorway(stop.exit, after.corner ?? after.enter) }),
      flourish: i === 0 ? [] : (groups.get(group) ?? []),
    }
  })
}

// --- The character marks -------------------------------------------------

const marks = {}
const tiers = {}
for (const [team, side] of Object.entries(TEAMS)) {
  const ids = [...groups.keys()].filter((id) => new RegExp(`^${team}-tier-\\d+$`).test(id))
  ids.sort((a, b) => Number(a.split('-')[2]) - Number(b.split('-')[2]))
  if (ids.length === 0) continue
  ids.forEach((id) => used.add(id))
  marks[side] = ids.flatMap((id) => groups.get(id).map((stroke) => [stroke]))
  tiers[side] = ids.map((id) => groups.get(id).length)
}
const unused = [...groups.keys()].filter((id) => !used.has(id))
if (unused.length > 0) throw new Error(`groups this script does not recognise: ${unused.join(', ')}`)

const constant = `${sheet.toUpperCase()}_MAZE_ART`
writeFileSync(
  resolve(here, '../src/lib', `${sheet}MazeArt.ts`),
  `// GENERATED by web/scripts/prep-maze-assets.mjs -- do not edit by hand.
import type { MazeArt } from './mazePen'

export const ${constant}: MazeArt = ${JSON.stringify(
    {
      viewBox: { minX, minY, width: vbWidth, height: vbHeight },
      frame: { x: round(frame.x), y: round(frame.y), width: round(frame.width), height: round(frame.height) },
      cell: round(cell),
      strokeWidth,
      routes,
      marks,
    },
    null,
    1,
  )}
`,
)

console.log(`${sheet}: panel ${found.panelWidth}x${found.panelHeight}, maze at ${found.x},${found.y} and ${found.width} wide`)
for (const [side, stops] of Object.entries(routes)) {
  const steps = stops.length - 1
  console.log(`  ${side} run the maze: ${steps} steps, ${Math.ceil(steps / maze.stepsPerPoint)} points`)
}
for (const [side, counts] of Object.entries(tiers)) console.log(`  ${side} mark characters: ${counts.join(' + ')} marks by tier`)
