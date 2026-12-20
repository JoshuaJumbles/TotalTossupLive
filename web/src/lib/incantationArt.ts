import type { Side } from '@total-tossup-live/shared'
import type { DrawnStroke } from '../components/TrifectaMarks'

/** Generated per Sheet by web/scripts/prep-incantation-assets.mjs. */
export interface IncantationArt {
  viewBox: { minX: number; minY: number; width: number; height: number }
  strokeWidth: number
  /** What fills each of a side's six zones, in the order they fill. */
  zones: Record<Side, DrawnStroke[][]>
  /** What a side draws after its sixth zone, having won. Can be empty. */
  finish: Record<Side, DrawnStroke[]>
}
