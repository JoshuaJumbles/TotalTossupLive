import type { Side, TeamworkNightState } from '@total-tossup-live/shared'
import { hatch } from '../lib/hatch'
import { PenMarks, type PenMark } from './PenMarks'

/**
 * The generic Teamwork Family bars renderer -- one component for every
 * Sheet, replacing what used to be a near-duplicate BarricadeBars/
 * CloudFightBars pair. A Sheet supplies its own `layout`: per-icon cell
 * geometry (real pixel positions in Figma's own 409x311 scene frame) plus
 * which side that icon belongs to (decides the mark's color).
 *
 * Rendering is just "for each of the 4 tracks (humans/demons x
 * action/defense), draw each mark at that icon's own cell for its
 * position in the track." A track's own combined mark index is what
 * makes CloudFight's jetpack/bow "handoff" fall out for free -- humans'
 * action track is `['bow', 'jetpack', ...]`, and mapping each entry by
 * its position in *that* array, not a per-icon count, is what makes an
 * icon land on the correct global position number while still drawing on
 * its own icon-specific lane (see barricadeSheetArt.ts/
 * cloudFightSheetArt.ts for both Sheets' own layouts, and Josh's own
 * worked example this was verified against live).
 */
export interface BarCellGeometry {
  leftPx: number
  topPx: number
  sizePx: number
}

/** One icon's own bar geometry: which cells it fills (ordered nearest-to-
 * center/position-1 first, matching how the bar actually fills) and which
 * side owns it, deciding the mark's color. */
export interface TeamworkIconBarGeometry {
  cells: BarCellGeometry[]
  side: Side
}

export type TeamworkBarLayout<TIcon extends string> = Record<TIcon, TeamworkIconBarGeometry>

const SCENE_WIDTH = 409
const SCENE_HEIGHT = 311

/** How long one mark takes to draw. */
const MARK_MS = 900
/** The pen's thickness, in the scene's units. */
const PEN_WIDTH = 3

/** A quick scribble over one space of a bar, sized to the space. */
function cellMark(key: string, cell: BarCellGeometry): string {
  const center = { x: cell.leftPx + cell.sizePx / 2, y: cell.topPx + cell.sizePx / 2 }
  return hatch(key, center, cell.sizePx * 0.72, cell.sizePx * 0.5, 4)
}

interface TeamworkBarsProps<TIcon extends string> {
  nightState: TeamworkNightState<TIcon>
  layout: TeamworkBarLayout<TIcon>
  /** The icon this round resolved to, during the pause after it -- see
   * TeamworkNightSheetScreen. The mark it made, always the newest of
   * whichever track it belongs to, is the one a hand draws. */
  justResolvedIcon: TIcon | null
  phaseStartedAt: number
  phaseDurationMs: number
  /** The same for a whole Night, so its marks hold still, and different
   * on the next one. */
  seed: string
}

export function TeamworkBars<TIcon extends string>({
  nightState,
  layout,
  justResolvedIcon,
  phaseStartedAt,
  phaseDurationMs,
  seed,
}: TeamworkBarsProps<TIcon>) {
  // Each of the 4 tracks renders independently -- a track's own marks
  // array index is what decides which cell a mark lands on, regardless
  // of which other tracks exist or how many marks they hold.
  const tracks: TeamworkNightState<TIcon>['humans']['action'][] = [
    nightState.humans.action,
    nightState.humans.defense,
    nightState.demons.action,
    nightState.demons.defense,
  ]

  let drawingKey: string | null = null
  const marks = tracks.flatMap((track, trackIndex) =>
    track.flatMap((icon, i): PenMark[] => {
      const geometry = layout[icon]
      const cell = geometry.cells[i]
      // A track can in principle out-run its own drawn cells (e.g. a
      // pushed-back target higher than the bar's own art anticipated)
      // -- draw nothing rather than crash.
      if (!cell) return []
      const key = `${trackIndex}:${i}`
      // An icon belongs to exactly one track per Sheet, so the newest
      // mark of the track ending in it is the one this round made.
      if (icon === justResolvedIcon && i === track.length - 1) drawingKey = key
      return [{ key, d: cellMark(`${seed}:teamwork:${key}`, cell), by: geometry.side, width: PEN_WIDTH, round: true }]
    }),
  )

  return (
    <PenMarks
      width={SCENE_WIDTH}
      height={SCENE_HEIGHT}
      marks={marks}
      drawingKey={drawingKey}
      phaseStartedAt={phaseStartedAt}
      phaseDurationMs={phaseDurationMs}
      drawMs={MARK_MS}
    />
  )
}
