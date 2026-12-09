import type { CreationCell, CreationZone, Side } from '@total-tossup-live/shared';

const nails = (count: number): CreationCell => ({ side: 'humans', count });
const springs = (count: number): CreationCell => ({ side: 'demons', count });

/**
 * House's grid: which cell sits on each of the 8 pairs' O side (left)
 * and X side (right), keyed by pair index (see shared/src/symbolGrid.ts's
 * resolveGridCell). Transcribed from Joshua's CreationHouseGrid export.
 *
 * Nails are the humans' symbol and springs the demons'. As on every
 * Creation Sheet, each pair holds one cell for each side and each side's
 * eight cells are the Family's fixed spread: one triple, three doubles,
 * four singles.
 */
export const HOUSE_ARRANGEMENT: Record<number, { o: CreationCell; x: CreationCell }> = {
  0: { o: springs(2), x: nails(2) }, // OOO
  1: { o: nails(1), x: springs(2) }, // OOX
  2: { o: nails(1), x: springs(1) }, // OXO
  3: { o: springs(1), x: nails(2) }, // OXX
  4: { o: nails(2), x: springs(1) }, // XOO
  5: { o: springs(1), x: nails(1) }, // XOX
  6: { o: springs(2), x: nails(1) }, // XXO
  7: { o: nails(3), x: springs(3) }, // XXX
};

/**
 * Both sides' twelve zones, index-aligned with the fill art in
 * web/src/lib/houseFillPaths.ts.
 *
 * The humans' twelve are the beams of the house they are nailing
 * together. The demons' twelve are the segments of the creature winding
 * through its rooms, head to tail.
 *
 * No tiers yet; see cageData.ts.
 */
const untiered = (): CreationZone[] => Array.from({ length: 12 }, () => ({}));

export const HOUSE_ZONES: Record<Side, CreationZone[]> = {
  humans: untiered(),
  demons: untiered(),
};
