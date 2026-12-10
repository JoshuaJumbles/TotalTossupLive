import type { CreationCell, CreationZone, Side } from '@total-tossup-live/shared';
import { zonesByPriority } from './creationZones';

const locks = (count: number): CreationCell => ({ side: 'humans', count });
const bolts = (count: number): CreationCell => ({ side: 'demons', count });

/**
 * Cage's grid: which cell sits on each of the 8 pairs' O side (left) and
 * X side (right), keyed by pair index (see shared/src/symbolGrid.ts's
 * resolveGridCell). Transcribed from Joshua's CreationCageGrid export and
 * confirmed by him row by row.
 *
 * Locks are the humans' symbol and lightning the demons'. Every pair
 * holds one cell for each side, so the round stays undecided until its
 * last flip, and each side's eight cells are the Family's fixed spread:
 * one triple, three doubles, four singles.
 */
export const CAGE_ARRANGEMENT: Record<number, { o: CreationCell; x: CreationCell }> = {
  0: { o: locks(1), x: bolts(1) }, // OOO
  1: { o: bolts(3), x: locks(2) }, // OOX
  2: { o: locks(1), x: bolts(2) }, // OXO
  3: { o: bolts(1), x: locks(2) }, // OXX
  4: { o: locks(1), x: bolts(1) }, // XOO
  5: { o: bolts(2), x: locks(2) }, // XOX
  6: { o: locks(3), x: bolts(2) }, // XXO
  7: { o: bolts(1), x: locks(1) }, // XXX
};

/**
 * Both sides' twelve zones, index-aligned with the fill art in
 * web/src/lib/cageFillPaths.ts -- which numbers them clockwise from
 * twelve o'clock around the middle of the page, per side.
 *
 * The humans' twelve are the cage: eight sections of the ring and the two
 * halves of each of its two locks. The demons' twelve are the creature:
 * its four tentacles and the eight shards of its body.
 *
 * Both sides are filled by Joshua's priority lists (see
 * creationZones.ts): the cage in four stages and the creature in three,
 * each stage in an order shuffled fresh every Night.
 */
export const CAGE_ZONES: Record<Side, CreationZone[]> = {
  humans: zonesByPriority([[4, 1, 12, 9], [8, 5], [6, 7], [10, 11, 3, 2]]),
  demons: zonesByPriority([[11, 12, 3, 5, 8, 7, 10], [4, 6, 9, 2], [1]]),
};
