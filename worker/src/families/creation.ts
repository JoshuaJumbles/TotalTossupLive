import type {
  CoinFace,
  CreationNightState,
  CreationSheetConfig,
  CreationZone,
  Side,
} from '@total-tossup-live/shared';
import { resolveGridCell } from '@total-tossup-live/shared';
import type { FamilyEngine, Shuffle } from './types';

/** Four flips a round, for the reason Teamwork's and Trifecta's are: the
 * grid needs exactly four bits to address one of its sixteen cells. */
const ROUND_SIZE = 4;

/** Every Creation Sheet gives both sides exactly twelve zones -- Joshua's
 * rule for the whole Family, whose variety is in the shapes rather than
 * the numbers. Asserted at config load in presets.ts rather than trusted. */
export const ZONES_PER_SIDE = 12;

/** The cells each side holds on every Sheet, as sorted counts: four
 * singles, three doubles and a triple, thirteen symbols over eight cells.
 * Also asserted at config load -- it's what makes a transcribed grid
 * checkable, the same way Trifecta's thirteen-symbol skeleton is. */
export const CELL_COUNTS_PER_SIDE = [1, 1, 1, 1, 2, 2, 2, 3];

function flipWinnerForFace(face: CoinFace): Side {
  // Not meaningful on its own here -- a single flip is one bit of the
  // cell's address. Same placeholder convention teamwork.ts uses.
  return face === 'heads' ? 'humans' : 'demons';
}

/** The order a side's twelve zones get filled in over a Night: grouped by
 * tier, lowest first, shuffled within each tier. With no tiers at all the
 * whole shape is one group and the order is simply shuffled; with them, a
 * Sheet can grow its creature outward from the core while still not
 * growing it the same way twice. Maze's character marks use it too. */
export function fillOrderFor(zones: CreationZone[], shuffle: Shuffle): number[] {
  const byTier = new Map<number, number[]>();
  zones.forEach((zone, index) => {
    const tier = zone.tier ?? 0;
    if (!byTier.has(tier)) byTier.set(tier, []);
    byTier.get(tier)!.push(index);
  });

  return [...byTier.keys()]
    .sort((a, b) => a - b)
    .flatMap((tier) => {
      const group = byTier.get(tier)!;
      return shuffle(group.length).map((position) => group[position]);
    });
}

/**
 * The Creation Family -- one engine for every Sheet where each side fills
 * in a shape of its own (see shared/family.ts's CreationSheetConfig).
 *
 * Every round resolves one grid cell, which belongs to one side and holds
 * one to three copies of its symbol; that side fills that many of its own
 * zones, next in its Night's fill order. The first side with all twelve
 * filled wins. Only one side ever fills per round, so the two can't
 * finish together, and a cell worth more than the side has left just
 * completes the shape -- the surplus is dropped rather than carried.
 */
export const creationEngine: FamilyEngine<CreationNightState, CreationSheetConfig> = {
  initNight(config, shuffle) {
    return {
      familyId: 'creation',
      currentRound: { roundIndex: 0, flips: [] },
      filled: { humans: [], demons: [] },
      fillOrder: {
        humans: fillOrderFor(config.zones.humans, shuffle),
        demons: fillOrderFor(config.zones.demons, shuffle),
      },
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

    const already = new Set(state.filled[side]);
    const zones = state.fillOrder[side].filter((index) => !already.has(index)).slice(0, cell.count);
    const filled = { ...state.filled, [side]: [...state.filled[side], ...zones] };
    const nightWinner = filled[side].length >= ZONES_PER_SIDE ? side : null;

    return {
      state: {
        ...state,
        filled,
        lastRound: { side, zones },
        // Kept, not reset, so the pause can show the round that just
        // closed; startNextRound() resets it, as in every other Family.
        currentRound: { ...state.currentRound, flips },
      },
      flipWinner: winner,
      roundClosed: true,
      roundWinner: side,
      nightWinner,
      // One full beat per zone filled, the same deal Trifecta makes for
      // its marks: each zone is drawn in at the pen's own speed, one
      // after another, so three zones want three windows.
      pauseScale: Math.max(1, zones.length),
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
