import type { FlashpointNightState, Side } from '@total-tossup-live/shared'
import { maskStyle } from '../lib/maskStyle'
import {
  BAND_BORDER,
  BAND_HEIGHT,
  MARK_COLOR,
  SHEET_WIDTH,
  barGeometry,
  barMarkKey,
  barMarkPath,
  type Rect,
} from '../lib/flashpointLayout'

const SIDES: Side[] = ['humans', 'demons']

function percentRect(rect: Rect) {
  return {
    left: `${(rect.x / SHEET_WIDTH) * 100}%`,
    top: `${(rect.y / BAND_HEIGHT) * 100}%`,
    width: `${(rect.width / SHEET_WIDTH) * 100}%`,
    height: `${(rect.height / BAND_HEIGHT) * 100}%`,
  }
}

interface FlashpointBarsProps {
  barLength: number
  /** The side on the left of the scene, whose bar is the upper one. */
  leftSide: Side
  nightState: FlashpointNightState
  /** Each side's symbol, as ink and as its solid shape. */
  symbols: Record<Side, { ink: string; fill: string }>
  /** Seeds the marks' wobble, so they differ from Night to Night. */
  markSeed: string
  /** The spaces being marked right now, if this is the pause for it. */
  drawing: { side: Side; spaces: number[] } | null
  /** Hands a path that is being drawn to whoever is moving the pen. */
  registerPath: (key: string, element: SVGPathElement | null) => void
}

/**
 * The band between the scene and the grid: each side's bar, a row of
 * numbered spaces counting away from that side's symbol. The first side
 * to mark every space of its own bar wins the Night.
 *
 * Generated rather than drawn. The bars are the same on every Flashpoint
 * Sheet, so Joshua exports only the scene above them, and how many
 * spaces a bar has comes from the Sheet's config -- which makes the
 * length of a Night a number to change, not art to redraw.
 */
export function FlashpointBars({ barLength, leftSide, nightState, symbols, markSeed, drawing, registerPath }: FlashpointBarsProps) {
  const bars = { humans: barGeometry('humans', barLength, leftSide), demons: barGeometry('demons', barLength, leftSide) }
  const fontSize = bars.humans.radius * (barLength >= 10 ? 0.86 : 1)

  return (
    <div className="relative h-full w-full">
      <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${SHEET_WIDTH} ${BAND_HEIGHT}`} aria-hidden>
        <defs>
          {/* The page's halftone: two offset rows of dots to a tile. */}
          <pattern id="flashpoint-band-dots" width="5" height="5" patternUnits="userSpaceOnUse">
            <circle cx="1.25" cy="1.25" r="0.85" fill="var(--color-fg)" />
            <circle cx="3.75" cy="3.75" r="0.85" fill="var(--color-fg)" />
          </pattern>
        </defs>
        <rect width={SHEET_WIDTH} height={BAND_HEIGHT} fill="var(--color-bg)" />
        <rect width={SHEET_WIDTH} height={BAND_HEIGHT} fill="url(#flashpoint-band-dots)" opacity={0.55} />
        <path
          d={`M${BAND_BORDER / 2} 0V${BAND_HEIGHT - BAND_BORDER / 2}H${SHEET_WIDTH - BAND_BORDER / 2}V0`}
          fill="none"
          stroke="var(--color-fg)"
          strokeWidth={BAND_BORDER}
        />

        {SIDES.map((side) => {
          const bar = bars[side]
          return (
            <g key={side}>
              {bar.centers.map((center, space) => (
                <g key={space}>
                  <circle
                    cx={center.x}
                    cy={center.y}
                    r={bar.radius - 1.3}
                    fill="var(--color-bg)"
                    stroke="var(--color-fg)"
                    strokeWidth={2.6}
                  />
                  <text
                    x={center.x}
                    y={center.y}
                    dy="0.36em"
                    textAnchor="middle"
                    className="font-display"
                    fontSize={fontSize}
                    fill="var(--color-fg)"
                  >
                    {space + 1}
                  </text>
                </g>
              ))}
            </g>
          )
        })}

        {SIDES.flatMap((side) =>
          Array.from({ length: nightState.marked[side] }, (_, space) => {
            const isDrawing = drawing?.side === side && drawing.spaces.includes(space)
            const key = barMarkKey(side, space)
            return (
              <path
                // Drawing and settled are different keys on purpose: the
                // pen writes the dash offset as an inline style, which
                // React can't clear, so the same element would carry it
                // into the next round. See TrifectaMarks.
                key={`${key}${isDrawing ? ':drawing' : ''}`}
                ref={isDrawing ? (element) => registerPath(key, element) : undefined}
                d={barMarkPath(`${markSeed}:${key}`, bars[side].centers[space], bars[side].radius)}
                fill="none"
                stroke={MARK_COLOR[side]}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={isDrawing ? 1 : undefined}
                strokeDasharray={isDrawing ? 1 : undefined}
                strokeDashoffset={isDrawing ? 1 : undefined}
              />
            )
          }),
        )}
      </svg>

      {SIDES.map((side) => (
        <div key={side} className="absolute" style={percentRect(bars[side].symbol)}>
          {/* The shape in paper under the ink, so the band's dots don't
              show through the symbol. */}
          <div className="absolute inset-0 bg-bg" style={maskStyle(symbols[side].fill)} />
          <div className="absolute inset-0 bg-fg" style={maskStyle(symbols[side].ink)} />
        </div>
      ))}
    </div>
  )
}
