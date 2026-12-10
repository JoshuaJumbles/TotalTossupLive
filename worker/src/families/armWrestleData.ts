import type { FlashpointCell, FlashpointLockBox } from '@total-tossup-live/shared';

const hand = (value: number): FlashpointCell => ({ side: 'humans', value });
const flame = (value: number): FlashpointCell => ({ side: 'demons', value });

/**
 * Arm Wrestle's grid: which cell sits on each of the 8 pairs' O side
 * (left) and X side (right), keyed by pair index (see
 * shared/src/symbolGrid.ts's resolveGridCell). Transcribed from the grid
 * on Joshua's WrestleNBandNewBar page.
 *
 * Hands are the humans' symbol and flames the demons'. This is the
 * distribution every Flashpoint Sheet currently shares: the humans hold
 * 1, 1, 3, 3 in the open and 7, 5, 7, 5 behind locks; the demons hold
 * four 2s in the open and four 6s behind locks. Either way that is 8 in
 * the open and 12 in each box.
 */
export const ARMWRESTLE_ARRANGEMENT: Record<number, { o: FlashpointCell; x: FlashpointCell }> = {
  0: { o: hand(3), x: flame(2) }, // OOO
  1: { o: hand(1), x: flame(2) }, // OOX
  2: { o: flame(2), x: hand(5) }, // OXO
  3: { o: flame(6), x: hand(3) }, // OXX
  4: { o: flame(6), x: hand(7) }, // XOO
  5: { o: flame(6), x: hand(5) }, // XOX
  6: { o: flame(6), x: hand(1) }, // XXO
  7: { o: flame(2), x: hand(7) }, // XXX
};

/**
 * Arm Wrestle's four lock boxes, two a side, each around two cells one
 * above the other. Top to bottom on the page: the demons' 6 and 6 down
 * the far left (XXO, XOO); the humans' 7 and 5 right of that (XOO, OXO);
 * the demons' 6 and 6 left of centre-right (XOX, OXX); and the humans' 7
 * and 5 down the far right (XXX, XOX).
 */
export const ARMWRESTLE_LOCK_BOXES: FlashpointLockBox[] = [
  { cells: [{ pairIndex: 6, half: 'o' }, { pairIndex: 4, half: 'o' }] },
  { cells: [{ pairIndex: 4, half: 'x' }, { pairIndex: 2, half: 'x' }] },
  { cells: [{ pairIndex: 5, half: 'o' }, { pairIndex: 3, half: 'o' }] },
  { cells: [{ pairIndex: 7, half: 'x' }, { pairIndex: 5, half: 'x' }] },
];

/** Twelve spaces a bar, as drawn. Joshua may lengthen it to bring a
 * Night nearer Creation's length (2026-12-10: 12 spaces averaged 8.6
 * rounds on this grid against Creation's 12.0; 18 came to 11.7). */
export const ARMWRESTLE_BAR_LENGTH = 12;
