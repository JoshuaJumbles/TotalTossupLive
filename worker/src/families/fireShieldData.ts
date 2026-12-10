import type { CreationCell, CreationZone, Side } from '@total-tossup-live/shared';
import { zonesByPriority } from './creationZones';

const shields = (count: number): CreationCell => ({ side: 'humans', count });
const fires = (count: number): CreationCell => ({ side: 'demons', count });

/**
 * FireShield's grid: which cell sits on each of the 8 pairs' O side
 * (left) and X side (right), keyed by pair index (see
 * shared/src/symbolGrid.ts's resolveGridCell). Transcribed from Joshua's
 * CreationFireShieldGrid export.
 *
 * Shields are the humans' symbol and flames the demons'. As on every
 * Creation Sheet, each pair holds one cell for each side and each side's
 * eight cells are the Family's fixed spread: one triple, three doubles,
 * four singles.
 */
export const FIRESHIELD_ARRANGEMENT: Record<number, { o: CreationCell; x: CreationCell }> = {
  0: { o: shields(1), x: fires(2) }, // OOO
  1: { o: fires(1), x: shields(1) }, // OOX
  2: { o: shields(1), x: fires(1) }, // OXO
  3: { o: fires(1), x: shields(2) }, // OXX
  4: { o: shields(2), x: fires(2) }, // XOO
  5: { o: fires(2), x: shields(1) }, // XOX
  6: { o: fires(1), x: shields(3) }, // XXO
  7: { o: shields(2), x: fires(3) }, // XXX
};

/**
 * Both sides' twelve zones, index-aligned with the fill art in
 * web/src/lib/fireshieldFillPaths.ts.
 *
 * The humans' twelve are the panels of the shield arched over them. The
 * demons' twelve are the fire raining down on it: nine flames, three of
 * which burn around a smaller flame of their own -- and an outer flame
 * and the one inside it are two zones, since the line between them is
 * what separates them.
 *
 * Both sides are filled by Joshua's priority lists (see
 * creationZones.ts): the humans' in four stages and the demons' in two,
 * each stage in an order shuffled fresh every Night.
 */
export const FIRESHIELD_ZONES: Record<Side, CreationZone[]> = {
  humans: zonesByPriority([[8, 11, 9, 5, 2, 3], [10, 4], [12, 1], [7, 6]]),
  demons: zonesByPriority([[8, 7, 6, 3, 9, 11, 2, 5], [10, 12, 1, 4]]),
};
