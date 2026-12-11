import type { FlashpointCell, FlashpointLockBox } from '@total-tossup-live/shared';

const gun = (value: number): FlashpointCell => ({ side: 'humans', value });
const demon = (value: number): FlashpointCell => ({ side: 'demons', value });

/**
 * Truck Gunner's grid: which cell sits on each of the 8 pairs' O side
 * (left) and X side (right), keyed by pair index (see
 * shared/src/symbolGrid.ts's resolveGridCell). Transcribed from Joshua's
 * TruckGunnerGrid export.
 *
 * Guns are the humans' symbol and demon heads the demons'. The numbers
 * are the Family's shared distribution, as on Arm Wrestle and Joust:
 * the humans hold 1, 1, 3, 3 in the open and 7, 5, 5, 7 behind locks;
 * the demons hold four 2s in the open and four 6s behind locks.
 */
export const TRUCKGUNNER_ARRANGEMENT: Record<number, { o: FlashpointCell; x: FlashpointCell }> = {
  0: { o: gun(5), x: demon(2) }, // OOO
  1: { o: demon(2), x: gun(7) }, // OOX
  2: { o: gun(7), x: demon(2) }, // OXO
  3: { o: demon(2), x: gun(5) }, // OXX
  4: { o: gun(3), x: demon(6) }, // XOO
  5: { o: demon(6), x: gun(1) }, // XOX
  6: { o: gun(1), x: demon(6) }, // XXO
  7: { o: demon(6), x: gun(3) }, // XXX
};

/**
 * Truck Gunner's four lock boxes, two a side. On the page the two demon
 * boxes sit back to back in the middle of the top rows -- 6 and 6 on the
 * right of the left half (XXO, XOO), 6 and 6 on the left of the right
 * half (XXX, XOX) -- and the two human boxes sit at the outer edges of
 * the bottom rows: 7 and 5 on the far left (OXO, OOO), 5 and 7 on the
 * far right (OXX, OOX).
 */
export const TRUCKGUNNER_LOCK_BOXES: FlashpointLockBox[] = [
  { cells: [{ pairIndex: 6, half: 'x' }, { pairIndex: 4, half: 'x' }] },
  { cells: [{ pairIndex: 7, half: 'o' }, { pairIndex: 5, half: 'o' }] },
  { cells: [{ pairIndex: 2, half: 'o' }, { pairIndex: 0, half: 'o' }] },
  { cells: [{ pairIndex: 3, half: 'x' }, { pairIndex: 1, half: 'x' }] },
];

/** Twelve spaces a bar, as on the Family's other Sheets. */
export const TRUCKGUNNER_BAR_LENGTH = 12;
