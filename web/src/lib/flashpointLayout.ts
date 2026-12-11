import type { FlashpointLockBox, Side } from '@total-tossup-live/shared'
import { SYMBOL_PAIRS } from './symbolGrid'
import { variantFor } from './markVariant'

/**
 * Where everything the app draws on a Flashpoint Sheet goes.
 *
 * Unlike the other Families, most of a Flashpoint Sheet isn't art: the
 * two bars, the grid's numbers and the lock boxes are generated, so that
 * a bar's length is a number in the Sheet's config rather than something
 * redrawn on seven Sheets. That makes this file the Sheet's geometry, in
 * one coordinate space -- a Sheet 409 units wide, the same reference
 * width every other Sheet is laid out against -- which each layer scales
 * to whatever size the Sheet is actually drawn at.
 */

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export const SHEET_WIDTH = 409
/** The scene panel is 7500x3574; this is the height that gives the box
 * inside its 3px border that same shape. */
export const SCENE_HEIGHT = 198
export const BAND_HEIGHT = 88
/** Scene, band and grid add up to the 481 every other Sheet stands. */
export const GRID_HEIGHT = 195

/* ------------------------------------------------------------------
 * The bar band
 * ---------------------------------------------------------------- */

/** The band's own frame, drawn inside its box: it carries the scene's
 * border on down its sides and closes it along the bottom. */
export const BAND_BORDER = 3

/** The upper bar's row and the lower bar's. */
const BAR_ROW_Y = { upper: 24, lower: 62 }
const BAR_EDGE = 8
/** The box a side's symbol is fitted into. Wide enough for a symbol that
 * lies across, like Joust's lance, to come out as big as an upright one. */
const BAR_SYMBOL: { width: number; height: number } = { width: 27, height: 31 }
const BAR_SYMBOL_GAP = 3
/** The biggest a space is drawn, which is what twelve come to. A longer
 * bar gets smaller spaces rather than a taller band. */
const BAR_MAX_RADIUS = 15.5

export interface BarGeometry {
  /** The side's symbol, at the end the bar starts from. */
  symbol: Rect
  radius: number
  /** Each space's centre, index-aligned with the space's 0-based number. */
  centers: { x: number; y: number }[]
}

/**
 * One side's bar. Two bars face each other, each counting away from its
 * own end: the upper runs left to right from its side's symbol and the
 * lower right to left from the other's. The upper one belongs to
 * whichever side is on the left of the scene (`leftSide`, the humans
 * unless the Sheet says otherwise), so each bar starts under its own
 * fighter.
 */
export function barGeometry(side: Side, barLength: number, leftSide: Side = 'humans'): BarGeometry {
  const fromLeft = side === leftSide
  const y = fromLeft ? BAR_ROW_Y.upper : BAR_ROW_Y.lower
  const start = BAR_EDGE + BAR_SYMBOL.width + BAR_SYMBOL_GAP
  const pitch = (SHEET_WIDTH - start - BAR_EDGE) / barLength
  // A touch over half the pitch, so neighbours overlap into the chain of
  // rings the page has rather than sitting apart as separate dots.
  const radius = Math.min(BAR_MAX_RADIUS, pitch * 0.53)
  const at = (distance: number) => (fromLeft ? distance : SHEET_WIDTH - distance)

  return {
    symbol: {
      x: fromLeft ? BAR_EDGE : SHEET_WIDTH - BAR_EDGE - BAR_SYMBOL.width,
      y: y - BAR_SYMBOL.height / 2,
      width: BAR_SYMBOL.width,
      height: BAR_SYMBOL.height,
    },
    radius,
    centers: Array.from({ length: barLength }, (_, i) => ({ x: at(start + pitch * (i + 0.5)), y })),
  }
}

/* ------------------------------------------------------------------
 * The grid
 * ---------------------------------------------------------------- */

export const CELL_WIDTH = SHEET_WIDTH / 4
export const CELL_HEIGHT = GRID_HEIGHT / 4

/** How much of a cell, on its inner side, is left clear for the pair's
 * label -- the same fifth the Creation grid leaves. */
export const LABEL_ROOM = 0.2
/** A grid symbol's height as a share of its cell's, and the most its
 * width may be as a multiple of that height. An upright symbol is as
 * tall as the first allows; one that lies across, like Truck Gunner's
 * gun, is held to the second and comes out shorter, so it and its
 * number still fit inside a lock box's frame. */
export const CELL_SYMBOL_HEIGHT = 0.56
export const CELL_SYMBOL_MAX_ASPECT = 1.4

/** How far a lock box's frame stands off the grid lines around it. */
const FRAME_INSET = 3.5
/** How wide the frame's hatched band is. */
export const FRAME_BAND = 5

/** The lock, as exported: the whole lock is 429x392, with the body
 * 429x267 at 0,125 of it and the shackle 294x132 at 88,0 (measured by
 * web/scripts/prep-flashpoint-assets.mjs). */
const LOCK_ART = {
  whole: { width: 429, height: 392 },
  body: { x: 0, y: 125, width: 429, height: 267 },
  shackle: { x: 88, y: 0, width: 294, height: 132 },
}
const LOCK_WIDTH = 23

/** Which display row and column a grid cell is in. */
export function cellPosition(pairIndex: number, half: 'o' | 'x'): { row: number; col: number } {
  const display = SYMBOL_PAIRS.findIndex((pair) => pair.index === pairIndex)
  return { row: display % 4, col: Math.floor(display / 4) * 2 + (half === 'x' ? 1 : 0) }
}

export interface LockBoxGeometry {
  /** The frame's outside and inside edges; the hatched band is between. */
  outer: Rect
  inner: Rect
  /** The lock's two pieces. The shackle is drawn behind the frame and
   * the body in front of it, so the frame reads as passing through. */
  body: Rect
  shackle: Rect
  /** The middle of the whole lock, which is where its cross-out goes. */
  lockCenter: { x: number; y: number }
}

/**
 * One lock box: a frame around its two cells' contents, and the lock on
 * the frame's inner edge at the line between the two cells -- "the
 * middle point that is between the cells", in Joshua's words.
 *
 * The inner edge is the one toward the pair's label, so the lock hangs
 * in the gap between one row's label and the next.
 */
export function lockBoxGeometry(box: FlashpointLockBox): LockBoxGeometry {
  const [a, b] = box.cells.map((cell) => cellPosition(cell.pairIndex, cell.half))
  const topRow = Math.min(a.row, b.row)
  const cellX = a.col * CELL_WIDTH
  const labelRoom = CELL_WIDTH * LABEL_ROOM
  const isLeftCell = box.cells[0].half === 'o'

  const left = isLeftCell ? cellX + FRAME_INSET : cellX + labelRoom
  const right = isLeftCell ? cellX + CELL_WIDTH - labelRoom : cellX + CELL_WIDTH - FRAME_INSET
  const outer: Rect = {
    x: left,
    y: topRow * CELL_HEIGHT + FRAME_INSET,
    width: right - left,
    height: CELL_HEIGHT * 2 - FRAME_INSET * 2,
  }
  const inner: Rect = {
    x: outer.x + FRAME_BAND,
    y: outer.y + FRAME_BAND,
    width: outer.width - FRAME_BAND * 2,
    height: outer.height - FRAME_BAND * 2,
  }

  const scale = LOCK_WIDTH / LOCK_ART.whole.width
  const lockHeight = LOCK_ART.whole.height * scale
  const edgeX = isLeftCell ? right - FRAME_BAND / 2 : left + FRAME_BAND / 2
  const lockX = edgeX - LOCK_WIDTH / 2
  const lockY = (topRow + 1) * CELL_HEIGHT - lockHeight / 2
  const piece = (art: Rect): Rect => ({
    x: lockX + art.x * scale,
    y: lockY + art.y * scale,
    width: art.width * scale,
    height: art.height * scale,
  })

  return {
    outer,
    inner,
    body: piece(LOCK_ART.body),
    shackle: piece(LOCK_ART.shackle),
    lockCenter: { x: edgeX, y: lockY + lockHeight / 2 },
  }
}

/* ------------------------------------------------------------------
 * Marks
 * ---------------------------------------------------------------- */

/** A side marks its own bar and crosses off its own locks, in its own
 * colour -- the convention Creation's fills follow, and the opposite of
 * a Trifecta cross-off. */
export const MARK_COLOR: Record<Side, string> = {
  humans: 'var(--color-humans)',
  demons: 'var(--color-demons)',
}

/** The keys a mark's path is registered under for the hand to find. */
export function barMarkKey(side: Side, space: number): string {
  return `bar:${side}:${space}`
}
export function lockMarkKey(box: number): string {
  return `lock:${box}`
}

/** A number from 0 to 1 that is always the same for the same key. */
function jitter(key: string): number {
  return variantFor(key, 1000) / 999
}

/**
 * A quick pen hatch: one stroke zigzagging across a spot, its passes
 * running up and to the right the way a right hand crosses something
 * off, each a little further along than the last.
 *
 * Every mark on a Flashpoint Sheet is one of these, because nothing here
 * has authored mark art -- the bar's spaces can be any number, so their
 * marks have to be made rather than drawn. The angle and the corners
 * wander a little, differently for every key, so twelve marks in a row
 * don't come out as twelve copies of one stamp; and being derived from
 * the key rather than random, a mark is the same for every viewer and
 * after every reconnect.
 *
 * `length` is how long each pass is and `spread` how far the passes
 * travel sideways between the first and the last.
 */
export function hatch(key: string, center: { x: number; y: number }, length: number, spread: number, passes: number): string {
  const angle = ((-52 + (jitter(`${key}:angle`) - 0.5) * 18) * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const points = Array.from({ length: passes + 1 }, (_, i) => {
    const along = (i % 2 === 0 ? -1 : 1) * (length / 2) * (0.86 + jitter(`${key}:${i}:along`) * 0.28)
    const across = (i / passes - 0.5) * spread + (jitter(`${key}:${i}:across`) - 0.5) * (spread / passes) * 0.5
    const x = center.x + along * cos - across * sin
    const y = center.y + along * sin + across * cos
    return `${x.toFixed(2)} ${y.toFixed(2)}`
  })
  return `M${points.join('L')}`
}

/** The mark on one bar space: three quick passes that stay inside the
 * space's own ring, so a run of marked spaces still reads as that many
 * marks rather than as one long scribble. */
export function barMarkPath(key: string, center: { x: number; y: number }, radius: number): string {
  return hatch(key, center, radius * 1.55, radius * 0.9, 3)
}

/** The cross-off on a lock. Bigger than the lock and with more passes:
 * opening a box is the round's whole event, so Joshua wants its mark a
 * little exaggerated, like a Trifecta wound. */
export function lockMarkPath(key: string, center: { x: number; y: number }): string {
  return hatch(key, center, 36, 27, 5)
}

/** Ink at less than full strength, as a colour rather than as opacity on
 * the element -- so a dimmed line over a solid fill stays a line, with
 * nothing behind it showing through. The same idea as the other grids'
 * `bg-fg/25`. */
export function ink(strength: number): string {
  return strength >= 1 ? 'var(--color-fg)' : `color-mix(in oklab, var(--color-fg) ${Math.round(strength * 100)}%, transparent)`
}

/** The three strengths a grid cell is drawn at. A locked cell sits
 * between "in play" and "out of the running" until its box is opened. */
export const INK = { live: 1, locked: 0.5, out: 0.25 }
