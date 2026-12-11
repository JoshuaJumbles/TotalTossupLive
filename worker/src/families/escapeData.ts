import type { FlashpointCell, FlashpointLockBox } from '@total-tossup-live/shared';

const claw = (value: number): FlashpointCell => ({ side: 'humans', value });
const tooth = (value: number): FlashpointCell => ({ side: 'demons', value });

/**
 * Escape's grid: which cell sits on each of the 8 pairs' O side (left)
 * and X side (right), keyed by pair index (see
 * shared/src/symbolGrid.ts's resolveGridCell). Transcribed from Joshua's
 * EscapeGrid export.
 *
 * Claws are the humans' symbol (the pod's grabbing arm) and teeth the
 * demons'. The numbers are the Family's shared distribution: the humans
 * hold 1, 1, 3, 3 in the open and 5, 7, 7, 5 behind locks; the demons
 * hold four 2s in the open and four 6s behind locks.
 *
 * Unlike the other Sheets, each half of the page belongs to one side's
 * locks: every O cell of the left half is a locked demon 6, and every X
 * cell of the right half a locked human 5 or 7.
 */
export const ESCAPE_ARRANGEMENT: Record<number, { o: FlashpointCell; x: FlashpointCell }> = {
  0: { o: tooth(6), x: claw(1) }, // OOO
  1: { o: tooth(2), x: claw(5) }, // OOX
  2: { o: tooth(6), x: claw(3) }, // OXO
  3: { o: tooth(2), x: claw(7) }, // OXX
  4: { o: tooth(6), x: claw(1) }, // XOO
  5: { o: tooth(2), x: claw(7) }, // XOX
  6: { o: tooth(6), x: claw(3) }, // XXO
  7: { o: tooth(2), x: claw(5) }, // XXX
};

/**
 * Escape's four lock boxes, two a side, all on the page's outer edges:
 * the demons' 6 and 6 twice down the far left (XXO, XOO, then OXO, OOO),
 * and the humans' 5 and 7, then 7 and 5, down the far right (XXX, XOX,
 * then OXX, OOX).
 */
export const ESCAPE_LOCK_BOXES: FlashpointLockBox[] = [
  { cells: [{ pairIndex: 6, half: 'o' }, { pairIndex: 4, half: 'o' }] },
  { cells: [{ pairIndex: 7, half: 'x' }, { pairIndex: 5, half: 'x' }] },
  { cells: [{ pairIndex: 2, half: 'o' }, { pairIndex: 0, half: 'o' }] },
  { cells: [{ pairIndex: 3, half: 'x' }, { pairIndex: 1, half: 'x' }] },
];

/** Twelve spaces a bar, as on the Family's other Sheets. */
export const ESCAPE_BAR_LENGTH = 12;
