import type { CoinFace } from './family';
import type { Side } from './scoring';

/** Zones each side fills to win a Night, on every Incantation Sheet. */
export const INCANTATION_ZONES = 6;

/** Pairs one side has to win to take an Incantation round: a best of three. */
export const INCANTATION_PAIRS_TO_WIN = 2;

/** An Incantation round, as far as its flips have got. */
export interface IncantationRound {
  /** Who won each finished pair, in order. A pair with one flip down is
   * not in here: either side can still win it. */
  pairs: Side[];
  /** The side with two pairs, or null while nobody has them. */
  winner: Side | null;
}

/**
 * Reads an Incantation round off its flips so far.
 *
 * Flips are taken two at a time. A pair that matches is balance, and the
 * humans'; a pair that differs is chaos, and the demons'. It makes no
 * difference which face comes up, so the first flip of a pair favours
 * nobody and the second always settles it.
 *
 * Shared because the engine and both renderers ask the same question: the
 * engine to score the round, a renderer to put an = or a not-equal sign
 * between two coins.
 */
export function resolveIncantationRound(faces: readonly CoinFace[]): IncantationRound {
  const pairs: Side[] = [];
  const wins = { humans: 0, demons: 0 };
  for (let i = 1; i < faces.length; i += 2) {
    const side: Side = faces[i] === faces[i - 1] ? 'humans' : 'demons';
    pairs.push(side);
    wins[side]++;
    if (wins[side] === INCANTATION_PAIRS_TO_WIN) return { pairs, winner: side };
  }
  return { pairs, winner: null };
}
