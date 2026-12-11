import type { FlashpointCell, FlashpointLockBox } from '@total-tossup-live/shared';

const crown = (value: number): FlashpointCell => ({ side: 'humans', value });
const knife = (value: number): FlashpointCell => ({ side: 'demons', value });

/**
 * Flood's grid: which cell sits on each of the 8 pairs' O side (left)
 * and X side (right), keyed by pair index (see
 * shared/src/symbolGrid.ts's resolveGridCell). Transcribed from Joshua's
 * FloodGrid export.
 *
 * Crowns are the humans' symbol (the crowned giant holding the flood
 * back) and knives the demons'. The numbers are the Family's shared
 * distribution: the humans hold 1, 1, 3, 3 in the open and 7, 5, 5, 7
 * behind locks; the demons hold four 2s in the open and four 6s behind
 * locks.
 */
export const FLOOD_ARRANGEMENT: Record<number, { o: FlashpointCell; x: FlashpointCell }> = {
  0: { o: knife(2), x: crown(1) }, // OOO
  1: { o: crown(3), x: knife(6) }, // OOX
  2: { o: crown(3), x: knife(6) }, // OXO
  3: { o: crown(7), x: knife(6) }, // OXX
  4: { o: crown(5), x: knife(6) }, // XOO
  5: { o: crown(5), x: knife(2) }, // XOX
  6: { o: crown(7), x: knife(2) }, // XXO
  7: { o: knife(2), x: crown(1) }, // XXX
};

/**
 * Flood's four lock boxes, two a side, stepping down the page like Arm
 * Wrestle's: the humans' 7 and 5 at the top left (XXO, XOO); the demons'
 * 6 and 6 a row lower beside them (XOO, OXO); the humans' 5 and 7 across
 * the middle of the right half (XOX, OXX); and the demons' 6 and 6 at
 * the bottom right (OXX, OOX).
 */
export const FLOOD_LOCK_BOXES: FlashpointLockBox[] = [
  { cells: [{ pairIndex: 6, half: 'o' }, { pairIndex: 4, half: 'o' }] },
  { cells: [{ pairIndex: 4, half: 'x' }, { pairIndex: 2, half: 'x' }] },
  { cells: [{ pairIndex: 5, half: 'o' }, { pairIndex: 3, half: 'o' }] },
  { cells: [{ pairIndex: 3, half: 'x' }, { pairIndex: 1, half: 'x' }] },
];

/** Twelve spaces a bar, as on the Family's other Sheets. */
export const FLOOD_BAR_LENGTH = 12;
