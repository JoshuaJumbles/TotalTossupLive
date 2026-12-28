import type {
  CoinFace,
  MoshpitMark,
  MoshpitNightState,
  MoshpitSheetConfig,
  MoshpitSquare,
  Side,
} from '@total-tossup-live/shared';
import {
  MOSHPIT_CELLS,
  MOSHPIT_GRID_SIZE,
  MOSHPIT_KNOCKOUT,
  MOSHPIT_WOUNDS,
  moshpitCell,
  moshpitSquares,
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

/** The room a square is in. One hanging off the grid has no room of its
 * own: it shares the room the rest of its fighter stands in. */
function roomOf(config: MoshpitSheetConfig, squares: MoshpitSquare[], square: number): number {
  return config.rooms[squares[square].onGrid ? square : config.entities[squares[square].entity].cells[0]];
}

/** How far apart two squares are, for "nearest": the square of the
 * straight line between them, which sorts the same as the line itself. */
function distance(a: MoshpitSquare, b: MoshpitSquare): number {
  return (a.row - b.row) ** 2 + (a.column - b.column) ** 2;
}

/** The first of `squares` by a list of measures, each breaking the ties
 * the one before it leaves. */
function first(squares: number[], ...measures: ((square: number) => number)[]): number {
  return squares.reduce((best, square) => {
    for (const measure of measures) {
      const difference = measure(square) - measure(best);
      if (difference !== 0) return difference < 0 ? square : best;
    }
    return best;
  });
}

/**
 * The Moshpit Family -- one engine for every Sheet where both sides share
 * a grid and the flips pick who attacks (see shared/family.ts's
 * MoshpitSheetConfig for the rules).
 *
 * What the rules leave open is which square a wound lands on, and that is
 * free to choose: the odds depend only on how many marks each side has
 * taken in each room, never on where they sit. So it is chosen for the
 * picture. An attack works outward from the cell the flips landed on:
 * both wounds on the nearest square that can take them, then on the next
 * nearest (Joshua's call, 2026-12-26: finish with one before moving on).
 * When every square the other side has in the room carries both its
 * wounds, each further mark is a knockout: weakest fighter first, then a
 * square off the grid before one on it (nothing lands there, so losing
 * it costs nothing else, which is how Joshua's sheet editor counts it),
 * then nearest.
 */
export const moshpitEngine: FamilyEngine<MoshpitNightState, MoshpitSheetConfig> = {
  initNight(config, shuffle) {
    const count = moshpitSquares(config.entities).length;
    return {
      familyId: 'moshpit',
      currentRound: { roundIndex: 0, flips: [] },
      wounds: Array.from({ length: count }, () => 0),
      tieBreak: shuffle(count),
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
    const squares = moshpitSquares(config.entities);
    const entityOf = (square: number) => config.entities[squares[square].entity];
    const wounds = [...state.wounds];
    const isOut = (square: number) => wounds[square] >= MOSHPIT_KNOCKOUT;

    const landedOut = isOut(landed);
    const side = landedOut ? other(entityOf(landed).side) : entityOf(landed).side;
    const strength = landedOut ? KNOCKED_OUT_STRENGTH : entityOf(landed).strength;

    const defender = other(side);
    const theirs = squares.flatMap((_, square) => (entityOf(square).side === defender ? [square] : []));
    const room = roomOf(config, squares, landed);
    const inRoom = theirs.filter((square) => roomOf(config, squares, square) === room);
    const knockedOut = () => theirs.filter(isOut).length;

    const nearest = (square: number) => distance(squares[square], squares[landed]);
    const rank = (square: number) => state.tieBreak[square];

    const marks: MoshpitMark[] = [];
    let won = false;
    for (let mark = 0; mark < strength && !won; mark++) {
      const up = inRoom.filter((square) => !isOut(square));
      // Nobody left to hit: the rest of the attack is wasted. A Sheet
      // that passes assertMoshpitSheet ends before this can happen.
      if (up.length === 0) break;

      const canTakeWound = up.filter((square) => wounds[square] < MOSHPIT_WOUNDS);
      // The nearest square stays the nearest until it is full, so it
      // takes its second wound before the attack moves on.
      const target =
        canTakeWound.length > 0
          ? first(canTakeWound, nearest, rank)
          : first(up, (square) => entityOf(square).strength, (square) => (squares[square].onGrid ? 1 : 0), nearest, rank);

      wounds[target]++;
      marks.push({ square: target, wound: wounds[target] });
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
 * sixteen cells once each, every fighter has a cell on the grid, any
 * squares it has hanging over the edge really are off the grid and no
 * two share a place, every cell is in a room, and strengths are whole
 * and positive.
 *
 * And the one that makes sure a Night ends. A side can only be marked in
 * a room where it has squares standing, so if a side could lose every
 * square it has in a room without losing the Night, both sides could
 * empty a room of each other and leave nothing for anyone to hit. That
 * needs every room to hold at least `knockoutsToLose` squares of each
 * side: then emptying a room is already enough to lose.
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
  const hanging = new Set<string>();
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
    for (const { row, column } of entity.overhang ?? []) {
      const onGrid = [row, column].every((n) => n >= 0 && n < MOSHPIT_GRID_SIZE);
      if (!Number.isInteger(row) || !Number.isInteger(column) || onGrid) {
        fail(`has ${entity.name} hanging over the edge at row ${row}, column ${column}, which is not off the grid`);
      }
      const place = `${row},${column}`;
      if (hanging.has(place)) fail(`has two fighters hanging over the edge at row ${row}, column ${column}`);
      hanging.add(place);
    }
  }
  if (covered.size !== MOSHPIT_CELLS) fail(`fills ${covered.size} cells -- every one of the ${MOSHPIT_CELLS} needs a fighter`);

  if (config.rooms.length !== MOSHPIT_CELLS) fail(`gives rooms for ${config.rooms.length} cells, not ${MOSHPIT_CELLS}`);
  if (config.rooms.some((room) => !Number.isInteger(room) || room < 0)) fail('has a cell with no room');

  if (!Number.isInteger(config.knockoutsToLose) || config.knockoutsToLose < 1) {
    fail(`ends on ${config.knockoutsToLose} knockouts`);
  }
  const squares = moshpitSquares(config.entities);
  for (const room of new Set(config.rooms)) {
    for (const side of ['humans', 'demons'] as const) {
      const count = squares.filter(
        (square, index) => config.entities[square.entity].side === side && roomOf(config, squares, index) === room,
      ).length;
      if (count < config.knockoutsToLose) {
        fail(
          `has ${count} ${side} squares in room ${room} but ends on ${config.knockoutsToLose} knockouts -- a room could empty with the Night still going, and then it might never end`,
        );
      }
    }
  }
}
