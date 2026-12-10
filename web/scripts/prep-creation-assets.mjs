// @ts-check
/**
 * Brings one Creation Sheet's source art into the repo at the sizes and
 * in the form the app ships: the first of the two steps a new Sheet
 * takes, the second being extract-fill-zones.mjs.
 *
 *   node web/scripts/prep-creation-assets.mjs <source folder> <sheet>
 *   node web/scripts/prep-creation-assets.mjs ~/Dropbox/.../Panels/Cage cage
 *
 * It expects Joshua's own export names in the source folder:
 *
 *   Creation<Sheet>.png        the line art, transparent background
 *   Creation<Sheet>Zones.png   the bucket map, same canvas, fill layer only
 *   Symbol_<Name>.png          each grid symbol
 *
 * and writes web/src/assets/<sheet>/:
 *
 *   <sheet>-scene.png          1200 wide, the size every Sheet's scene ships at,
 *                              ink only
 *   zones/<sheet>-zones.png    a clean quarter of the source, nearest-neighbour,
 *                              so no blended colour is invented at a zone's edge
 *   symbols/<name>.png         ink only -- see inkOnly below
 */
import { mkdirSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { basename, dirname, resolve, join } from 'node:path'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const [source, sheet] = process.argv.slice(2)
if (!source || !sheet) {
  console.error('usage: node web/scripts/prep-creation-assets.mjs <source folder> <sheet>')
  process.exit(1)
}

const out = resolve(here, '../src/assets', sheet)
mkdirSync(join(out, 'zones'), { recursive: true })
mkdirSync(join(out, 'symbols'), { recursive: true })

const files = readdirSync(source)
const find = (pattern, what) => {
  const match = files.find((f) => pattern.test(f))
  if (!match) throw new Error(`no ${what} in ${source} (looked for ${pattern})`)
  return join(source, match)
}

const zonesPath = find(/^Creation.*Zones\.png$/i, 'zone map')
// The scene is named off the zone map rather than matched loosely, so a
// working copy kept beside it (CreationFirstAid-LightInkBackup.png) is
// never mistaken for it.
const sceneName = basename(zonesPath).replace(/Zones\.png$/i, '.png')
const sceneFile = files.find((f) => f.toLowerCase() === sceneName.toLowerCase())
if (!sceneFile) throw new Error(`no scene art in ${source} (looked for ${sceneName})`)
const scenePath = join(source, sceneFile)

const scene = sharp(scenePath)
const { width, height } = await scene.metadata()
const zones = await sharp(zonesPath).metadata()
if (zones.width !== width || zones.height !== height) {
  throw new Error(
    `the zone map is ${zones.width}x${zones.height} but the scene is ${width}x${height} -- ` +
      `they have to be the same canvas, or every zone lands in the wrong place`,
  )
}
if (width % 4 !== 0 || height % 4 !== 0) {
  throw new Error(`the canvas is ${width}x${height}, which doesn't quarter cleanly`)
}

// The scene goes through inkOnly too (defined below, hoisted): it is drawn
// as a mask like the symbols, and a Sheet can carry ink that is meant to
// be dimmer than the rest -- FireShield's swirls inside the shield. As a
// plain mask every grey would come out as full-strength ink.
//
// "Black" is measured rather than assumed: the Sheets are inked in a very
// dark grey, not #000, and reading that as nine-tenths ink would wash the
// whole drawing out a little. The Sheet's usual ink is full strength and
// everything lighter is dim in proportion.
const sized = await scene.resize(1200).png().toBuffer()
await (await inkOnly(sized, await usualInk(sized))).toFile(join(out, `${sheet}-scene.png`))
await sharp(zonesPath)
  .resize(width / 4, height / 4, { kernel: 'nearest', fit: 'fill' })
  .png({ palette: true, compressionLevel: 9 })
  .toFile(join(out, 'zones', `${sheet}-zones.png`))

/**
 * Every icon in the app is drawn as a mask and tinted with the live
 * colour scheme, so only its alpha matters. The symbols are exported
 * with their insides painted white, which as a mask would be a solid
 * silhouette. This keeps the ink and drops the paint: a pixel's opacity
 * becomes how dark it was, so grey ink stays as dim as it was drawn.
 *
 * @param {string | Buffer} path a file, or an image already in memory
 * @param {number} black the luminance to count as full-strength ink
 */
async function inkOnly(path, black = 0) {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < info.width * info.height; i++) {
    const strength = Math.min(1, (1 - luminanceAt(data, i)) / (1 - black))
    data[i * 4 + 3] = Math.round(data[i * 4 + 3] * strength)
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0
  }
  return sharp(data, { raw: info }).png({ compressionLevel: 9 })
}

function luminanceAt(data, i) {
  return (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) / 255
}

/** The luminance of the ink most of a drawing is made of: the median over
 * its solid pixels, which the bold outlines dominate. */
async function usualInk(image) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const solid = []
  for (let i = 0; i < info.width * info.height; i++) {
    if (data[i * 4 + 3] >= 250) solid.push(luminanceAt(data, i))
  }
  solid.sort((a, b) => a - b)
  return solid.length ? solid[solid.length >> 1] : 0
}

const symbols = files.filter((f) => /^Symbol_.*\.png$/i.test(f))
for (const file of symbols) {
  const name = file.replace(/^Symbol_/i, '').replace(/\.png$/i, '').toLowerCase()
  await (await inkOnly(join(source, file))).toFile(join(out, 'symbols', `${name}.png`))
}

console.log(`${sheet}: scene ${width}x${height} -> 1200 wide, zones -> ${width / 4}x${height / 4}, ${symbols.length} symbol(s)`)
