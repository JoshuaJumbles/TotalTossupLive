import type { CoinFace, MazeNightState, MazeProgress, MazeSheetConfig, Side } from '@total-tossup-live/shared';
import { resolveMazeRound } from '@total-tossup-live/shared';
import { fillOrderFor } from './creation';
import type { FamilyEngine, Shuffle } from './types';

/** How much longer the pause gets for each point after the first. */
const EXTRA_PAUSE_PER_POINT = 0.5;

function sideForFace(face: CoinFace): Side {
  return face === 'heads' ? 'humans' : 'demons';
}

function markOrderFor(progress: MazeProgress, shuffle: Shuffle): number[] {
  return progress.kind === 'marks' ? fillOrderFor(progress.zones, shuffle) : [];
}

/**
 * The Maze Family -- one engine for every Sheet where points carry a side
 * along a maze, or cross its opponent's characters off (see
 * shared/family.ts's MazeSheetConfig).
 *
 * Every round is a best of five worth one to three points, and the first
 * side to the Sheet's target wins. Heads is always a human flip and tails
 * a demon one, and both sides need the same points, so every Sheet is
 * exactly even whichever way it is drawn. Points past the target are
 * dropped.
 */
export const mazeEngine: FamilyEngine<MazeNightState, MazeSheetConfig> = {
  initNight(config, shuffle) {
    return {
      familyId: 'maze',
      currentRound: { roundIndex: 0, flips: [] },
      points: { humans: 0, demons: 0 },
      markOrder: {
        humans: markOrderFor(config.progress.humans, shuffle),
        demons: markOrderFor(config.progress.demons, shuffle),
      },
      lastRound: null,
    };
  },

  applyFlip(state, config, face) {
    const flipWinner = sideForFace(face);
    const sequenceIndex = state.currentRound.flips.length;
    const flips = [...state.currentRound.flips, { sequenceIndex, face, winner: flipWinner }];
    const currentRound = { ...state.currentRound, flips };

    const round = resolveMazeRound(flips.map((flip) => flip.face as CoinFace));
    if (!round?.closed) {
      return {
        state: { ...state, currentRound },
        flipWinner,
        roundClosed: false,
        roundWinner: null,
        nightWinner: null,
      };
    }

    // Not flipWinner: a bonus flip that lands the other way still closes
    // a round its earner has already won.
    const side = sideForFace(round.face);
    const from = state.points[side];
    const gained = Math.min(round.points, config.target - from);
    const points = { ...state.points, [side]: from + gained };

    return {
      state: { ...state, currentRound, points, lastRound: { side, from, gained } },
      flipWinner,
      roundClosed: true,
      roundWinner: side,
      nightWinner: points[side] >= config.target ? side : null,
      // A point is four steps of maze or one mark, drawn one after
      // another, so the pause grows with them -- by half a pause each,
      // because a long run through the maze should feel fast.
      pauseScale: 1 + (gained - 1) * EXTRA_PAUSE_PER_POINT,
    };
  },

  startNextRound(state) {
    return {
      ...state,
      lastRound: null,
      currentRound: { roundIndex: state.currentRound.roundIndex + 1, flips: [] },
    };
  },
};

/** Throws if a Maze Sheet can't be played or drawn as described. Meant
 * for config load, so a mistyped Sheet fails at boot rather than mid-Night. */
export function assertMazeSheet(id: string, config: MazeSheetConfig): void {
  const fail = (problem: string): never => {
    throw new Error(`Maze Sheet "${id}" ${problem}`);
  };
  if (!Number.isInteger(config.target) || config.target < 1) fail(`has a target of ${config.target} points`);

  const sides = [config.progress.humans, config.progress.demons];
  if (!sides.some((progress) => progress.kind === 'maze')) fail('has nobody in the maze');
  for (const progress of sides) {
    if (progress.kind === 'marks' && progress.zones.length !== config.target) {
      fail(`has ${progress.zones.length} marks for ${config.target} points -- it needs one each`);
    }
  }
}
