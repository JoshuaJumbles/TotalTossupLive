import { useMemo, useRef } from 'react'
import type { Side } from '@total-tossup-live/shared'
import { useHandDrawing, type HandStroke } from '../lib/useHandDrawing'
import { DrawingHand } from './DrawingHand'

/** How long after a round lands the pen comes down. */
const PEN_LEAD_MS = 450
/** However short the pause, the pen is done by this far through it. */
const PEN_DONE_BY = 0.8

/** One finished thing the pen has drawn, in a single stroke. */
export interface PenMark {
  key: string
  d: string
  /** Whose pen. Their colour, whichever side the mark is on. */
  by: Side
  /** In the layer's own units, whatever `place` does. */
  width: number
  /** Generated hatches turn smoothly; Joshua's drawn marks keep the
   * spiked ends a miter gives them. */
  round?: boolean
  /** Puts a path drawn in some other space where it belongs: the point in
   * it to centre on `at`, and how much to scale it by. */
  place?: { center: { x: number; y: number }; at: { x: number; y: number }; scale: number }
}

interface PenMarksProps {
  /** The layer's own space, which is stretched over its parent. */
  width: number
  height: number
  marks: PenMark[]
  /** The mark this round made, during the pause it is drawn in. */
  drawingKey: string | null
  phaseStartedAt: number
  phaseDurationMs: number
  /** How long the mark takes to draw, if the pause has room for it. */
  drawMs: number
}

/**
 * Marks over a Sheet, one of which may be being drawn by a hand: for the
 * Families where a round makes exactly one mark, Battle and Teamwork.
 * Fills its nearest positioned parent.
 */
export function PenMarks({ width, height, marks, drawingKey, phaseStartedAt, phaseDurationMs, drawMs }: PenMarksProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const pathRef = useRef<SVGPathElement>(null)

  const drawing = marks.find((mark) => mark.key === drawingKey)
  const strokeKey = drawing?.key
  const strokes = useMemo<HandStroke[]>(() => (strokeKey === undefined ? [] : [{ key: strokeKey }]), [strokeKey])
  const penMs = Math.max(0, Math.min(drawMs, phaseDurationMs * PEN_DONE_BY - PEN_LEAD_MS))

  useHandDrawing({
    strokes,
    pathFor: () => pathRef.current,
    handRef,
    startedAt: phaseStartedAt + PEN_LEAD_MS,
    durationMs: penMs > 0 ? penMs : undefined,
    containerRef,
  })

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0">
      <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden>
        {marks.map((mark) => {
          const isDrawing = mark === drawing && penMs > 0
          const { place } = mark
          return (
            <path
              // Remounted once it is finished, to be clean of the offset
              // the frame loop wrote to it (see TrifectaMarks).
              key={isDrawing ? `${mark.key}-drawing` : mark.key}
              ref={isDrawing ? pathRef : undefined}
              d={mark.d}
              transform={
                place &&
                `translate(${place.at.x} ${place.at.y}) scale(${place.scale}) translate(${-place.center.x} ${-place.center.y})`
              }
              fill="none"
              stroke={`var(--color-${mark.by})`}
              strokeWidth={mark.width / (place?.scale ?? 1)}
              strokeLinejoin={mark.round ? 'round' : 'miter'}
              // A round cap would leave a dot where the pen is about to
              // come down.
              strokeLinecap={mark.round && !isDrawing ? 'round' : 'butt'}
              strokeMiterlimit={10}
              pathLength={isDrawing ? 1 : undefined}
              strokeDasharray={isDrawing ? '1 2' : undefined}
              strokeDashoffset={isDrawing ? 1 : undefined}
            />
          )
        })}
      </svg>
      {drawing && <DrawingHand ref={handRef} isRed={drawing.by === 'demons'} />}
    </div>
  )
}
