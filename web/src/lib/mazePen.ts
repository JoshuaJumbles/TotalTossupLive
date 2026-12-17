import type { Side } from '@total-tossup-live/shared'
import type { DrawnStroke } from '../components/TrifectaMarks'
import { jitter } from './markVariant'

/**
 * Where the pen goes on a Maze Sheet: turning a side's points into a line
 * through its corridor, with a stop to draw something in every room.
 *
 * A step runs from one stop to the next, and a stop is a corner or a
 * room. Everything here is in the Sheet art's own units and comes out the
 * same for the same seed, so every viewer sees one line.
 */

export interface MazePoint {
  x: number
  y: number
}

/** A room on a route. `enter` and `exit` are just inside its doorways. */
export interface MazeRoom {
  center: MazePoint
  /** Missing on the Start. */
  enter?: MazePoint
  /** Missing on the End. */
  exit?: MazePoint
  /** What the side draws on arriving. */
  flourish: DrawnStroke[]
}

export type MazeStop = MazePoint | MazeRoom

/** Generated per Sheet by web/scripts/prep-maze-assets.mjs. */
export interface MazeArt {
  viewBox: { minX: number; minY: number; width: number; height: number }
  /** The maze's outer walls. */
  frame: { x: number; y: number; width: number; height: number }
  /** The distance between two corridors. */
  cell: number
  strokeWidth: number
  /** Each maze side's stops, indexed by step: 0 is the Start. */
  routes: Partial<Record<Side, MazeStop[]>>
  /** Each marking side's marks, index-aligned with its config zones. */
  marks: Partial<Record<Side, DrawnStroke[][]>>
}

/** One thing the pen does without lifting. */
export interface PenStroke extends DrawnStroke {
  key: string
  /** The maze line is smooth; authored drawings keep their spiked ends. */
  kind: 'line' | 'drawing'
}

/** A point is worth this many steps. The last one can be short. */
export const STEPS_PER_POINT = 4

/** How far a corner can be off the middle of the corridor, in cells. The
 * walls are about 0.4 away. */
const CORNER_WANDER = 0.13
/** How far a straight can bow, in cells. */
const LINE_BOW = 0.06
/** How far into a room the line goes: this many cells towards the middle,
 * but never more than this much of the way there. */
const ROOM_REACH = 0.9
const ROOM_REACH_SHARE = 0.45

const isRoom = (stop: MazeStop): stop is MazeRoom => 'center' in stop

function wander(key: string, at: MazePoint, cell: number): MazePoint {
  return {
    x: at.x + (jitter(`${key}:x`) - 0.5) * 2 * CORNER_WANDER * cell,
    y: at.y + (jitter(`${key}:y`) - 0.5) * 2 * CORNER_WANDER * cell,
  }
}

/** A little way into the room from one of its doorways, towards its middle. */
function inside(doorway: MazePoint, center: MazePoint, cell: number): MazePoint {
  const distance = Math.hypot(center.x - doorway.x, center.y - doorway.y)
  const share = distance === 0 ? 0 : Math.min((ROOM_REACH * cell) / distance, ROOM_REACH_SHARE)
  return { x: doorway.x + (center.x - doorway.x) * share, y: doorway.y + (center.y - doorway.y) * share }
}

/** How many steps in a side is with this many points. */
export function stepsFor(route: readonly MazeStop[], points: number): number {
  return Math.min(points * STEPS_PER_POINT, route.length - 1)
}

/**
 * Everything the pen draws between two steps of a route, in order: the
 * line, broken wherever it reaches a room, and that room's flourish.
 *
 * Arriving at a room, the line goes in through the doorway and a short
 * way towards the middle, then stops for the flourish. The next step
 * starts near the middle again and leaves the same way. So a move that
 * ends on a room ends with its flourish, and the way out waits for the
 * side's next turn.
 */
export function mazeStrokes(art: MazeArt, side: Side, seed: string, fromStep: number, toStep: number): PenStroke[] {
  const route = art.routes[side] ?? []
  const strokes: PenStroke[] = []
  const keyOf = (step: number) => `${seed}:${side}:${step}`
  const fmt = (p: MazePoint) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`

  let line: { key: string; d: string; length: number; at: MazePoint } | null = null
  const start = (step: number, at: MazePoint) => {
    line = { key: `line:${side}:${step}`, d: `M${fmt(at)}`, length: 0, at }
  }
  const lineTo = (key: string, to: MazePoint) => {
    if (!line) return
    const { at } = line
    const length = Math.hypot(to.x - at.x, to.y - at.y)
    if (length === 0) return
    const bow = (jitter(`${key}:bow`) - 0.5) * 2 * LINE_BOW * art.cell
    const middle = {
      x: (at.x + to.x) / 2 - ((to.y - at.y) / length) * bow * 2,
      y: (at.y + to.y) / 2 + ((to.x - at.x) / length) * bow * 2,
    }
    line.d += `Q${fmt(middle)} ${fmt(to)}`
    line.length += length
    line.at = to
  }
  const finish = () => {
    if (line && line.length > 0) strokes.push({ key: line.key, d: line.d, length: line.length, kind: 'line' })
    line = null
  }

  for (let step = fromStep + 1; step <= Math.min(toStep, route.length - 1); step++) {
    const from = route[step - 1]
    const to = route[step]

    if (isRoom(from) && from.exit) {
      const doorway = wander(`${keyOf(step - 1)}:exit`, from.exit, art.cell)
      start(step, inside(doorway, from.center, art.cell))
      lineTo(`${keyOf(step - 1)}:out`, doorway)
    } else if (!line && !isRoom(from)) {
      start(step, wander(keyOf(step - 1), from, art.cell))
    }

    if (isRoom(to)) {
      if (to.enter) {
        const doorway = wander(`${keyOf(step)}:enter`, to.enter, art.cell)
        lineTo(keyOf(step), doorway)
        lineTo(`${keyOf(step)}:in`, inside(doorway, to.center, art.cell))
      }
      finish()
      to.flourish.forEach((stroke, i) => strokes.push({ ...stroke, key: `room:${side}:${step}:${i}`, kind: 'drawing' }))
    } else {
      lineTo(keyOf(step), wander(keyOf(step), to, art.cell))
    }
  }
  finish()
  return strokes
}
