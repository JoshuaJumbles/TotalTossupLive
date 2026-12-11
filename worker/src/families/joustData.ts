import type { FlashpointCell, FlashpointLockBox } from '@total-tossup-live/shared';

const lance = (value: number): FlashpointCell => ({ side: 'humans', value });
const mace = (value: number): FlashpointCell => ({ side: 'demons', value });

/**
 * Joust's grid: which cell sits on each of the 8 pairs' O side (left)
 * and X side (right), keyed by pair index (see
 * shared/src/symbolGrid.ts's resolveGridCell). Transcribed from Joshua's
 * JoustGrid export.
 *
 * Lances are the humans' symbol (the knight) and maces the demons'. The
 * numbers are the Family's shared distribution, the same as Arm
 * Wrestle's, laid out differently: the humans hold 1, 1, 3, 3 in the
 * open and 7, 5, 5, 7 behind locks; the demons hold four 2s in the open
 * and four 6s behind locks.
 */
export const JOUST_ARRANGEMENT: Record<number, { o: FlashpointCell; x: FlashpointCell }> = {
  0: { o: lance(7), x: mace(2) }, // OOO
  1: { o: mace(6), x: lance(1) }, // OOX
  2: { o: lance(5), x: mace(2) }, // OXO
  3: { o: mace(6), x: lance(3) }, // OXX
  4: { o: mace(2), x: lance(5) }, // XOO
  5: { o: lance(3), x: mace(6) }, // XOX
  6: { o: mace(2), x: lance(7) }, // XXO
  7: { o: lance(1), x: mace(6) }, // XXX
};

/**
 * Joust's four lock boxes, two a side. On the page: the humans' 7 and 5
 * at the top of the left half (XXO, XOO); the demons' 6 and 6 at the top
 * right (XXX, XOX); the humans' 5 and 7 at the bottom left (OXO, OOO);
 * and the demons' 6 and 6 at the bottom of the right half (OXX, OOX).
 */
export const JOUST_LOCK_BOXES: FlashpointLockBox[] = [
  { cells: [{ pairIndex: 6, half: 'x' }, { pairIndex: 4, half: 'x' }] },
  { cells: [{ pairIndex: 7, half: 'x' }, { pairIndex: 5, half: 'x' }] },
  { cells: [{ pairIndex: 2, half: 'o' }, { pairIndex: 0, half: 'o' }] },
  { cells: [{ pairIndex: 3, half: 'o' }, { pairIndex: 1, half: 'o' }] },
];

/** Twelve spaces a bar, as on Arm Wrestle. */
export const JOUST_BAR_LENGTH = 12;
