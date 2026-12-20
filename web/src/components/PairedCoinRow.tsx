import type { Flip, Side } from '@total-tossup-live/shared'
import { CoinIdle, CoinResult, CoinFlipHand } from './CoinDisplay'

interface PairedCoinRowProps {
  /** How many pairs the round can run to. */
  pairs: number
  /** currentRound.flips — already-revealed, filled in left to right. */
  flips: Flip[]
  /** Who took each finished pair, in order. */
  winners: Side[]
  /** The round is over, so any pair it never reached is not coming. */
  isRoundOver: boolean
  isFlipping: boolean
  phaseDurationMs: number
  /** pendingFlip's sequenceIndex — restarts the flip sequence each flip. */
  flipKey: number
}

const SIDE_COLOR: Record<Side, string> = {
  humans: 'var(--color-humans)',
  demons: 'var(--color-demons)',
}

/** Where a settled coin's middle sits in its column: CoinResult's top plus
 * half its height, from CoinDisplay. */
const SIGN_TOP_PCT = 53.8

/**
 * CoinRow for a round that is read two flips at a time: the Incantation
 * Family's. The coins stand in pairs, and once both of a pair are down
 * the sign between them says how it came out -- equal, the humans', or
 * not equal, the demons' -- in that side's colour.
 */
export function PairedCoinRow({ pairs, flips, winners, isRoundOver, isFlipping, phaseDurationMs, flipKey }: PairedCoinRowProps) {
  return (
    <div className="flex h-full w-full gap-4 px-2">
      {Array.from({ length: pairs }, (_, pair) => {
        const winner = winners[pair]
        return (
          <div
            key={pair}
            className="relative flex h-full flex-1 transition-opacity duration-300"
            style={{ opacity: isRoundOver && !winner ? 0.25 : 1 }}
          >
            {[pair * 2, pair * 2 + 1].map((i) => {
              const flip = flips[i]
              const isPending = i === flips.length && isFlipping
              return (
                <div key={i} className="relative h-full flex-1">
                  {flip ? (
                    <CoinResult face={flip.face!} />
                  ) : isPending ? (
                    <CoinFlipHand key={flipKey} phaseDurationMs={phaseDurationMs} />
                  ) : (
                    <CoinIdle />
                  )}
                </div>
              )
            })}
            {winner && (
              <svg
                viewBox="0 0 24 24"
                className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2"
                style={{ left: '50%', top: `${SIGN_TOP_PCT}%`, color: SIDE_COLOR[winner] }}
                role="img"
                aria-label={winner === 'humans' ? 'equal' : 'not equal'}
              >
                <g stroke="currentColor" strokeWidth={3.5} strokeLinecap="round">
                  <line x1={4} y1={8.5} x2={20} y2={8.5} />
                  <line x1={4} y1={15.5} x2={20} y2={15.5} />
                  {winner === 'demons' && <line x1={16} y1={2.5} x2={8} y2={21.5} />}
                </g>
              </svg>
            )}
          </div>
        )
      })}
    </div>
  )
}
