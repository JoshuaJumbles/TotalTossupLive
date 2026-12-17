import type { Side } from '@total-tossup-live/shared'
import { columnCounts, OVERLAP, STAGGER } from '../lib/unitLayout'
import { TeamArt } from './TeamArt'

interface UnitColumnsProps {
  side: Side
  total: number
  /** Computed by useUnitIconSize — shared between both sides so humans
   * and demons render at the exact same size, not two independently
   * rounded values. */
  size: number
}

/** N unit icons for one side, arranged in 1–3 columns (see columnCounts)
 * that grow toward the center and rise as they do — translating Josh's
 * Battle1-6 Sheet specs (offset, interlocking columns) into one
 * consistent, size-driven rule instead of 6 hand-placed layouts.
 * Crossed-off units are marked over the top, by BattleMarks. */
export function UnitColumns({ side, total, size }: UnitColumnsProps) {
  if (!size) return null

  const counts = columnCounts(total)
  // Column 0 is always the outer column (nearest the frame edge); demons
  // mirror the display order so "outer" reads as outer on both sides.
  const displayColumns = side === 'demons' ? [...counts.keys()].reverse() : [...counts.keys()]

  return (
    <div className="flex items-end">
      {displayColumns.map((logicalCol) => (
        <div
          key={logicalCol}
          className="flex flex-col items-center"
          style={{ width: size, marginBottom: logicalCol * STAGGER * size }}
        >
          {Array.from({ length: counts[logicalCol] }, (_, row) => (
            <div
              key={row}
              className="relative"
              style={{ width: size, height: size, marginTop: row === 0 ? 0 : -size * OVERLAP }}
            >
              <TeamArt side={side} className={side === 'demons' ? 'scale-x-[-1]' : ''} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
