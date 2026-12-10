import type { CreationCell, CreationZone, Side } from '@total-tossup-live/shared';
import { zonesByPriority } from './creationZones';

const wrenches = (count: number): CreationCell => ({ side: 'humans', count });
const tentacles = (count: number): CreationCell => ({ side: 'demons', count });

/**
 * Mech's grid: which cell sits on each of the 8 pairs' O side (left) and
 * X side (right), keyed by pair index (see shared/src/symbolGrid.ts's
 * resolveGridCell). Transcribed from Joshua's CreationMechGrid export.
 *
 * Wrenches are the humans' symbol and tentacles the demons'. As on every
 * Creation Sheet, each pair holds one cell for each side and each side's
 * eight cells are the Family's fixed spread: one triple, three doubles,
 * four singles.
 */
export const MECH_ARRANGEMENT: Record<number, { o: CreationCell; x: CreationCell }> = {
  0: { o: wrenches(2), x: tentacles(1) }, // OOO
  1: { o: wrenches(1), x: tentacles(1) }, // OOX
  2: { o: wrenches(3), x: tentacles(1) }, // OXO
  3: { o: wrenches(1), x: tentacles(2) }, // OXX
  4: { o: wrenches(2), x: tentacles(2) }, // XOO
  5: { o: wrenches(1), x: tentacles(3) }, // XOX
  6: { o: tentacles(2), x: wrenches(1) }, // XXO
  7: { o: tentacles(1), x: wrenches(2) }, // XXX
};

/**
 * Both sides' twelve zones, index-aligned with the fill art in
 * web/src/lib/mechFillPaths.ts.
 *
 * The humans' twelve are the machine they are building: three plates of
 * its head, its three legs, and the two halves of each of its three
 * feet. The demons' twelve are the three tentacles reaching out of the
 * portal, four segments each.
 *
 * Both sides are filled by Joshua's priority lists (see
 * creationZones.ts): the machine in five stages and the tentacles in
 * four, each stage in an order shuffled fresh every Night.
 */
export const MECH_ZONES: Record<Side, CreationZone[]> = {
  humans: zonesByPriority([[6, 4, 1], [8, 5, 2], [9, 7, 3], [10, 11], [12]]),
  demons: zonesByPriority([[4, 7, 8], [3, 6, 10], [1, 5, 9], [12, 2, 11]]),
};
