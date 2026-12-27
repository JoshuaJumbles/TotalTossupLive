import type {
  CoinFace,
  MoshpitEntity,
  MoshpitMark,
  MoshpitNightState,
  MoshpitSheetConfig,
  Side,
} from '@total-tossup-live/shared';
import {
  MOSHPIT_CELLS,
  MOSHPIT_KNOCKOUT,
  MOSHPIT_WOUNDS,
  moshpitCell,
  moshpitColumn,
  moshpitRow,
} from '@total-tossup-live/shared';
import type { FamilyEngine } from './types';

/** Four flips a round, for the reason every grid Family's are: the grid
 * needs exactly four bits to address one of its sixteen cells. */
const ROUND_SIZE = 4;

/** How much longer the pause runs for each mark after the first, as a
 * share of the base beat. An attack can make seven, so they share the
 * pause the way Flashpoint's bar marks do rather than taking a beat each. */
const EXTRA_BEAT_PER_MARK = 0.25;

/** What a knocked-out cell is worth to the other side when it is landed on. */
const KNOCKED_OUT_STRENGTH = 1;

const other = (side: Side): Side => (side === 'humans' ? 'demons' : 'humans');

function flipWinnerForFace(face: CoinFace): Side {
  // Not meaningful on its own here -- a single flip is one bit of the
  // cell's address. Same placeholder convention teamwork.ts uses.
  return face === 'heads' ? 'humans' : 'demons';
}

/** Who stands on each cell, by cell number. */
function standing(config: MoshpitSheetConfig): MoshpitEntity[] {
  const cells: MoshpitEntity[] = [];
  for (const entity of config.entities) {
    for (const cell of entity.cells) cells[cell] = entity;
  }
  return cells;
}

/** How far apart two cells are, for "nearest": the square of the straight
 * line between them, which sorts the same as the line itself. */
function distance(a: number, b: number): number {
  return (moshpitRow(a) - moshpitRow(b)) ** 2 + (moshpitColumn(a) - moshpitColumn(b)) ** 2;
}

/** The first of `cells` by a list of measures, each breaking the ties
 * the one before it leaves. */
function first(cells: number[], ...measures: ((cell: number) => number)[]): number {
  return cells.reduce((best, cell) => {
    for (const measure of measures) {
      const difference = measure(cell) - measure(best);
      if (difference !== 0) return difference < 0 ? cell : best;
    }
    return best;
  });
}

/**
 * The Moshpit Family -- one engine for every Sheet where both sides share
 * a grid and the flips pick who attacks (see shared/family.ts's
 * MoshpitSheetConfig for the rules).
 *
 * What the rules leave open is which cell a wound lands on, and that is
 * free to choose: the odds depend only on how many marks each side has
 * taken in each room, never on where they sit. So it is chosen for the
 * picture. An attack ripples out from the cell the flips landed on: one
 * wound on the nearest cell that can take one, then the next nearest, and
 * round again if it has marks left over. When every cell the other side
 * has in the room carries both its wounds, each further mark is a
 * knockout, weakest fighter first and nearest among equals.
 */
export const moshpitEngine: FamilyEngine<MoshpitNightState, MoshpitSheetConfig> = {
  initNight(_config, shuffle) {
    return {
      familyId: 'moshpit',
      currentRound: { roundIndex: 0, flips: [] },
      wounds: Array.from({ length: MOSHPIT_CELLS }, () => 0),
      tieBreak: shuffle(MOSHPIT_CELLS),
      lastRound: null,
    };
  },

  applyFlip(state, config, face) {
    const flipWinner = flipWinnerForFace(face);
    const sequenceIndex = state.currentRound.flips.length;
    const flips = [...state.currentRound.flips, { sequenceIndex, face, winner: flipWinner }];

    if (flips.length < ROUND_SIZE) {
      return {
        state: { ...state, currentRound: { ...state.currentRound, flips } },
        flipWinner,
        roundClosed: false,
        roundWinner: null,
        nightWinner: null,
      };
    }

    // All four faces are resolved by construction (a flip only reaches
    // here once its face is revealed), so this cast is safe.
    const faces = flips.map((f) => f.face) as [CoinFace, CoinFace, CoinFace, CoinFace];
    const landed = moshpitCell(faces);
    const cells = standing(config);
    const wounds = [...state.wounds];
    const isOut = (cell: number) => wounds[cell] >= MOSHPIT_KNOCKOUT;

    const landedOut = isOut(landed);
    const side = landedOut ? other(cells[landed].side) : cells[landed].side;
    const strength = landedOut ? KNOCKED_OUT_STRENGTH : cells[landed].strength;

    const defender = other(side);
    const theirs = cells.flatMap((entity, cell) => (entity.side === defender ? [cell] : []));
    const inRoom = theirs.filter((cell) => config.rooms[cell] === config.rooms[landed]);
    const knockedOut = () => theirs.filter(isOut).length;

    const nearest = (cell: number) => distance(cell, landed);
    const rank = (cell: number) => state.tieBreak[cell];
    /** Wounds this attack has already put on a cell, so that it goes
     * round everyone once before anyone twice. */
    const hits = new Map<number, number>();

    const marks: MoshpitMark[] = [];
    let won = false;
    for (let mark = 0; mark < strength && !won; mark++) {
      const up = inRoom.filter((cell) => !isOut(cell));
      // Nobody left to hit: the rest of the attack is wasted. A Sheet
      // that passes assertMoshpitSheet ends before this can happen.
      if (up.length === 0) break;

      const canTakeWound = up.filter((cell) => wounds[cell] < MOSHPIT_WOUNDS);
      const target =
        canTakeWound.length > 0
          ? first(canTakeWound, (cell) => hits.get(cell) ?? 0, nearest, rank)
          : first(up, (cell) => cells[cell].strength, nearest, rank);

      wounds[target]++;
      hits.set(target, (hits.get(target) ?? 0) + 1);
      marks.push({ cell: target, wound: wounds[target] });
      won = knockedOut() >= config.knockoutsToLose;
    }

    return {
      state: {
        ...state,
        wounds,
        lastRound: { cell: landed, side, strength, marks },
        // Kept, not reset, so the pause can show the round that just
        // closed; startNextRound() resets it, as in every other Family.
        currentRound: { ...state.currentRound, flips },
      },
      flipWinner,
      roundClosed: true,
      roundWinner: side,
      nightWinner: won ? side : null,
      pauseScale: 1 + Math.max(0, marks.length - 1) * EXTRA_BEAT_PER_MARK,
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
 * A Moshpit Sheet's invariants, checked when its config is built.
 *
 * The structural ones the engine relies on: the fighters cover all
 * sixteen cells once each, every cell is in a room, and strengths are
 * whole and positive.
 *
 * And the one that makes sure a Night ends. A side can only be marked in
 * a room where it has cells standing, so if a side could lose every cell
 * it has in a room without losing the Night, both sides could empty a
 * room of each other and leave nothing for anyone to hit. That needs
 * every room to hold at least `knockoutsToLose` cells of each side: then
 * emptying a room is already enough to lose.
 *
 * Deliberately NOT checked: which strengths a side holds, or that the
 * two sides add up alike. Those are for the sheet editor and the balance
 * table to judge, and Joshua expects to move them.
 */
export function assertMoshpitSheet(id: string, config: MoshpitSheetConfig): void {
  const fail = (problem: string): never => {
    throw new Error(`Moshpit Sheet "${id}" ${problem}`);
  };

  const covered = new Set<number>();
  for (const entity of config.entities) {
    if (!Number.isInteger(entity.strength) || entity.strength < 1) {
      fail(`has ${entity.name} with a strength of ${entity.strength}`);
    }
    if (entity.cells.length === 0) fail(`has ${entity.name} standing on no cells`);
    for (const cell of entity.cells) {
      if (!Number.isInteger(cell) || cell < 0 || cell >= MOSHPIT_CELLS) fail(`has ${entity.name} on cell ${cell}, which is off the grid`);
      if (covered.has(cell)) fail(`has two fighters on cell ${cell}`);
      covered.add(cell);
    }
  }
  if (covered.size !== MOSHPIT_CELLS) fail(`fills ${covered.size} cells -- every one of the ${MOSHPIT_CELLS} needs a fighter`);

  if (config.rooms.length !== MOSHPIT_CELLS) fail(`gives rooms for ${config.rooms.length} cells, not ${MOSHPIT_CELLS}`);
  if (config.rooms.some((room) => !Number.isInteger(room) || room < 0)) fail('has a cell with no room');

  if (!Number.isInteger(config.knockoutsToLose) || config.knockoutsToLose < 1) {
    fail(`ends on ${config.knockoutsToLose} knockouts`);
  }
  const cells = standing(config);
  for (const room of new Set(config.rooms)) {
    for (const side of ['humans', 'demons'] as const) {
      const count = cells.filter((entity, cell) => entity.side === side && config.rooms[cell] === room).length;
      if (count < config.knockoutsToLose) {
        fail(
          `has ${count} ${side} cells in room ${room} but ends on ${config.knockoutsToLose} knockouts -- a room could empty with the Night still going, and then it might never end`,
        );
      }
    }
  }
}
