import type { CoinFace, CreationCell, Side } from '@total-tossup-live/shared'
import { cellIsPossible } from '@total-tossup-live/shared'
import { maskStyle } from '../lib/maskStyle'
import { SYMBOL_PAIRS } from '../lib/symbolGrid'

interface CreationGridProps<TIcon extends string> {
  /** Which cell sits on each pair's O side (left) and X side (right),
   * keyed by pair index -- broadcast on ChannelSnapshot.sheetConfig (see
   * worker/src/families/cageData.ts). */
  arrangement: Record<number, { o: CreationCell; x: CreationCell }>
  /** Each side's one symbol. */
  icons: Record<Side, TIcon>
  /** Icon key -> mask source, alpha-only line art. */
  iconSrc: Record<TIcon, string>
  /** The current round's flips so far; drives the narrowing-focus dim. */
  revealedFaces?: readonly (CoinFace | null)[]
}

/**
 * The Creation Family's coin-result grid: the same 4x4 skeleton, pair
 * labels and narrowing-focus dim as the Teamwork and Trifecta grids, with
 * the one thing Creation asks of a cell -- one to three copies of a single
 * symbol, where the count is how many zones that side fills.
 *
 * The copies are drawn at one size whatever the count, as on Joshua's own
 * grid: a triple reads as three of the thing, not as one smaller thing.
 * Each cell keeps clear of the pair label on its inner edge so a triple
 * never runs underneath it.
 *
 * A third near-copy of this skeleton, knowingly. TrifectaGrid's own
 * comment records the agreement to generalize the grid once there were
 * more custom-cell Families to design against, and this is the next of
 * them rather than the pass itself.
 */
export function CreationGrid<TIcon extends string>({
  arrangement,
  icons,
  iconSrc,
  revealedFaces = [],
}: CreationGridProps<TIcon>) {
  const roundFullyResolved = revealedFaces.length >= 4

  return (
    <div className="relative grid h-full min-h-0 w-full grid-cols-4 grid-rows-4 border-2 border-fg bg-bg">
      {Array.from({ length: 4 }).flatMap((_, row) =>
        Array.from({ length: 4 }).map((_, col) => {
          const pairCol = Math.floor(col / 2)
          const half: 'o' | 'x' = col % 2 === 0 ? 'o' : 'x'
          const pair = SYMBOL_PAIRS[pairCol * 4 + row]
          const cell = arrangement[pair.index][half]
          const possible = cellIsPossible(pair.index, half, revealedFaces)
          const borderClass = `${col !== 3 ? 'border-r' : ''} ${row !== 3 ? 'border-b' : ''} border-fg`

          return (
            <div
              key={`${row}-${col}`}
              // The label sits on the line between a pair's two cells, so
              // the O cell gives up room on its right and the X on its left.
              className={`flex items-center justify-center gap-px ${half === 'o' ? 'pr-[20%]' : 'pl-[20%]'} ${borderClass}`}
            >
              {Array.from({ length: cell.count }, (_, i) => (
                <div
                  key={i}
                  // Same colour-shift dim the other grids use: "not in
                  // play" is a lighter ink, not a see-through element.
                  className={`h-[60%] shrink-0 transition-colors duration-300 ${possible ? 'bg-fg' : 'bg-fg/25'}`}
                  style={maskStyle(iconSrc[icons[cell.side]])}
                >
                  {/* Never seen: it gives the mask's box the symbol's own
                      proportions, so a square nail stands as tall as a
                      narrow spring instead of being shrunk into one
                      shared shape. */}
                  <img src={iconSrc[icons[cell.side]]} alt="" className="h-full w-auto opacity-0" />
                </div>
              ))}
            </div>
          )
        }),
      )}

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
              className="absolute -translate-x-1/2 -translate-y-1/2 bg-bg px-1 font-body text-xs uppercase tracking-widest"
              style={{ left: `${(pairCol * 2 + 1) * 25}%`, top: `${(pairRow + 0.5) * 25}%` }}
            >
              <span className={`transition-colors duration-300 ${labelActive ? 'text-fg' : 'text-fg/30'}`}>{pair.label}</span>
            </span>
          )
        })}
      </div>
    </div>
  )
}
