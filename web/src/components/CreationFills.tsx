import { useMemo, useRef } from 'react'
import type { CreationNightState, Side } from '@total-tossup-live/shared'
import { maskStyle } from '../lib/maskStyle'
import { useHandDrawing, type HandStroke } from '../lib/useHandDrawing'
import { DrawingHand } from './DrawingHand'
import type { DrawnMarkSet } from './TrifectaMarks'

/** A side fills in its OWN shape, in its own colour. Every other Family
 * marks the opponent's half of the Sheet in the marker's colour, which
 * comes to the opposite mapping; this is the one place the pen and the
 * shape belong to the same side. */
const FILL_COLOR: Record<Side, string> = {
  humans: 'var(--color-humans)',
  demons: 'var(--color-demons)',
}

/**
 * What lifting the pen between two strokes of a fill is worth, in the
 * same units as stroke length. Much less than the default a Trifecta mark
 * uses: a fill's lifts are mostly short hops to the next patch of the
 * same zone, and at the default a zone with a few of them would spend
 * more of its window travelling than drawing.
 */
const FILL_LIFT_WEIGHT = 45

interface CreationFillsProps {
  nightState: CreationNightState
  /** Each zone's hatch as pen strokes, generated from the Sheet's zone
   * map by web/scripts/extract-fill-zones.mjs. */
  art: DrawnMarkSet
  /** The Sheet's line art, alpha only. Drawn here rather than by the
   * screen because the layering is the whole trick: see below. */
  sceneImage: string
  /** When this pause began, on the server's clock, so a viewer who
   * reconnects mid-pause picks the drawing up where it actually is. */
  phaseStartedAt: number
  /** The pause this round landed in, if it's one where the zones that
   * were just filled should be drawn rather than shown settled. */
  phaseDurationMs?: number
}

/**
 * A Creation Sheet's scene: every filled zone hatched in, underneath the
 * line art.
 *
 * Three layers, in this order. The hatch goes down first; the Sheet's ink
 * is drawn over it; the hand is on top of both. Putting the ink above the
 * hatch is what lets the strokes run right up to a zone's edge and a
 * little under it, the way a zone coloured in by hand meets its outline,
 * without the generator having to know exactly where that edge is -- the
 * bold line the zones are drawn with hides the difference.
 *
 * The zones filled this round are drawn in by the hand, stroke by stroke,
 * through the same animator the Trifecta marks and Rock Paper Flipper's
 * arrows use. Which zones those are comes straight off
 * nightState.lastRound, so it survives a reconnect.
 */
export function CreationFills({ nightState, art, sceneImage, phaseStartedAt, phaseDurationMs }: CreationFillsProps) {
  const lastRound = nightState.lastRound
  const drawingSide = lastRound?.side
  const drawingZones = useMemo(() => {
    if (!phaseDurationMs || !lastRound) return []
    return lastRound.zones.filter((index) => art.marks[lastRound.side][index]?.length > 0)
  }, [art, lastRound, phaseDurationMs])

  /** This round's strokes in draw order, across however many zones it
   * filled. Weighted by length so the pen keeps one speed throughout. */
  const strokes = useMemo<HandStroke[]>(() => {
    if (drawingZones.length === 0 || !drawingSide) return []
    return drawingZones.flatMap((zone) =>
      art.marks[drawingSide][zone].map((stroke, index) => ({
        key: `${zone}:${index}`,
        weight: stroke.length,
      })),
    )
  }, [art, drawingSide, drawingZones])

  const containerRef = useRef<HTMLDivElement>(null)
  const pathRefs = useRef(new Map<string, SVGPathElement>())
  const handRef = useRef<HTMLDivElement>(null)

  useHandDrawing({
    strokes,
    pathFor: (key) => pathRefs.current.get(key),
    handRef,
    startedAt: phaseStartedAt,
    durationMs: phaseDurationMs,
    liftWeight: FILL_LIFT_WEIGHT,
    containerRef,
  })

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0">
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`${art.viewBox.minX} ${art.viewBox.minY} ${art.viewBox.width} ${art.viewBox.height}`}
        // The line art is stretched to this same box, so the hatch
        // matches it exactly rather than being letterboxed against it.
        preserveAspectRatio="none"
        aria-hidden
      >
        {(['humans', 'demons'] as Side[]).flatMap((side) =>
          nightState.filled[side].flatMap((zone) => {
            const zoneStrokes = art.marks[side][zone]
            if (!zoneStrokes) return []
            const isDrawing = side === drawingSide && drawingZones.includes(zone)

            return zoneStrokes.map((stroke, index) => (
              <path
                // Drawing and settled forms get different keys, for the
                // reason TrifectaMarks gives: the frame loop writes
                // strokeDashoffset inline, and only a remount clears it.
                key={`${side}-${zone}-${index}${isDrawing ? '-drawing' : ''}`}
                ref={
                  isDrawing
                    ? (el) => {
                        const key = `${zone}:${index}`
                        if (el) pathRefs.current.set(key, el)
                        else pathRefs.current.delete(key)
                      }
                    : undefined
                }
                d={stroke.d}
                fill="none"
                stroke={FILL_COLOR[side]}
                strokeWidth={art.strokeWidth}
                // Round, unlike the Trifecta marks' miters: a zigzag's
                // turns are where the pen doubles back at a zone's edge,
                // and a mitered turn would spike out past the line.
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={isDrawing ? 1 : undefined}
                strokeDasharray={isDrawing ? 1 : undefined}
                strokeDashoffset={isDrawing ? 1 : undefined}
              />
            ))
          }),
        )}
      </svg>

      <div className="absolute inset-0 bg-fg" style={maskStyle(sceneImage)} />

      {drawingSide && strokes.length > 0 && <DrawingHand ref={handRef} isRed={drawingSide === 'demons'} />}
    </div>
  )
}
