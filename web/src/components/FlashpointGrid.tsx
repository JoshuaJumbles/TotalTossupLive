import type { CoinFace, FlashpointSheetConfig } from '@total-tossup-live/shared'
import { cellIsPossible, lockBoxIndexFor } from '@total-tossup-live/shared'
import lockBody from '../assets/flashpoint/lock-body.png'
import lockBodyFill from '../assets/flashpoint/lock-body-fill.png'
import lockShackle from '../assets/flashpoint/lock-shackle.png'
import lockShackleFill from '../assets/flashpoint/lock-shackle-fill.png'
import { maskStyle } from '../lib/maskStyle'
import { SYMBOL_PAIRS } from '../lib/symbolGrid'
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  GRID_HEIGHT,
  INK,
  LABEL_ROOM,
  MARK_COLOR,
  SHEET_WIDTH,
  ink,
  lockBoxGeometry,
  lockMarkKey,
  lockMarkPath,
  type Rect,
  CELL_SYMBOL_HEIGHT,
  CELL_SYMBOL_MAX_ASPECT,
} from '../lib/flashpointLayout'

function percentRect(rect: Rect) {
  return {
    left: `${(rect.x / SHEET_WIDTH) * 100}%`,
    top: `${(rect.y / GRID_HEIGHT) * 100}%`,
    width: `${(rect.width / SHEET_WIDTH) * 100}%`,
    height: `${(rect.height / GRID_HEIGHT) * 100}%`,
  }
}

const VIEW_BOX = `0 0 ${SHEET_WIDTH} ${GRID_HEIGHT}`

interface FlashpointGridProps<TIcon extends string> {
  config: FlashpointSheetConfig<TIcon>
  /** Indexes into config.lockBoxes that have been opened this Night. */
  unlocked: readonly number[]
  /** Icon key -> the symbol's ink, alpha only. */
  iconSrc: Record<TIcon, string>
  /** The Sheet's width on screen, which the numbers are sized against. */
  width: number
  /** The current round's flips so far; drives the narrowing-focus dim. */
  revealedFaces?: readonly (CoinFace | null)[]
  /** Seeds the marks' wobble, so they differ from Night to Night. */
  markSeed: string
  /** The box whose lock is being crossed off right now, if this is the
   * pause for it. */
  drawingBox: number | null
  /** How long into the pause the cross-off lands, so the box's numbers
   * can come up to full strength as it does rather than before. */
  unlockDelayMs: number
  /** Hands a path that is being drawn to whoever is moving the pen. */
  registerPath: (key: string, element: SVGPathElement | null) => void
}

/**
 * The Flashpoint Family's coin-result grid: the same 4x4 skeleton, pair
 * labels and narrowing-focus dim as the other grids, where a cell holds
 * a number and its side's symbol -- how many spaces that side marks.
 *
 * And the lock boxes. Each is a frame around two cells of one side, one
 * above the other, with a lock on its inner edge where the two meet. The
 * frame is generated (a hatched band between two lines) and the lock is
 * Joshua's art in two pieces, the shackle behind the frame and the body
 * in front, so the frame passes through the lock.
 *
 * A locked cell is drawn at a middle strength, between a cell in play and
 * one a flip has ruled out, until its box is opened. Opening a box is a
 * scribble across its lock, in that side's colour, which then stays.
 *
 * The layers, back to front, are what make the lock work: grid lines,
 * each box's paper, shackles, frames, the cells themselves, lock bodies,
 * pair labels, and the cross-offs on top.
 */
export function FlashpointGrid<TIcon extends string>({
  config,
  unlocked,
  iconSrc,
  width,
  revealedFaces = [],
  markSeed,
  drawingBox,
  unlockDelayMs,
  registerPath,
}: FlashpointGridProps<TIcon>) {
  const roundFullyResolved = revealedFaces.length >= 4
  const scale = width / SHEET_WIDTH

  const boxes = config.lockBoxes.map((box, index) => ({
    index,
    side: config.arrangement[box.cells[0].pairIndex][box.cells[0].half].side,
    geometry: lockBoxGeometry(box),
    // A box neither of whose cells can still come up is drawn as faint
    // as they are, or its frame would be the loudest thing on the grid.
    strength: box.cells.some((cell) => cellIsPossible(cell.pairIndex, cell.half, revealedFaces)) ? INK.live : INK.out,
  }))

  return (
    <div className="relative h-full w-full">
      <svg className="absolute inset-0 h-full w-full" viewBox={VIEW_BOX} aria-hidden>
        <rect width={SHEET_WIDTH} height={GRID_HEIGHT} fill="var(--color-bg)" />
        {[1, 2, 3].map((i) => (
          <g key={i} stroke="var(--color-fg)" strokeWidth={1}>
            <line x1={i * CELL_WIDTH} y1={0} x2={i * CELL_WIDTH} y2={GRID_HEIGHT} />
            <line x1={0} y1={i * CELL_HEIGHT} x2={SHEET_WIDTH} y2={i * CELL_HEIGHT} />
          </g>
        ))}
        <rect x={1} y={1} width={SHEET_WIDTH - 2} height={GRID_HEIGHT - 2} fill="none" stroke="var(--color-fg)" strokeWidth={2} />
        {/* A box's own paper, over the grid line between its two cells:
            the two read as one compartment. */}
        {boxes.map(({ index, geometry }) => (
          <rect key={index} {...geometry.outer} fill="var(--color-bg)" />
        ))}
      </svg>

      {boxes.map(({ index, geometry, strength }) => (
        <div key={index} className="absolute" style={percentRect(geometry.shackle)}>
          <div className="absolute inset-0 bg-bg" style={maskStyle(lockShackleFill)} />
          <div className="absolute inset-0 transition-colors duration-300" style={{ ...maskStyle(lockShackle), backgroundColor: ink(strength) }} />
        </div>
      ))}

      <svg className="absolute inset-0 h-full w-full" viewBox={VIEW_BOX} aria-hidden>
        <defs>
          <pattern id="flashpoint-frame-hatch" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <line x1="0" y1="1.3" x2="2.6" y2="1.3" stroke="var(--color-fg)" strokeWidth="0.75" />
          </pattern>
        </defs>
        {boxes.map(({ index, geometry, strength }) => {
          const { outer, inner } = geometry
          const band =
            `M${outer.x} ${outer.y}h${outer.width}v${outer.height}h${-outer.width}Z` +
            `M${inner.x} ${inner.y}v${inner.height}h${inner.width}v${-inner.height}Z`
          return (
            <g key={index}>
              {/* Solid paper first, so the shackle behind is hidden by
                  the frame rather than showing between its hatch lines. */}
              <path d={band} fill="var(--color-bg)" />
              <path d={band} fill="url(#flashpoint-frame-hatch)" opacity={strength * 0.6} className="transition-opacity duration-300" />
              <rect {...outer} fill="none" strokeWidth={1.8} className="transition-colors duration-300" style={{ stroke: ink(strength) }} />
              <rect {...inner} fill="none" strokeWidth={1.4} className="transition-colors duration-300" style={{ stroke: ink(strength) }} />
            </g>
          )
        })}
      </svg>

      <div className="absolute inset-0 grid grid-cols-4 grid-rows-4 font-display leading-none" style={{ fontSize: 27 * scale }}>
        {Array.from({ length: 4 }).flatMap((_, row) =>
          Array.from({ length: 4 }).map((_, col) => {
            const pairCol = Math.floor(col / 2)
            const half: 'o' | 'x' = col % 2 === 0 ? 'o' : 'x'
            const pair = SYMBOL_PAIRS[pairCol * 4 + row]
            const cell = config.arrangement[pair.index][half]
            const box = lockBoxIndexFor(config.lockBoxes, pair.index, half)
            const locked = box !== -1 && !unlocked.includes(box)
            const possible = cellIsPossible(pair.index, half, revealedFaces)
            const color = ink(!possible ? INK.out : locked ? INK.locked : INK.live)
            // The cell that just opened its box comes up to full strength
            // as the pen crosses the lock off, not the moment the flip lands.
            const transitionDelay = box !== -1 && box === drawingBox ? `${unlockDelayMs}ms` : undefined

            return (
              <div
                key={`${row}-${col}`}
                // The label sits on the line between a pair's two cells, so
                // the O cell gives up room on its right and the X on its left.
                className="flex items-center justify-center gap-[0.12em]"
                style={{ [half === 'o' ? 'paddingRight' : 'paddingLeft']: `${LABEL_ROOM * 100}%` }}
              >
                <span className="transition-colors duration-300" style={{ color, transitionDelay }}>
                  {cell.value}
                </span>
                <div
                  className="shrink-0 transition-colors duration-300"
                  style={{
                    ...maskStyle(iconSrc[config.icons[cell.side]]),
                    height: `${CELL_SYMBOL_HEIGHT * 100}%`,
                    backgroundColor: color,
                    transitionDelay,
                  }}
                >
                  {/* Never seen: it gives the mask's box the symbol's own
                      proportions, up to the widest a symbol may be. Past
                      that the mask fits itself inside the box, shorter. */}
                  <img
                    src={iconSrc[config.icons[cell.side]]}
                    alt=""
                    className="h-full w-auto opacity-0"
                    style={{ maxWidth: CELL_HEIGHT * CELL_SYMBOL_HEIGHT * CELL_SYMBOL_MAX_ASPECT * scale }}
                  />
                </div>
              </div>
            )
          }),
        )}
      </div>

      {boxes.map(({ index, geometry, strength }) => (
        <div key={index} className="absolute" style={percentRect(geometry.body)}>
          <div className="absolute inset-0 bg-bg" style={maskStyle(lockBodyFill)} />
          <div className="absolute inset-0 transition-colors duration-300" style={{ ...maskStyle(lockBody), backgroundColor: ink(strength) }} />
        </div>
      ))}

      <div className="pointer-events-none absolute inset-0">
        {SYMBOL_PAIRS.map((pair, i) => {
          const pairCol = Math.floor(i / 4)
          const pairRow = i % 4
          const oPossible = cellIsPossible(pair.index, 'o', revealedFaces)
          const xPossible = cellIsPossible(pair.index, 'x', revealedFaces)
          const labelActive = !roundFullyResolved && (oPossible || xPossible)
          return (
            <span
              key={pair.index}
              className="absolute -translate-x-1/2 -translate-y-1/2 bg-bg px-0.5 font-body text-xs uppercase tracking-widest"
              style={{ left: `${(pairCol * 2 + 1) * 25}%`, top: `${(pairRow + 0.5) * 25}%` }}
            >
              <span className={`transition-colors duration-300 ${labelActive ? 'text-fg' : 'text-fg/30'}`}>{pair.label}</span>
            </span>
          )
        })}
      </div>

      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox={VIEW_BOX} aria-hidden>
        {boxes
          .filter(({ index }) => unlocked.includes(index))
          .map(({ index, side, geometry }) => {
            const isDrawing = index === drawingBox
            const key = lockMarkKey(index)
            return (
              <path
                // Drawing and settled are different keys on purpose; see
                // FlashpointBars.
                key={`${key}${isDrawing ? ':drawing' : ''}`}
                ref={isDrawing ? (element) => registerPath(key, element) : undefined}
                d={lockMarkPath(`${markSeed}:${key}`, geometry.lockCenter)}
                fill="none"
                stroke={MARK_COLOR[side]}
                strokeWidth={3.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={isDrawing ? 1 : undefined}
                strokeDasharray={isDrawing ? 1 : undefined}
                strokeDashoffset={isDrawing ? 1 : undefined}
              />
            )
          })}
      </svg>
    </div>
  )
}
