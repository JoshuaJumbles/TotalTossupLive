import type { CreationCell, CreationZone, Side } from '@total-tossup-live/shared';

const hands = (count: number): CreationCell => ({ side: 'humans', count });
const blood = (count: number): CreationCell => ({ side: 'demons', count });

/**
 * First Aid's grid: which cell sits on each of the 8 pairs' O side (left)
 * and X side (right), keyed by pair index (see shared/src/symbolGrid.ts's
 * resolveGridCell). Transcribed from Joshua's CreationFirstAidGrid export.
 *
 * Hands are the humans' symbol and drops of blood the demons'. As on
 * every Creation Sheet, each pair holds one cell for each side and each
 * side's eight cells are the Family's fixed spread: one triple, three
 * doubles, four singles.
 */
export const FIRSTAID_ARRANGEMENT: Record<number, { o: CreationCell; x: CreationCell }> = {
  0: { o: blood(2), x: hands(3) }, // OOO
  1: { o: blood(1), x: hands(1) }, // OOX
  2: { o: hands(1), x: blood(1) }, // OXO
  3: { o: hands(2), x: blood(2) }, // OXX
  4: { o: hands(1), x: blood(2) }, // XOO
  5: { o: hands(2), x: blood(1) }, // XOX
  6: { o: blood(1), x: hands(2) }, // XXO
  7: { o: blood(3), x: hands(1) }, // XXX
};

/**
 * Both sides' twelve zones, index-aligned with the fill art in
 * web/src/lib/firstaidFillPaths.ts.
 *
 * The humans' twelve are the bandages going on: six wraps around the
 * arm and six around the chest. The demons' twelve are the drops of
 * blood still flying.
 *
 * No tiers yet; see cageData.ts.
 */
const untiered = (): CreationZone[] => Array.from({ length: 12 }, () => ({}));

export const FIRSTAID_ZONES: Record<Side, CreationZone[]> = {
  humans: untiered(),
  demons: untiered(),
};
