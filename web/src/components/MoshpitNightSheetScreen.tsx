import { useCallback, useMemo, useRef } from 'react'
import type { ChannelSnapshot, MoshpitNightState, MoshpitSheetConfig, Side } from '@total-tossup-live/shared'
import { MOSHPIT_GRID_SIZE, MOSHPIT_KNOCKOUT, moshpitCellIsPossible, moshpitSquares } from '@total-tossup-live/shared'
import { BATTLE_BURSTS } from '../lib/battleBursts'
import { jitter, variantOrder } from '../lib/markVariant'
import { useFitSheetWidth } from '../lib/useFitSheetWidth'
import { useHandDrawing, type HandStroke } from '../lib/useHandDrawing'
import { CoinRow } from './CoinRow'
import { DrawingHand } from './DrawingHand'
import { NightSheetFooter } from './NightSheetFooter'
import { SheetArea } from './SheetArea'

/** One square of the board, in the units everything on it is laid out in. */
const CELL = 100

/** How much of a square the paper takes back when a flip rules it out:
 * its ink is left at a quarter, as on the other Families' grids. */
const DIM = 0.75
const DIM_MS = 220

/** A pair's label sits on the line between its two cells, halfway down
 * the row. This is the room it takes, in squares, a little generous. */
const LABEL = { width: 0.34, height: 0.18 }

/** How long after a round lands the pen comes down: long enough to see
 * who is attacking first. */
const PEN_LEAD_MS = 450
/** However short the pause, the pen is done by this far through it. */
const PEN_DONE_BY = 0.8
/** What each kind of mark costs the pen, a wound being 1: a knockout is
 * a scribble over the whole square, and lifting between two marks is a
 * hop to a neighbour. */
const KNOCKOUT_WEIGHT = 3.5
const LIFT_WEIGHT = 0.6
/** How long a wound takes to draw. Brisk, because an attack can make
 * seven marks and they all have to fit in its pause. */
const WOUND_MS = 330

/** The pen's thickness, in the board's units. */
const WOUND_WIDTH = 6.5
const KNOCKOUT_WIDTH = 5.5
/** How much of a square its knockout scribble covers, pen and all. */
const KNOCKOUT_REACH = 0.9

/**
 * Where a square's two wounds are slashed across it, top right to bottom
 * left as a right hand would, as fractions of the square. Stand-ins:
 * Joshua means to draw each fighter's own wounds, as on the Trifecta
 * Sheets, and until then every square gets the same two slashes.
 */
const SLASHES = [
  { from: { x: 0.62, y: 0.22 }, to: { x: 0.26, y: 0.7 } },
  { from: { x: 0.8, y: 0.3 }, to: { x: 0.44, y: 0.78 } },
]
/** How far a slash's ends and its bow wander, so no two are stamps. */
const SLASH_WANDER = 0.05

/** Everything that varies per Moshpit Sheet and isn't rules: the
 * drawing, and how much room it has round the grid. Written per Sheet by
 * web/scripts/prep-moshpit-assets.mjs. */
export interface MoshpitSheetArt {
  /** The whole board as Joshua's sheet editor drew it, ink only. */
  image: string
  /** Rows of squares above and below the grid, and columns either side,
   * for a big fighter to hang into. */
  buffer: { rows: number; columns: number }
}

interface MoshpitNightSheetScreenProps {
  snapshot: ChannelSnapshot
  art: MoshpitSheetArt
}

interface Mark {
  key: string
  d: string
  transform?: string
  by: Side
  width: number
  /** What it costs the pen, as a share of a wound's time. */
  weight: number
}

const markKey = (square: number, wound: number) => `${square}:${wound}`

/**
 * The shared screen for every Moshpit Sheet. The board is the Sheet:
 * there is no scene above a grid, because the grid is where the fighters
 * stand.
 *
 * See worker/src/families/moshpit.ts for the rules this renders. Four
 * flips land on a cell and whoever stands there attacks, marking the
 * other side's squares.
 *
 * While the flips come in, the board narrows the way the other Families'
 * grids do: a fighter none of whose cells the round can still land on is
 * faded, and so is the label of a pair that is ruled out. A big fighter
 * stays whole while any of its cells is in play. After the third flip
 * two fighters are left standing out, and after the fourth one: the
 * attacker, with whoever it marks.
 *
 * The drawing is one flat picture, so the fading is done over it, square
 * by square, in the paper's colour. The marks go on top of that and stay
 * at full strength.
 */
export function MoshpitNightSheetScreen({ snapshot, art }: MoshpitNightSheetScreenProps) {
  const nightState = snapshot.nightState as MoshpitNightState
  const config = snapshot.sheetConfig as MoshpitSheetConfig
  const phaseDurationMs = snapshot.phaseEndsAt - snapshot.phaseStartedAt
  // What the round did is drawn during whichever pause it came to rest
  // in. Not during 'flipping', where lastRound has been cleared anyway.
  const lastRound = snapshot.phase !== 'flipping' ? nightState.lastRound : null

  const columns = MOSHPIT_GRID_SIZE + art.buffer.columns * 2
  const rows = MOSHPIT_GRID_SIZE + art.buffer.rows * 2
  const boardWidth = columns * CELL
  const boardHeight = rows * CELL
  const { ref: sheetAreaRef, width } = useFitSheetWidth(columns / rows)

  const squares = useMemo(() => moshpitSquares(config.entities), [config.entities])
  /** A square's top left corner on the board. Rows count up from the
   * bottom of the grid, and the buffer pushes the grid in. */
  const place = useCallback(
    (row: number, column: number) => ({
      x: (column + art.buffer.columns) * CELL,
      y: (MOSHPIT_GRID_SIZE - 1 + art.buffer.rows - row) * CELL,
    }),
    [art.buffer.columns, art.buffer.rows],
  )

  // --- Who stands out ------------------------------------------------------

  const revealedFaces = useMemo(() => nightState.currentRound.flips.map((flip) => flip.face), [nightState.currentRound.flips])
  const standingOut = useMemo(() => {
    const entities = new Set<number>()
    if (lastRound) {
      entities.add(squares[lastRound.cell].entity)
      for (const mark of lastRound.marks) entities.add(squares[mark.square].entity)
    } else {
      config.entities.forEach((entity, index) => {
        if (entity.cells.some((cell) => moshpitCellIsPossible(cell, revealedFaces))) entities.add(index)
      })
    }
    return entities
  }, [config.entities, lastRound, revealedFaces, squares])

  /** The left cell of each pair, which stands for the pair. */
  const pairs = useMemo(
    () =>
      Array.from({ length: (MOSHPIT_GRID_SIZE * MOSHPIT_GRID_SIZE) / 2 }, (_, pair) => {
        const cell = pair * 2
        const inPlay = lastRound
          ? lastRound.cell >> 1 === pair
          : moshpitCellIsPossible(cell, revealedFaces) || moshpitCellIsPossible(cell + 1, revealedFaces)
        const { x, y } = place(squares[cell].row, squares[cell].column)
        return {
          pair,
          inPlay,
          x: x + CELL - (LABEL.width * CELL) / 2,
          y: y + CELL / 2 - (LABEL.height * CELL) / 2,
        }
      }),
    [lastRound, place, revealedFaces, squares],
  )

  // --- The marks -----------------------------------------------------------

  // Marks wobble differently every Night, and the same for everyone
  // watching it.
  const markSeed = `${snapshot.seasonNumber}:${snapshot.weekNumber}:${snapshot.nightNumber}:moshpit`
  const marks = useMemo(() => {
    const deal = variantOrder(markSeed, BATTLE_BURSTS.length)
    const all: Mark[] = []
    nightState.wounds.forEach((count, index) => {
      const square = squares[index]
      if (!square || count <= 0) return
      const { x, y } = place(square.row, square.column)
      // Marked by the other side, in its colour: the physical game's own
      // pen convention.
      const by: Side = config.entities[square.entity].side === 'humans' ? 'demons' : 'humans'
      SLASHES.slice(0, count).forEach((slash, i) => {
        const key = markKey(index, i + 1)
        const wander = (part: string) => (jitter(`${markSeed}:${key}:${part}`) - 0.5) * 2 * SLASH_WANDER
        const from = { x: x + (slash.from.x + wander('fx')) * CELL, y: y + (slash.from.y + wander('fy')) * CELL }
        const to = { x: x + (slash.to.x + wander('tx')) * CELL, y: y + (slash.to.y + wander('ty')) * CELL }
        // Bowed a little, off to one side of the straight line.
        const bow = wander('bow') * 2 * CELL
        const control = { x: (from.x + to.x) / 2 + bow, y: (from.y + to.y) / 2 + bow }
        all.push({
          key,
          d: `M${from.x.toFixed(1)} ${from.y.toFixed(1)}Q${control.x.toFixed(1)} ${control.y.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`,
          by,
          width: WOUND_WIDTH,
          weight: 1,
        })
      })
      if (count >= MOSHPIT_KNOCKOUT) {
        // The knockout is a Battle scribble: one of the cross-offs that
        // Family puts through a whole figure.
        const { d, box } = BATTLE_BURSTS[deal[index % deal.length]]
        const scale = (CELL * KNOCKOUT_REACH - KNOCKOUT_WIDTH) / Math.max(box.width, box.height)
        all.push({
          key: markKey(index, MOSHPIT_KNOCKOUT),
          d,
          transform: `translate(${x + CELL / 2} ${y + CELL / 2}) scale(${scale}) translate(${-(box.x + box.width / 2)} ${-(box.y + box.height / 2)})`,
          by,
          width: KNOCKOUT_WIDTH / scale,
          weight: KNOCKOUT_WEIGHT,
        })
      }
    })
    return all
  }, [config.entities, markSeed, nightState.wounds, place, squares])

  const strokes = useMemo<HandStroke[]>(() => {
    if (!lastRound) return []
    return lastRound.marks.map((mark) => ({
      key: markKey(mark.square, mark.wound),
      weight: mark.wound >= MOSHPIT_KNOCKOUT ? KNOCKOUT_WEIGHT : 1,
    }))
  }, [lastRound])
  const drawing = useMemo(() => new Set(strokes.map((stroke) => stroke.key)), [strokes])

  // Each mark takes its own time, squeezed only if the pause is too
  // short to fit them all.
  const wanted = strokes.reduce((sum, stroke) => sum + (stroke.weight ?? 1), Math.max(0, strokes.length - 1) * LIFT_WEIGHT) * WOUND_MS
  const penMs = Math.max(0, Math.min(wanted, phaseDurationMs * PEN_DONE_BY - PEN_LEAD_MS))
  const penDown = strokes.length > 0 && penMs > 0

  const sheetRef = useRef<HTMLDivElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const pathRefs = useRef(new Map<string, SVGPathElement>())

  useHandDrawing({
    strokes,
    pathFor: (key) => pathRefs.current.get(key),
    handRef,
    startedAt: snapshot.phaseStartedAt + PEN_LEAD_MS,
    durationMs: penDown ? penMs : undefined,
    liftWeight: LIFT_WEIGHT,
    containerRef: sheetRef,
  })

  const maskId = `moshpit-dim-${snapshot.channelId}`
  const fade = { transition: `fill ${DIM_MS}ms ease-out` }

  return (
    <div className="flex h-full w-full flex-col">
      <SheetArea>
        <div ref={sheetAreaRef} className="flex h-full w-full items-center justify-center">
          {width > 0 && (
            <div ref={sheetRef} className="relative bg-bg" style={{ width, height: (width * rows) / columns }}>
              {/* Stretched to the box, which is the drawing's own shape. */}
              <div
                className="absolute inset-0 bg-fg"
                style={{
                  WebkitMaskImage: `url(${art.image})`,
                  maskImage: `url(${art.image})`,
                  WebkitMaskSize: '100% 100%',
                  maskSize: '100% 100%',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                }}
              />
              <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 ${boardWidth} ${boardHeight}`} aria-hidden>
                {/* The fading: paper laid back over whatever is not in
                    play. White in the mask is where it lands. A label is
                    cut out or filled in after the squares, because it
                    straddles two of them and can differ from both. */}
                <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={boardWidth} height={boardHeight}>
                  <rect width={boardWidth} height={boardHeight} fill="#000" />
                  {squares.map((square, index) => {
                    const { x, y } = place(square.row, square.column)
                    return (
                      <rect
                        key={index}
                        x={x}
                        y={y}
                        width={CELL}
                        height={CELL}
                        style={{ ...fade, fill: standingOut.has(square.entity) ? '#000' : '#fff' }}
                      />
                    )
                  })}
                  {pairs.map(({ pair, inPlay, x, y }) => (
                    <rect
                      key={pair}
                      x={x}
                      y={y}
                      width={LABEL.width * CELL}
                      height={LABEL.height * CELL}
                      rx={4}
                      style={{ ...fade, fill: inPlay ? '#000' : '#fff' }}
                    />
                  ))}
                </mask>
                <rect width={boardWidth} height={boardHeight} fill="var(--color-bg)" opacity={DIM} mask={`url(#${maskId})`} />

                {marks.map((mark) => {
                  const isDrawing = penDown && drawing.has(mark.key)
                  return (
                    <path
                      // Remounted once it is finished, to be clean of the
                      // offset the frame loop wrote to it (see TrifectaMarks).
                      key={isDrawing ? `${mark.key}-drawing` : mark.key}
                      ref={(element) => {
                        if (!isDrawing) return
                        if (element) pathRefs.current.set(mark.key, element)
                        else pathRefs.current.delete(mark.key)
                      }}
                      d={mark.d}
                      transform={mark.transform}
                      fill="none"
                      stroke={`var(--color-${mark.by})`}
                      strokeWidth={mark.width}
                      // Round joins: a scribble doubles back on itself,
                      // and a mitred corner there is a spike that leaves
                      // the square.
                      strokeLinejoin="round"
                      // A round cap would leave a dot where the pen is
                      // about to come down.
                      strokeLinecap={isDrawing ? 'butt' : 'round'}
                      pathLength={isDrawing ? 1 : undefined}
                      strokeDasharray={isDrawing ? '1 2' : undefined}
                      strokeDashoffset={isDrawing ? 1 : undefined}
                    />
                  )
                })}
              </svg>
              {lastRound && penDown && <DrawingHand ref={handRef} isRed={lastRound.side === 'demons'} />}
            </div>
          )}
        </div>
      </SheetArea>

      {/* CoinFrame — fixed height, same convention as every other Sheet. */}
      <div className="flex h-[130px] shrink-0 flex-col items-center gap-1">
        <div className="w-full min-h-0 flex-1">
          <CoinRow
            slots={4}
            flips={nightState.currentRound.flips}
            isFlipping={snapshot.phase === 'flipping'}
            phaseDurationMs={phaseDurationMs}
            flipKey={snapshot.pendingFlip?.sequenceIndex ?? -1}
          />
        </div>
      </div>

      {/* ScoreFrame — fixed height, NightSheetFooter alone, centered. */}
      <div className="flex h-[152px] shrink-0 flex-col items-center justify-center gap-2 border-t-2 border-fg bg-card px-4">
        <NightSheetFooter snapshot={snapshot} />
      </div>
    </div>
  )
}
