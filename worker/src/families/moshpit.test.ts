import { describe, expect, it } from 'vitest';
import type { CoinFace, MoshpitEntity, MoshpitNightState, MoshpitSheetConfig } from '@total-tossup-live/shared';
import { moshpitCell, moshpitCellIsPossible, moshpitColumn, moshpitRow, moshpitSquares } from '@total-tossup-live/shared';
import { agrees, exactBalance, POSITION_KEYS, sampleBalance } from '../balance';
import { assertMoshpitSheet, moshpitEngine } from './moshpit';
import { MOSHPIT_OG1_ENTITIES, MOSHPIT_OG1_ROOMS } from './moshpitOg1Data';
import { MOSHPIT_OG2_ENTITIES, MOSHPIT_OG2_ROOMS } from './moshpitOg2Data';
import { MOSHPIT_OG3_ENTITIES, MOSHPIT_OG3_ROOMS } from './moshpitOg3Data';
import { MOSHPIT_OG4_ENTITIES, MOSHPIT_OG4_ROOMS } from './moshpitOg4Data';
import { MOSHPIT_OG5_ENTITIES, MOSHPIT_OG5_ROOMS } from './moshpitOg5Data';
import { MOSHPIT_OG6_ENTITIES, MOSHPIT_OG6_ROOMS } from './moshpitOg6Data';
import { MOSHPIT8_ENTITIES, MOSHPIT8_ROOMS } from './moshpit8Data';
import { MOSHPIT11_ENTITIES, MOSHPIT11_ROOMS } from './moshpit11Data';
import { MOSHPIT12_ENTITIES, MOSHPIT12_ROOMS } from './moshpit12Data';

const H: CoinFace = 'heads';
const T: CoinFace = 'tails';

const sheet = (entities: MoshpitEntity[], rooms: number[], knockoutsToLose = 1): MoshpitSheetConfig => ({
  familyId: 'moshpit',
  entities,
  rooms,
  knockoutsToLose,
});

/** Joshua's six original sheets, in order. */
const ORIGINALS: [MoshpitEntity[], number[]][] = [
  [MOSHPIT_OG1_ENTITIES, MOSHPIT_OG1_ROOMS],
  [MOSHPIT_OG2_ENTITIES, MOSHPIT_OG2_ROOMS],
  [MOSHPIT_OG3_ENTITIES, MOSHPIT_OG3_ROOMS],
  [MOSHPIT_OG4_ENTITIES, MOSHPIT_OG4_ROOMS],
  [MOSHPIT_OG5_ENTITIES, MOSHPIT_OG5_ROOMS],
  [MOSHPIT_OG6_ENTITIES, MOSHPIT_OG6_ROOMS],
];

const one = sheet(MOSHPIT_OG1_ENTITIES, MOSHPIT_OG1_ROOMS);
const six = sheet(MOSHPIT_OG6_ENTITIES, MOSHPIT_OG6_ROOMS);

const inOrder = (n: number) => Array.from({ length: n }, (_, i) => i);
const start = (config: MoshpitSheetConfig) => moshpitEngine.initNight(config, inOrder);

/** The four flips that land on a cell: its number in binary, heads for 1. */
const flipsFor = (cell: number): CoinFace[] => [8, 4, 2, 1].map((bit) => (cell & bit ? H : T));

/** Plays one round landing on `cell`. */
function land(state: MoshpitNightState, config: MoshpitSheetConfig, cell: number) {
  let current = state;
  let last: ReturnType<typeof moshpitEngine.applyFlip> | undefined;
  flipsFor(cell).forEach((face, i) => {
    last = moshpitEngine.applyFlip(current, config, face);
    current = last.state;
    expect(last.roundClosed).toBe(i === 3);
  });
  return last!;
}

/** Plays a round for each cell in turn, and returns the last. */
function landEach(state: MoshpitNightState, config: MoshpitSheetConfig, cells: number[]) {
  let current = state;
  let last: ReturnType<typeof moshpitEngine.applyFlip> | undefined;
  for (const cell of cells) {
    if (last) current = moshpitEngine.startNextRound(current);
    last = land(current, config, cell);
    current = last.state;
  }
  return last!;
}

const withWounds = (state: MoshpitNightState, wounds: Record<number, number>): MoshpitNightState => ({
  ...state,
  wounds: state.wounds.map((count, cell) => wounds[cell] ?? count),
});

describe('moshpitCell', () => {
  it('reads the first two flips as the row from the bottom and the last two as the column', () => {
    expect(moshpitCell([T, T, T, T])).toBe(0);
    expect(moshpitCell([T, T, H, H])).toBe(3);
    expect(moshpitCell([H, H, T, T])).toBe(12);
    expect(moshpitCell([H, T, T, H])).toBe(9);
    expect([moshpitRow(9), moshpitColumn(9)]).toEqual([2, 1]);
  });

  it('rules cells out as the flips come in', () => {
    const possible = (faces: (CoinFace | null)[]) => inOrder(16).filter((cell) => moshpitCellIsPossible(cell, faces));
    expect(possible([])).toHaveLength(16);
    // Heads first: the top two rows.
    expect(possible([H])).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
    expect(possible([H, T])).toEqual([8, 9, 10, 11]);
    expect(possible([H, T, T])).toEqual([8, 9]);
    expect(possible([H, T, T, H])).toEqual([9]);
  });
});

describe('moshpitEngine', () => {
  it('starts with nobody hurt', () => {
    expect(start(one).wounds).toEqual(Array.from({ length: 16 }, () => 0));
    expect(start(one).lastRound).toBeNull();
  });

  it('makes as many marks as the fighter is strong, on the other side, two to a cell and nearest first', () => {
    // Cell 2 is a Hammer (3) in the bottom row. The demons in its room
    // are at 1 and 3 beside it, 5 a row up and 9 two rows up.
    const result = land(start(one), one, 2);
    expect(result.roundWinner).toBe('humans');
    expect(result.nightWinner).toBeNull();
    expect(result.state.lastRound).toEqual({
      cell: 2,
      side: 'humans',
      strength: 3,
      marks: [
        { square: 1, wound: 1 },
        { square: 1, wound: 2 },
        { square: 3, wound: 1 },
      ],
    });
    expect(result.state.wounds.reduce((sum, count) => sum + count, 0)).toBe(3);
  });

  it('breaks a tie for nearest by the order drawn for the Night', () => {
    const reversed = moshpitEngine.initNight(one, (n) => inOrder(n).reverse());
    expect(land(reversed, one, 2).state.lastRound!.marks.map((mark) => mark.square)).toEqual([3, 3, 1]);
  });

  it('never reaches into another room', () => {
    // Cell 6 is an Imp (2) in the upper room; the humans' cells 0, 2, 4
    // and 8 are in the lower one. Once the Hammer beside it at 7 is full,
    // a second attack goes on to 11 rather than through the wall to 2.
    const result = landEach(start(one), one, [6, 6]);
    expect(result.roundWinner).toBe('demons');
    const hit = result.state.lastRound!.marks.map((mark) => mark.square);
    expect(hit).toEqual([11, 11]);
    expect(result.state.wounds[7]).toBe(2);
    expect(result.state.wounds[2]).toBe(0);
  });

  it('finishes with one cell before moving outward, and passes over a cell that is full', () => {
    // The King (7) at 5. The demons beside him at 4 and 9, and the Imp at
    // 0, already carry both wounds. Next out are 10, then 7 and 13, then 3.
    const hurt = withWounds(start(six), { 4: 2, 9: 2, 0: 2 });
    expect(land(hurt, six, 5).state.lastRound!.marks).toEqual([
      { square: 10, wound: 1 },
      { square: 10, wound: 2 },
      { square: 7, wound: 1 },
      { square: 7, wound: 2 },
      { square: 13, wound: 1 },
      { square: 13, wound: 2 },
      { square: 3, wound: 1 },
    ]);
  });

  it('gives a cell with one wound just its second', () => {
    // The Imp at 1 already has a wound: the Hammer at 2 finishes it, then
    // puts both on the Imp at 3.
    expect(land(withWounds(start(one), { 1: 1 }), one, 2).state.lastRound!.marks).toEqual([
      { square: 1, wound: 2 },
      { square: 3, wound: 1 },
      { square: 3, wound: 2 },
    ]);
  });

  it('knocks nobody out until every cell in the room has both wounds', () => {
    // Demons in the lower room of sheet one: 1, 3, 5 and 9. Seven marks
    // in, one wound is still open, and a Hammer's three marks start there.
    const nearly = withWounds(start(one), { 1: 2, 3: 2, 5: 2, 9: 1 });
    const result = land(nearly, sheet(MOSHPIT_OG1_ENTITIES, MOSHPIT_OG1_ROOMS, 3), 2);
    expect(result.state.lastRound!.marks).toEqual([
      { square: 9, wound: 2 },
      { square: 1, wound: 3 },
      { square: 3, wound: 3 },
    ]);
    expect(result.nightWinner).toBeNull();
  });

  it('knocks out the weakest first', () => {
    // Every demon cell on sheet six has both wounds. The Imp at 0 is the
    // weakest, though the King at 5 stands next to stronger ones.
    const demons = MOSHPIT_OG6_ENTITIES.filter((entity) => entity.side === 'demons').flatMap((entity) => entity.cells);
    const ready = withWounds(start(six), Object.fromEntries(demons.map((cell) => [cell, 2])));
    const result = land(ready, six, 5);
    expect(result.state.lastRound!.marks).toEqual([{ square: 0, wound: 3 }]);
  });

  it('ends the Night on the knockout that makes the count, and wastes the rest of the attack', () => {
    const demons = MOSHPIT_OG6_ENTITIES.filter((entity) => entity.side === 'demons').flatMap((entity) => entity.cells);
    const ready = withWounds(start(six), Object.fromEntries(demons.map((cell) => [cell, 2])));

    const first = land(ready, six, 5);
    expect(first.nightWinner).toBe('humans');
    expect(first.state.lastRound!.strength).toBe(7);
    expect(first.state.lastRound!.marks).toHaveLength(1);

    const third = land(ready, { ...six, knockoutsToLose: 3 }, 5);
    expect(third.nightWinner).toBe('humans');
    // The Imp, then two of the three lone Fiends: the nearest ones.
    expect(third.state.lastRound!.marks).toEqual([
      { square: 0, wound: 3 },
      { square: 4, wound: 3 },
      { square: 7, wound: 3 },
    ]);
  });

  it('turns a knocked-out cell into a one-mark attack for the other side', () => {
    const config = sheet(MOSHPIT_OG1_ENTITIES, MOSHPIT_OG1_ROOMS, 2);
    // The Hammer at 2 is out. Landing on it is the demons' attack, worth
    // 1, on the humans' nearest standing cell in the room.
    const result = land(withWounds(start(config), { 2: 3 }), config, 2);
    expect(result.roundWinner).toBe('demons');
    expect(result.state.lastRound).toEqual({ cell: 2, side: 'demons', strength: 1, marks: [{ square: 0, wound: 1 }] });
  });

  it('lets a giant attack at full strength from any of its cells, and be hurt in each', () => {
    // The Behemoth (6) stands on 9, 10, 13 and 14.
    for (const cell of [9, 10, 13, 14]) {
      expect(land(start(six), six, cell).state.lastRound!.strength).toBe(6);
    }
    // One of its cells out: that cell is the humans' now, the rest fight on.
    const config = { ...six, knockoutsToLose: 2 };
    const hurt = withWounds(start(config), { 9: 3 });
    expect(land(hurt, config, 9).state.lastRound).toMatchObject({ side: 'humans', strength: 1 });
    expect(land(hurt, config, 10).state.lastRound).toMatchObject({ side: 'demons', strength: 6 });
  });

  it('holds the pause open longer for a bigger attack', () => {
    expect(land(start(one), one, 0).pauseScale).toBe(1);
    expect(land(start(one), one, 2).pauseScale).toBe(1.5);
    expect(land(start(six), six, 5).pauseScale).toBe(2.5);
  });

  it('clears the round but keeps the wounds for the next one', () => {
    const closed = land(start(one), one, 2).state;
    const next = moshpitEngine.startNextRound(closed);
    expect(next.lastRound).toBeNull();
    expect(next.currentRound).toEqual({ roundIndex: 1, flips: [] });
    expect(next.wounds).toEqual(closed.wounds);
  });

  it('plays a whole Night to its first knockout', () => {
    // The lower room's four Imps take nine marks to lose one: a Hammer
    // three times, landing from both of the room's Hammers.
    const result = landEach(start(one), one, [2, 8, 2]);
    expect(result.nightWinner).toBe('humans');
    expect(result.state.wounds.filter((count) => count === 3)).toHaveLength(1);
    expect([1, 3, 5, 9].map((cell) => result.state.wounds[cell]).sort()).toEqual([2, 2, 2, 3]);
  });
});

describe('a fighter hanging over the edge of the grid', () => {
  // Sheet 8, on the tall board: the Behemoth stands on 13 and 14 with two
  // squares above the grid, and the King on 1 and 2 with two below it.
  const eight = sheet(MOSHPIT8_ENTITIES, MOSHPIT8_ROOMS);
  // Sheet 11: a human Wizard on 12 with a square above it.
  const eleven = sheet(MOSHPIT11_ENTITIES, MOSHPIT11_ROOMS);

  it('numbers its squares off the grid after the sixteen cells', () => {
    const squares = moshpitSquares(MOSHPIT8_ENTITIES);
    expect(squares).toHaveLength(20);
    expect(squares.slice(0, 16).every((square, cell) => square.onGrid && square.row * 4 + square.column === cell)).toBe(true);
    expect(squares.slice(16).map((square) => [MOSHPIT8_ENTITIES[square.entity].name, square.row, square.column, square.onGrid])).toEqual([
      ['Behemoth', 4, 1, false],
      ['Behemoth', 4, 2, false],
      ['King', -1, 2, false],
      ['King', -1, 1, false],
    ]);
    expect(start(eight).wounds).toHaveLength(20);
    expect(start(eight).tieBreak).toHaveLength(20);
  });

  it('can be hit there, by nearness like anywhere else', () => {
    // The Fiend (4) at 13 has the Wizard's cell beside it at 12. Next out
    // are the Bomber at 8 and the Wizard's square above the grid, equally
    // far: the Night's order picks between them.
    expect(land(start(eleven), eleven, 13).state.lastRound!.marks.map((mark) => mark.square)).toEqual([12, 12, 8, 8]);
    const reversed = moshpitEngine.initNight(eleven, (n) => inOrder(n).reverse());
    expect(land(reversed, eleven, 13).state.lastRound!.marks.map((mark) => mark.square)).toEqual([12, 12, 16, 16]);
  });

  it('loses the squares off the grid before the ones on it, between equals', () => {
    // Every demon square has both wounds and all but the Behemoth's four
    // are out. The Hammer (3) at 12 stands right beside its cell at 13,
    // but the two squares nobody can land on go first.
    const config = { ...eight, knockoutsToLose: 10 };
    const squares = moshpitSquares(MOSHPIT8_ENTITIES);
    const late = withWounds(
      start(config),
      Object.fromEntries(
        squares.flatMap((square, index) => {
          const entity = MOSHPIT8_ENTITIES[square.entity];
          return entity.side === 'demons' ? [[index, entity.name === 'Behemoth' ? 2 : 3]] : [];
        }),
      ),
    );
    const result = land(late, config, 12);
    expect(result.state.lastRound!.marks).toEqual([
      { square: 16, wound: 3 },
      { square: 17, wound: 3 },
      { square: 13, wound: 3 },
    ]);
    expect(result.nightWinner).toBeNull();
  });

  it('counts a knockout there towards the Night', () => {
    // Twenty marks put both wounds on all ten of the humans' squares on
    // sheet 8, the King's two below the grid included; the next ends it.
    const humans = moshpitSquares(MOSHPIT8_ENTITIES).flatMap((square, index) =>
      MOSHPIT8_ENTITIES[square.entity].side === 'humans' ? [index] : [],
    );
    expect(humans).toHaveLength(10);
    const ready = withWounds(start(eight), Object.fromEntries(humans.map((square) => [square, 2])));
    const result = land(ready, eight, 0);
    expect(result.nightWinner).toBe('demons');
    expect(result.state.lastRound!.marks).toHaveLength(1);
  });
});

describe('assertMoshpitSheet', () => {
  it('passes the six original sheets', () => {
    ORIGINALS.forEach(([entities, rooms], i) => {
      expect(() => assertMoshpitSheet(`original ${i + 1}`, sheet(entities, rooms))).not.toThrow();
    });
  });

  it('wants every cell filled once', () => {
    expect(() => assertMoshpitSheet('gap', sheet(MOSHPIT_OG1_ENTITIES.slice(1), MOSHPIT_OG1_ROOMS))).toThrow(/fills 15 cells/);
    const doubled = [...MOSHPIT_OG1_ENTITIES.slice(1), { ...MOSHPIT_OG1_ENTITIES[0], cells: [0] }];
    expect(() => assertMoshpitSheet('doubled', sheet(doubled, MOSHPIT_OG1_ROOMS))).toThrow(/two fighters on cell 0/);
  });

  it('wants a square that hangs over the edge to be off the grid, and nobody else\'s', () => {
    const withOverhang = (overhang: { row: number; column: number }[]) =>
      sheet([{ ...MOSHPIT_OG1_ENTITIES[0], overhang }, ...MOSHPIT_OG1_ENTITIES.slice(1)], MOSHPIT_OG1_ROOMS);
    expect(() => assertMoshpitSheet('above', withOverhang([{ row: 4, column: 0 }]))).not.toThrow();
    expect(() => assertMoshpitSheet('inside', withOverhang([{ row: 3, column: 1 }]))).toThrow(/not off the grid/);
    const shared = [{ row: 4, column: 0 }, { row: 4, column: 0 }];
    expect(() => assertMoshpitSheet('shared', withOverhang(shared))).toThrow(/two fighters hanging over the edge/);
  });

  it('passes the sheets a channel plays, with their overhangs and rooms', () => {
    expect(() => assertMoshpitSheet('8', sheet(MOSHPIT8_ENTITIES, MOSHPIT8_ROOMS))).not.toThrow();
    // Sheet 12 has two rooms, the smaller side of one holding three squares.
    expect(() => assertMoshpitSheet('12', sheet(MOSHPIT12_ENTITIES, MOSHPIT12_ROOMS, 3))).not.toThrow();
  });

  it('refuses a count of knockouts that could leave a room empty with the Night still going', () => {
    // Sheet one has four cells a side in each room.
    expect(() => assertMoshpitSheet('four', sheet(MOSHPIT_OG1_ENTITIES, MOSHPIT_OG1_ROOMS, 4))).not.toThrow();
    expect(() => assertMoshpitSheet('five', sheet(MOSHPIT_OG1_ENTITIES, MOSHPIT_OG1_ROOMS, 5))).toThrow(/might never end/);
  });
});

describe('balance', () => {
  const balanceOf = (config: MoshpitSheetConfig) => {
    const exact = exactBalance(moshpitEngine, config, POSITION_KEYS.moshpit);
    const sampled = sampleBalance(moshpitEngine, config);
    expect(agrees({ sheet: { id: 'moshpit', familyId: 'moshpit', name: 'Moshpit', style: 'simple', config }, exact, sampled })).toBe(true);
    return exact;
  };

  // The figures Joshua's design discussion worked from (2026-12-22), now
  // from the real engine. Humans' chance of the Night, and its length in
  // attacks.
  it('matches the design figures when the first knockout ends the Night', () => {
    const expected = [
      [55.5, 11.0],
      [59.8, 6.4],
      [55.0, 5.8],
      [53.7, 7.2],
      [50.0, 6.6],
      [50.4, 5.9],
    ];
    ORIGINALS.forEach(([entities, rooms], i) => {
      const exact = balanceOf(sheet(entities, rooms, 1));
      expect(exact.humans * 100).toBeCloseTo(expected[i][0], 1);
      expect(exact.rounds).toBeCloseTo(expected[i][1], 1);
    });
  });

  it('matches them for the original rule, where sheet N ends on N knockouts', () => {
    const expected = [
      [55.5, 11.0],
      [46.3, 7.6],
      [52.4, 6.9],
      [48.1, 7.8],
      [50.2, 8.0],
      [50.6, 7.3],
    ];
    ORIGINALS.forEach(([entities, rooms], i) => {
      const exact = balanceOf(sheet(entities, rooms, i + 1));
      expect(exact.humans * 100).toBeCloseTo(expected[i][0], 1);
      expect(exact.rounds).toBeCloseTo(expected[i][1], 1);
    });
  });
});
