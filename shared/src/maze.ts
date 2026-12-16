import type { CoinFace } from './family';

/** Flips one side has to win to take a Maze round: a best of five. */
export const MAZE_FLIPS_TO_WIN = 3;

/** A Maze round that has been won, or is won and waiting on its bonus. */
export interface MazeRound {
  /** The face that took the round. */
  face: CoinFace;
  /** 1 for an ordinary win, 2 for one that ended three in a row, 3 when
   * the bonus flip that earns landed the same way again. */
  points: 1 | 2 | 3;
  /** False while the bonus flip is still to come. The round is won by
   * then and worth at least its 2; the bonus only settles the third. */
  closed: boolean;
}

/**
 * Reads a Maze round off its flips so far, or null while nobody has won it.
 *
 * Best of five. A win is worth 1 unless the winner's three came one
 * straight after another, wherever in the round that happened: H H H,
 * T H H H and T T H H H all count. That is worth 2 and earns one bonus
 * flip, which makes it 3 if it lands the same way and changes nothing if
 * it doesn't -- a bonus never costs the side that earned it.
 *
 * Shared because the engine and both renderers ask the same question: the
 * engine to score the round, a renderer to show that a bonus is coming.
 */
export function resolveMazeRound(faces: readonly CoinFace[]): MazeRound | null {
  const wins = { heads: 0, tails: 0 };
  for (let i = 0; i < faces.length; i++) {
    const face = faces[i];
    wins[face]++;
    if (wins[face] < MAZE_FLIPS_TO_WIN) continue;

    const straight = faces.slice(i + 1 - MAZE_FLIPS_TO_WIN, i + 1).every((f) => f === face);
    if (!straight) return { face, points: 1, closed: true };
    const bonus = faces[i + 1];
    if (bonus === undefined) return { face, points: 2, closed: false };
    return { face, points: bonus === face ? 3 : 2, closed: true };
  }
  return null;
}
