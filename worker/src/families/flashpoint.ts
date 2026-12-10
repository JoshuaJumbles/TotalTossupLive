import type { CoinFace, FlashpointNightState, FlashpointSheetConfig, Side } from '@total-tossup-live/shared';
import { lockBoxIndexFor, resolveGridCell } from '@total-tossup-live/shared';
import type { FamilyEngine } from './types';

/** Four flips a round, for the reason every grid Family's are: the grid
 * needs exactly four bits to address one of its sixteen cells. */
const ROUND_SIZE = 4;

/**
 * How much longer the pause runs for each bar space after the first, as
 * a share of the base beat.
 *
 * Creation gives every zone a whole beat, which suits a round that fills
 * three at most. A Flashpoint round can mark seven, and Joshua's note on
 * the bar is that its marks are quick and ragged on purpose -- "any
 * individual bar mark has to move quickly so 7 marks can be scaled up to
 * and still look good". So one mark gets the base beat and each further
 * one adds a quarter: seven run two and a half beats, not seven.
 */
const EXTRA_BEAT_PER_MARK = 0.25;

function flipWinnerForFace(face: CoinFace): Side {
  // Not meaningful on its own here -- a single flip is one bit of the
  // cell's address. Same placeholder convention teamwork.ts uses.
  return face === 'heads' ? 'humans' : 'demons';
}

/**
 * The Flashpoint Family -- one engine for every Sheet where each side
 * races to fill a bar and the best cells start locked (see
 * shared/family.ts's FlashpointSheetConfig).
 *
 * Every round resolves one grid cell, which belongs to one side. If the
 * cell is in a lock box that hasn't been opened, the round opens the box
 * and that is all it does. Otherwise that side marks the cell's number
 * of spaces on its own bar. The first side to fill its bar wins; only
 * one side ever marks per round, so the two can't finish together, and a
 * number bigger than the spaces left just fills the bar.
 */
export const flashpointEngine: FamilyEngine<FlashpointNightState, FlashpointSheetConfig> = {
  initNight() {
    return {
      familyId: 'flashpoint',
      currentRound: { roundIndex: 0, flips: [] },
      marked: { humans: 0, demons: 0 },
      unlocked: [],
      lastRound: null,
    };
  },

  applyFlip(state, config, face) {
    const winner = flipWinnerForFace(face);
    const sequenceIndex = state.currentRound.flips.length;
    const flips = [...state.currentRound.flips, { sequenceIndex, face, winner }];

    if (flips.length < ROUND_SIZE) {
      return {
        state: { ...state, currentRound: { ...state.currentRound, flips } },
        flipWinner: winner,
        roundClosed: false,
        roundWinner: null,
        nightWinner: null,
      };
    }

    // All four faces are resolved by construction (a flip only reaches
    // here once its face is revealed), so this cast is safe.
    const faces = flips.map((f) => f.face) as [CoinFace, CoinFace, CoinFace, CoinFace];
    const { pairIndex, side: half } = resolveGridCell(faces);
    const cell = config.arrangement[pairIndex][half];
    const side = cell.side;
    // Kept, not reset, so the pause can show the round that just closed;
    // startNextRound() resets it, as in every other Family.
    const currentRound = { ...state.currentRound, flips };

    const box = lockBoxIndexFor(config.lockBoxes, pairIndex, half);
    if (box !== -1 && !state.unlocked.includes(box)) {
      return {
        state: {
          ...state,
          unlocked: [...state.unlocked, box],
          lastRound: { side, unlocked: box, spaces: [] },
          currentRound,
        },
        flipWinner: winner,
        roundClosed: true,
        // The round is still the box's side's: it landed on their cell
        // and left them better off, even though no bar moved.
        roundWinner: side,
        nightWinner: null,
      };
    }

    const from = state.marked[side];
    const count = Math.min(cell.value, config.barLength - from);
    const spaces = Array.from({ length: count }, (_, i) => from + i);
    const marked = { ...state.marked, [side]: from + count };

    return {
      state: { ...state, marked, lastRound: { side, unlocked: null, spaces }, currentRound },
      flipWinner: winner,
      roundClosed: true,
      roundWinner: side,
      nightWinner: marked[side] >= config.barLength ? side : null,
      pauseScale: 1 + Math.max(0, count - 1) * EXTRA_BEAT_PER_MARK,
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

/**
 * A Flashpoint Sheet's invariants, checked when presets.ts loads.
 *
 * These are the structural ones -- what the engine and the renderers
 * rely on. Every pair holds one cell for each side, so a round is never
 * decided before its last flip. A lock box is two different cells of the
 * same side, one directly above the other (the same half of two pairs
 * two apart: the grid's left column reads pairs 6, 4, 2, 0 downward and
 * its right 7, 5, 3, 1), because the box is drawn as one frame around
 * both. And no cell is in two boxes.
 *
 * Deliberately NOT checked: which numbers a side holds. Every Sheet in
 * the Family shares one distribution, but Joshua expects to rebalance it
 * (2026-12-10: the humans' 1/3/5/7 against the demons' 2/6 came out near
 * 48-52), so pinning today's numbers would only get in the way.
 */
export function assertFlashpointSheet(id: string, config: FlashpointSheetConfig): void {
  const fail = (problem: string): never => {
    throw new Error(`Flashpoint Sheet "${id}" ${problem}`);
  };

  if (!Number.isInteger(config.barLength) || config.barLength < 1) fail(`has a bar of ${config.barLength} spaces`);

  const pairs = Object.entries(config.arrangement);
  if (pairs.length !== 8) fail(`has ${pairs.length} grid pairs -- the grid always has 8`);
  for (const [index, pair] of pairs) {
    if (pair.o.side === pair.x.side) {
      fail(`gives both cells of pair ${index} to ${pair.o.side} -- every pair must hold one cell for each side, or the round is decided before its last flip`);
    }
    for (const cell of [pair.o, pair.x]) {
      if (!Number.isInteger(cell.value) || cell.value < 1) fail(`has a cell worth ${cell.value} in pair ${index}`);
    }
  }

  const boxed = new Set<string>();
  config.lockBoxes.forEach((box, index) => {
    const [a, b] = box.cells;
    for (const cell of box.cells) {
      if (!config.arrangement[cell.pairIndex]) fail(`has lock box ${index} on pair ${cell.pairIndex}, which is not in the grid`);
      const key = `${cell.pairIndex}${cell.half}`;
      if (boxed.has(key)) fail(`has cell ${key} in more than one lock box (or twice in one)`);
      boxed.add(key);
    }
    if (a.half !== b.half || Math.abs(a.pairIndex - b.pairIndex) !== 2) {
      fail(`has lock box ${index} on ${a.pairIndex}${a.half} and ${b.pairIndex}${b.half}, which are not one above the other`);
    }
    if (config.arrangement[a.pairIndex][a.half].side !== config.arrangement[b.pairIndex][b.half].side) {
      fail(`has lock box ${index} holding one cell of each side -- a box belongs to one side`);
    }
  });
}
