// @ts-check
/**
 * Brings the Flashpoint Family's source art into the repo in the form the
 * app ships. Much less than a Creation Sheet needs, because most of a
 * Flashpoint Sheet is drawn by the app: the bars, the grid's numbers and
 * the lock boxes' frames are all generated, so there is no zone map and
 * nothing to trace.
 *
 *   node web/scripts/prep-flashpoint-assets.mjs <Sheets folder>
 *   node web/scripts/prep-flashpoint-assets.mjs <Sheets folder>/<Sheet> <sheet>
 *
 * The first form reads the lock every Sheet shares, in the two pieces it
 * is drawn in (the shackle goes behind a box's frame and the body in
 * front of it):
 *
 *   LockboxLockBody.png, LockboxLockShackle.png
 *
 * and writes web/src/assets/flashpoint/lock-{body,shackle}{,-fill}.png.
 * LockboxLockWhole.png is only read to work out where the two pieces sit
 * against each other, which is printed for flashpointLayout.ts.
 *
 * The second form reads one Sheet's own art:
 *
 *   <Sheet>Panel.png     the scene, transparent background, no bars
 *   Symbol_<Name>.png    each side's symbol
 *
 * and writes web/src/assets/<sheet>/<sheet>-scene.png (1200 wide, ink
 * only) and symbols/<name>{,-fill}.png.
 *
 * Every symbol comes out twice. "<name>.png" is its ink and
 * "<name>-fill.png" its whole shape; see ink.mjs for why.
 */
import { mkdirSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve, join } from 'node:path'
import sharp from 'sharp'
import { darkInk, inkOnly, shapeOnly, usualInk } from './ink.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const [source, sheet] = process.argv.slice(2)
if (!source) {
  console.error('usage: node web/scripts/prep-flashpoint-assets.mjs <source folder> [sheet]')
  process.exit(1)
}

const files = readdirSync(source)
const find = (pattern, what) => {
  const match = files.find((f) => pattern.test(f))
  if (!match) throw new Error(`no ${what} in ${source} (looked for ${pattern})`)
  return join(source, match)
}

/** Writes a painted symbol's two halves. */
async function symbol(path, outBase) {
  await (await inkOnly(path, await darkInk(path))).toFile(`${outBase}.png`)
  await (await shapeOnly(path)).toFile(`${outBase}-fill.png`)
}

if (sheet) {
  const out = resolve(here, '../src/assets', sheet)
  mkdirSync(join(out, 'symbols'), { recursive: true })

  const scenePath = find(/Panel\.png$/i, 'scene panel')
  const { width, height } = await sharp(scenePath).metadata()
  const sized = await sharp(scenePath).resize(1200).png().toBuffer()
  await (await inkOnly(sized, await usualInk(sized))).toFile(join(out, `${sheet}-scene.png`))

  const symbols = files.filter((f) => /^Symbol_.*\.png$/i.test(f))
  for (const file of symbols) {
    const name = file.replace(/^Symbol_/i, '').replace(/\.png$/i, '').toLowerCase()
    await symbol(join(source, file), join(out, 'symbols', name))
  }
  console.log(
    `${sheet}: scene ${width}x${height} (aspect ${(width / height).toFixed(4)}) -> 1200 wide, ` +
      `${symbols.length} symbol(s): ${symbols.join(', ')}`,
  )
} else {
  const out = resolve(here, '../src/assets/flashpoint')
  mkdirSync(out, { recursive: true })

  const pieces = { body: find(/^LockboxLockBody\.png$/i, 'lock body'), shackle: find(/^LockboxLockShackle\.png$/i, 'lock shackle') }
  for (const [name, path] of Object.entries(pieces)) await symbol(path, join(out, `lock-${name}`))

  // Where each piece sits inside the whole lock, found by sliding it over
  // the whole and keeping the best match -- so the layout's numbers are
  // measured off the art rather than eyeballed.
  const whole = await raw(find(/^LockboxLockWhole\.png$/i, 'whole lock'))
  console.log(`lock: whole ${whole.width}x${whole.height}`)
  for (const [name, path] of Object.entries(pieces)) {
    const piece = await raw(path)
    let best = { x: 0, y: 0, error: Infinity }
    for (let oy = 0; oy <= whole.height - piece.height; oy++) {
      for (let ox = 0; ox <= whole.width - piece.width; ox++) {
        let error = 0
        for (let y = 0; y < piece.height; y += 3) {
          for (let x = 0; x < piece.width; x += 3) {
            const p = (y * piece.width + x) * 4
            if (piece.data[p + 3] < 128) continue
            const w = ((y + oy) * whole.width + x + ox) * 4
            error += Math.abs(whole.data[w] - piece.data[p]) + Math.abs(whole.data[w + 3] - piece.data[p + 3])
          }
        }
        if (error < best.error) best = { x: ox, y: oy, error }
      }
    }
    console.log(`lock: ${name} ${piece.width}x${piece.height} sits at ${best.x},${best.y} of the whole`)
  }
}

async function raw(path) {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}
