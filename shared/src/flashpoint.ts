import type { FlashpointLockBox } from './family';

/**
 * Which lock box a grid cell sits in, as an index into the Sheet's
 * `lockBoxes`, or -1 for an open cell.
 *
 * Shared because the engine and both renderers ask the same question:
 * the engine to decide whether a round opens a box or marks the bar, a
 * renderer to decide whether a cell is drawn locked (its box's index is
 * not yet in the Night's `unlocked`).
 */
export function lockBoxIndexFor(lockBoxes: readonly FlashpointLockBox[], pairIndex: number, half: 'o' | 'x'): number {
  return lockBoxes.findIndex((box) => box.cells.some((cell) => cell.pairIndex === pairIndex && cell.half === half));
}
