import type { CoinFace } from './family';
import { cellIsPossible, resolveGridCell } from './symbolGrid';

/** A Moshpit Sheet is a square grid this many cells a side. */
export const MOSHPIT_GRID_SIZE = 4;

/** Cells on a Moshpit Sheet: one for every way four flips can land. */
export const MOSHPIT_CELLS = MOSHPIT_GRID_SIZE * MOSHPIT_GRID_SIZE;

/** Wounds a cell can take and stay standing. */
export const MOSHPIT_WOUNDS = 2;

/** The mark that knocks a cell out: one more than it can stand. */
export const MOSHPIT_KNOCKOUT = MOSHPIT_WOUNDS + 1;

/**
 * The cell four flips land on, 0 to 15.
 *
 * The first two flips pick the row, counting up from the bottom, and the
 * last two the column, counting from the left; heads is the 1 of each.
 * So a cell's number is its row times four plus its column, and written
 * in binary it is the four flips in order: T T T T is 0, the bottom left,
 * and H H T T is 12, the top left.
 *
 * The same walk the other grid Families take (see symbolGrid.ts), read as
 * one cell rather than as a pair and a half.
 */
export function moshpitCell(faces: readonly [CoinFace, CoinFace, CoinFace, CoinFace]): number {
  const { pairIndex, side } = resolveGridCell(faces);
  return pairIndex * 2 + (side === 'x' ? 1 : 0);
}

/** A cell's row, 0 at the bottom. */
export function moshpitRow(cell: number): number {
  return Math.floor(cell / MOSHPIT_GRID_SIZE);
}

/** A cell's column, 0 at the left. */
export function moshpitColumn(cell: number): number {
  return cell % MOSHPIT_GRID_SIZE;
}

/** Whether the round can still land on a cell, given the flips shown so
 * far: a renderer dims the cells this rules out. */
export function moshpitCellIsPossible(cell: number, revealedFaces: readonly (CoinFace | null)[]): boolean {
  return cellIsPossible(cell >> 1, cell & 1 ? 'x' : 'o', revealedFaces);
}
