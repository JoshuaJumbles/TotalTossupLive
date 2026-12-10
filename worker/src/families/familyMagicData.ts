import type { CreationCell, CreationZone, Side } from '@total-tossup-live/shared';
import { zonesByPriority } from './creationZones';

const hearts = (count: number): CreationCell => ({ side: 'humans', count });
const teeth = (count: number): CreationCell => ({ side: 'demons', count });

/**
 * Family Magic's grid: which cell sits on each of the 8 pairs' O side
 * (left) and X side (right), keyed by pair index (see
 * shared/src/symbolGrid.ts's resolveGridCell). Transcribed from Joshua's
 * CreationFamilyMagicGrid export.
 *
 * Hearts are the humans' symbol and teeth the demons'. As on every
 * Creation Sheet, each pair holds one cell for each side and each side's
 * eight cells are the Family's fixed spread: one triple, three doubles,
 * four singles.
 */
export const FAMILYMAGIC_ARRANGEMENT: Record<number, { o: CreationCell; x: CreationCell }> = {
  0: { o: hearts(1), x: teeth(2) }, // OOO
  1: { o: teeth(1), x: hearts(1) }, // OOX
  2: { o: teeth(1), x: hearts(3) }, // OXO
  3: { o: teeth(2), x: hearts(2) }, // OXX
  4: { o: teeth(2), x: hearts(2) }, // XOO
  5: { o: teeth(3), x: hearts(1) }, // XOX
  6: { o: hearts(1), x: teeth(1) }, // XXO
  7: { o: teeth(1), x: hearts(2) }, // XXX
};

/**
 * Both sides' twelve zones, index-aligned with the fill art in
 * web/src/lib/familymagicFillPaths.ts.
 *
 * The humans' twelve are the spell a family of three is casting: seven
 * in their three orbs (a ring and a heart in the outer two, a ring and
 * two nested hearts in the middle one), the three bolts running from the
 * orbs, the burst where the bolts meet, and the beam that leaves it. The
 * demons' twelve are the six teeth of the mouth the beam is fired into,
 * an outer and an inner part of each.
 *
 * Both sides are filled by Joshua's priority lists (see
 * creationZones.ts). The spell runs the way it is cast: the innermost
 * heart, the other hearts, the orbs' rings, the bolts, the burst, the
 * beam. The teeth close a pair at a time, top and bottom together: the
 * three inner parts from the back of the mouth forward, then the three
 * outer parts the same way.
 */
export const FAMILYMAGIC_ZONES: Record<Side, CreationZone[]> = {
  humans: zonesByPriority([[7], [12, 4, 9], [11, 3, 8], [10, 5, 2], [6], [1]]),
  demons: zonesByPriority([[3, 6], [1, 8], [12, 9], [4, 5], [2, 7], [11, 10]]),
};
