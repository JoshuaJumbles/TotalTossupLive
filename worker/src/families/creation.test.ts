import { describe, expect, it } from 'vitest';
import type { CoinFace, CreationNightState, CreationSheetConfig, Side } from '@total-tossup-live/shared';
import { cellIsPossible } from '@total-tossup-live/shared';
import { CELL_COUNTS_PER_SIDE, creationEngine, ZONES_PER_SIDE } from './creation';
import { CREATION_PRESET } from '../presets';
import { zonesByPriority, zonesInOrder, zonesShuffled } from './creationZones';

/** Looked up by id rather than by position, since CREATION_SHEETS is a
 * playlist whose order changes as Sheets go to the front for review. */
function sheetConfig(id: string): CreationSheetConfig {
  const sheet = CREATION_PRESET.sheets.find((s) => s.id === id);
  if (!sheet) throw new Error(`No Creation Sheet with id "${id}"`);
  return sheet.config as CreationSheetConfig;
}

/** Cage's grid with no priorities on its zones. The engine tests below
 * name exact zones, which only a fill order that follows the shuffle
 * alone lets them do; the Sheets' real priorities have tests of their
 * own. */
const config: CreationSheetConfig = {
  ...sheetConfig('cage'),
  zones: { humans: zonesShuffled(), demons: zonesShuffled() },
};

const T = 'tails' as CoinFace;
const H = 'heads' as CoinFace;
// First three flips pick the pair (heads = 1, most significant first), the
// fourth picks the side of it. Named off Joshua's own grid, where the
// pair's label is those first three flips with O for tails.
const ONE_LOCK = [T, T, T, T]; // OOO, O
const ONE_BOLT = [T, T, T, H]; // OOO, X
const THREE_BOLTS = [T, T, H, T]; // OOX, O
const TWO_LOCKS = [T, T, H, H]; // OOX, X
const THREE_LOCKS = [H, H, T, T]; // XXO, O
const TWO_BOLTS = [H, H, T, H]; // XXO, X

/** Leaves order alone, so assertions can name exact zones. The shuffle
 * itself is the coordinator's, and is covered where it lives. */
const noShuffle = (n: number) => Array.from({ length: n }, (_, i) => i);
const reversed = (n: number) => Array.from({ length: n }, (_, i) => n - 1 - i);

function playRound(state: CreationNightState, faces: CoinFace[], sheet = config) {
  let current = state;
  let last: ReturnType<typeof creationEngine.applyFlip> | undefined;
  for (const face of faces) {
    last = creationEngine.applyFlip(current, sheet, face);
    current = last.state;
    if (last.roundClosed) break;
  }
  return last!;
}

/** Plays rounds back to back, resetting between them the way the
 * coordinator's round_resolved pause does. */
function playRounds(state: CreationNightState, sequences: CoinFace[][], sheet = config) {
  let current = state;
  let last: ReturnType<typeof creationEngine.applyFlip> | undefined;
  for (const faces of sequences) {
    last = playRound(current, faces, sheet);
    if (last.nightWinner) break;
    current = creationEngine.startNextRound(last.state);
  }
  return last!;
}

describe('Cage arrangement', () => {
  const pairs = Object.values(config.arrangement);
  const cellsFor = (side: Side) => pairs.flatMap((pair) => [pair.o, pair.x]).filter((cell) => cell.side === side);

  it('matches the grid Joshua confirmed row by row', () => {
    const read = (index: number) => {
      const pair = config.arrangement[index];
      const show = (cell: { side: Side; count: number }) => `${cell.side === 'humans' ? 'lock' : 'bolt'}x${cell.count}`;
      return `${show(pair.o)} | ${show(pair.x)}`;
    };
    expect(read(6)).toBe('lockx3 | boltx2'); // XXO
    expect(read(4)).toBe('lockx1 | boltx1'); // XOO
    expect(read(2)).toBe('lockx1 | boltx2'); // OXO
    expect(read(0)).toBe('lockx1 | boltx1'); // OOO
    expect(read(7)).toBe('boltx1 | lockx1'); // XXX
    expect(read(5)).toBe('boltx2 | lockx2'); // XOX
    expect(read(3)).toBe('boltx1 | lockx2'); // OXX
    expect(read(1)).toBe('boltx3 | lockx2'); // OOX
  });

  it('gives every pair one cell for each side, so the last flip always decides', () => {
    for (const pair of pairs) expect(pair.o.side).not.toBe(pair.x.side);
  });

  it("gives each side the Family's spread: a triple, three doubles, four singles", () => {
    for (const side of ['humans', 'demons'] as const) {
      const counts = cellsFor(side).map((cell) => cell.count).sort((a, b) => a - b);
      expect(counts, side).toEqual(CELL_COUNTS_PER_SIDE);
    }
  });

  it('gives both sides twelve zones', () => {
    expect(config.zones.humans).toHaveLength(ZONES_PER_SIDE);
    expect(config.zones.demons).toHaveLength(ZONES_PER_SIDE);
  });

  it('addresses the cells the way the shared grid math dims them', () => {
    // The same four faces the engine resolves must be the one cell the
    // renderer leaves lit, or the grid would highlight one cell and score
    // another.
    expect(cellIsPossible(6, 'o', THREE_LOCKS)).toBe(true);
    expect(cellIsPossible(6, 'x', THREE_LOCKS)).toBe(false);
    expect(cellIsPossible(1, 'o', THREE_BOLTS)).toBe(true);
  });
});

describe('FireShield arrangement', () => {
  const fireShield = sheetConfig('fireshield');

  it("matches Joshua's grid export, row by row", () => {
    const read = (index: number) => {
      const pair = fireShield.arrangement[index];
      const show = (cell: { side: Side; count: number }) => `${cell.side === 'humans' ? 'shield' : 'fire'}x${cell.count}`;
      return `${show(pair.o)} | ${show(pair.x)}`;
    };
    expect(read(6)).toBe('firex1 | shieldx3'); // XXO
    expect(read(4)).toBe('shieldx2 | firex2'); // XOO
    expect(read(2)).toBe('shieldx1 | firex1'); // OXO
    expect(read(0)).toBe('shieldx1 | firex2'); // OOO
    expect(read(7)).toBe('shieldx2 | firex3'); // XXX
    expect(read(5)).toBe('firex2 | shieldx1'); // XOX
    expect(read(3)).toBe('firex1 | shieldx2'); // OXX
    expect(read(1)).toBe('firex1 | shieldx1'); // OOX
  });

  it('names the shield as the humans and the fire as the demons', () => {
    expect(fireShield.icons).toEqual({ humans: 'shield', demons: 'fire' });
  });
});

describe('House arrangement', () => {
  const house = sheetConfig('house');

  it("matches Joshua's grid export, row by row", () => {
    const read = (index: number) => {
      const pair = house.arrangement[index];
      const show = (cell: { side: Side; count: number }) => `${cell.side === 'humans' ? 'nail' : 'spring'}x${cell.count}`;
      return `${show(pair.o)} | ${show(pair.x)}`;
    };
    expect(read(6)).toBe('springx2 | nailx1'); // XXO
    expect(read(4)).toBe('nailx2 | springx1'); // XOO
    expect(read(2)).toBe('nailx1 | springx1'); // OXO
    expect(read(0)).toBe('springx2 | nailx2'); // OOO
    expect(read(7)).toBe('nailx3 | springx3'); // XXX
    expect(read(5)).toBe('springx1 | nailx1'); // XOX
    expect(read(3)).toBe('springx1 | nailx2'); // OXX
    expect(read(1)).toBe('nailx1 | springx2'); // OOX
  });

  it('names the nails as the humans and the springs as the demons', () => {
    expect(house.icons).toEqual({ humans: 'nail', demons: 'spring' });
  });
});

describe('Mech arrangement', () => {
  const mech = sheetConfig('mech');

  it("matches Joshua's grid export, row by row", () => {
    const read = (index: number) => {
      const pair = mech.arrangement[index];
      const show = (cell: { side: Side; count: number }) => `${cell.side === 'humans' ? 'wrench' : 'tentacle'}x${cell.count}`;
      return `${show(pair.o)} | ${show(pair.x)}`;
    };
    expect(read(6)).toBe('tentaclex2 | wrenchx1'); // XXO
    expect(read(4)).toBe('wrenchx2 | tentaclex2'); // XOO
    expect(read(2)).toBe('wrenchx3 | tentaclex1'); // OXO
    expect(read(0)).toBe('wrenchx2 | tentaclex1'); // OOO
    expect(read(7)).toBe('tentaclex1 | wrenchx2'); // XXX
    expect(read(5)).toBe('wrenchx1 | tentaclex3'); // XOX
    expect(read(3)).toBe('wrenchx1 | tentaclex2'); // OXX
    expect(read(1)).toBe('wrenchx1 | tentaclex1'); // OOX
  });

  it('names the wrenches as the humans and the tentacles as the demons', () => {
    expect(mech.icons).toEqual({ humans: 'wrench', demons: 'tentacles' });
  });
});

describe('First Aid arrangement', () => {
  const firstAid = sheetConfig('firstaid');

  it("matches Joshua's grid export, row by row", () => {
    const read = (index: number) => {
      const pair = firstAid.arrangement[index];
      const show = (cell: { side: Side; count: number }) => `${cell.side === 'humans' ? 'hand' : 'blood'}x${cell.count}`;
      return `${show(pair.o)} | ${show(pair.x)}`;
    };
    expect(read(6)).toBe('bloodx1 | handx2'); // XXO
    expect(read(4)).toBe('handx1 | bloodx2'); // XOO
    expect(read(2)).toBe('handx1 | bloodx1'); // OXO
    expect(read(0)).toBe('bloodx2 | handx3'); // OOO
    expect(read(7)).toBe('bloodx3 | handx1'); // XXX
    expect(read(5)).toBe('handx2 | bloodx1'); // XOX
    expect(read(3)).toBe('handx2 | bloodx2'); // OXX
    expect(read(1)).toBe('bloodx1 | handx1'); // OOX
  });

  it('names the hands as the humans and the blood as the demons', () => {
    expect(firstAid.icons).toEqual({ humans: 'hand', demons: 'blood' });
  });
});

describe('Family Magic arrangement', () => {
  const familyMagic = sheetConfig('familymagic');

  it("matches Joshua's grid export, row by row", () => {
    const read = (index: number) => {
      const pair = familyMagic.arrangement[index];
      const show = (cell: { side: Side; count: number }) => `${cell.side === 'humans' ? 'heart' : 'teeth'}x${cell.count}`;
      return `${show(pair.o)} | ${show(pair.x)}`;
    };
    expect(read(6)).toBe('heartx1 | teethx1'); // XXO
    expect(read(4)).toBe('teethx2 | heartx2'); // XOO
    expect(read(2)).toBe('teethx1 | heartx3'); // OXO
    expect(read(0)).toBe('heartx1 | teethx2'); // OOO
    expect(read(7)).toBe('teethx1 | heartx2'); // XXX
    expect(read(5)).toBe('teethx3 | heartx1'); // XOX
    expect(read(3)).toBe('teethx2 | heartx2'); // OXX
    expect(read(1)).toBe('teethx1 | heartx1'); // OOX
  });

  it('names the hearts as the humans and the teeth as the demons', () => {
    expect(familyMagic.icons).toEqual({ humans: 'heart', demons: 'teeth' });
  });
});

describe('zone priorities', () => {
  it('reads a list the way Joshua writes one: printed numbers, grouped into tiers', () => {
    const zones = zonesByPriority([[4, 1, 12, 9], [8, 5], [6, 7], [10, 11, 3, 2]]);
    expect(zones.map((zone) => zone.tier)).toEqual([0, 3, 3, 0, 1, 2, 2, 1, 0, 3, 3, 0]);
  });

  it('makes each zone its own tier when the list has no groups', () => {
    const zones = zonesInOrder([12, 11, 10, 8, 9, 7, 1, 2, 3, 4, 5, 6]);
    const start = creationEngine.initNight({ ...config, zones: { humans: zones, demons: zonesShuffled() } }, reversed);
    // Whatever the shuffle does, the order is the list's (as indexes).
    expect(start.fillOrder.humans).toEqual([11, 10, 9, 7, 8, 6, 0, 1, 2, 3, 4, 5]);
  });

  it('refuses a list with a zone doubled, dropped or out of range', () => {
    expect(() => zonesByPriority([[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 11]])).toThrow('Zone 11 is listed twice');
    expect(() => zonesByPriority([[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11]])).toThrow('Zone(s) 12 are not listed');
    expect(() => zonesByPriority([[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 18]])).toThrow('Zone 18 is not one of 1-12');
  });

  // Joshua's lists as he sent them (2026-12-10), with two slips of the
  // key put right: Family Magic's demons had D8 twice and no D7, and its
  // humans had an H18 and no H8. A line with no slashes is a fixed order;
  // a side with no line is shuffled.
  const LISTS: Record<string, { humans?: string; demons?: string }> = {
    cage: {
      humans: 'H4 H1 H12 H9 / H8 H5 / H6 H7 / H10 H11 H3 H2',
      demons: 'D11 D12 D3 D5 D8 D7 D10 / D4 D6 D9 D2 / D1',
    },
    fireshield: {
      humans: 'H8 H11 H9 H5 H2 H3 / H10 H4 / H12 H1 / H7 H6',
      demons: 'D8 D7 D6 D3 D9 D11 D2 D5 / D10 D12 D1 D4',
    },
    house: {
      humans: 'H9 H7 H6 / H8 H4 / H10 H5 / H1 H3 H11 / H12 / H2',
      demons: 'D9 / D8 / D7 / D6 / D5 / D3 / D2 / D4 / D10 / D11 / D12 / D1',
    },
    mech: {
      humans: 'H6 H4 H1 / H8 H5 H2 / H9 H7 H3 / H10 H11 / H12',
      demons: 'D4 D7 D8 / D3 D6 D10 / D1 D5 D9 / D12 D2 D11',
    },
    firstaid: {
      humans: 'H12 / H11 / H10 / H8 / H9 / H7 / H1 / H2 / H3 / H4 / H5 / H6',
    },
    familymagic: {
      humans: 'H7 / H12 H4 H9 / H11 H3 H8 / H10 H5 H2 / H6 / H1',
      demons: 'D3 D6 / D1 D8 / D12 D9 / D4 D5 / D2 D7 / D11 D10',
    },
  };

  /** A side's zones written back out the way the lists are, numbers
   * ascending inside a tier. */
  const written = (id: string, side: Side) => {
    const letter = side === 'humans' ? 'H' : 'D';
    const tiers = new Map<number, number[]>();
    sheetConfig(id).zones[side].forEach((zone, index) => {
      const tier = zone.tier ?? 0;
      tiers.set(tier, [...(tiers.get(tier) ?? []), index + 1]);
    });
    return [...tiers.keys()].sort((a, b) => a - b).map((tier) => tiers.get(tier)!.map((n) => `${letter}${n}`).join(' ')).join(' / ');
  };
  const sorted = (list: string) =>
    list.split(' / ').map((tier) => tier.split(' ').sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).join(' ')).join(' / ');

  for (const sheet of CREATION_PRESET.sheets) {
    it(`${sheet.id}: zones carry Joshua's priority lists`, () => {
      const lists = LISTS[sheet.id];
      expect(lists, 'every Sheet is in the table, even with no lists').toBeDefined();
      for (const side of ['humans', 'demons'] as const) {
        const list = lists[side];
        if (list) expect(written(sheet.id, side), side).toBe(sorted(list));
        else expect(sheetConfig(sheet.id).zones[side].every((zone) => zone.tier === undefined), side).toBe(true);
      }
    });
  }
});

describe('every Creation Sheet', () => {
  for (const sheet of CREATION_PRESET.sheets) {
    const sheetConfig = sheet.config as CreationSheetConfig;
    const cells = Object.values(sheetConfig.arrangement).flatMap((pair) => [pair.o, pair.x]);

    it(`${sheet.id}: one cell for each side in every pair`, () => {
      for (const pair of Object.values(sheetConfig.arrangement)) expect(pair.o.side).not.toBe(pair.x.side);
    });

    it(`${sheet.id}: the Family's spread of cells and twelve zones a side`, () => {
      for (const side of ['humans', 'demons'] as const) {
        const counts = cells.filter((cell) => cell.side === side).map((cell) => cell.count).sort((a, b) => a - b);
        expect(counts, side).toEqual(CELL_COUNTS_PER_SIDE);
        expect(sheetConfig.zones[side], side).toHaveLength(ZONES_PER_SIDE);
      }
    });
  }
});

describe('creationEngine', () => {
  it('does not close a round before all 4 flips land', () => {
    const outcome = playRound(creationEngine.initNight(config, noShuffle), [T, T, T]);
    expect(outcome.roundClosed).toBe(false);
    expect(outcome.state.currentRound.flips).toHaveLength(3);
    expect(outcome.state.lastRound).toBeNull();
  });

  it("fills the scoring side's OWN zones, one per symbol", () => {
    const start = creationEngine.initNight(config, noShuffle);

    const lock = playRound(start, ONE_LOCK);
    expect(lock.roundWinner).toBe('humans');
    expect(lock.state.filled).toEqual({ humans: [0], demons: [] });

    const bolts = playRound(start, THREE_BOLTS);
    expect(bolts.roundWinner).toBe('demons');
    expect(bolts.state.filled).toEqual({ humans: [], demons: [0, 1, 2] });
  });

  it('reports exactly what the round filled, for the pause to draw', () => {
    const start = creationEngine.initNight(config, noShuffle);
    const first = playRound(start, TWO_LOCKS);
    expect(first.state.lastRound).toEqual({ side: 'humans', zones: [0, 1] });

    const second = playRound(creationEngine.startNextRound(first.state), THREE_LOCKS);
    // Only this round's three, not the two already there.
    expect(second.state.lastRound).toEqual({ side: 'humans', zones: [2, 3, 4] });
    expect(second.state.filled.humans).toEqual([0, 1, 2, 3, 4]);
  });

  it('asks for one beat of pause per zone filled', () => {
    const start = creationEngine.initNight(config, noShuffle);
    expect(playRound(start, ONE_BOLT).pauseScale).toBe(1);
    expect(playRound(start, TWO_BOLTS).pauseScale).toBe(2);
    expect(playRound(start, THREE_LOCKS).pauseScale).toBe(3);
  });

  it("follows the Night's own fill order rather than index order", () => {
    const start = creationEngine.initNight(config, reversed);
    expect(start.fillOrder.humans).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
    expect(playRound(start, THREE_LOCKS).state.filled.humans).toEqual([11, 10, 9]);
  });

  it('fills lower tiers first, shuffling only inside a tier', () => {
    // A creature that grows outward: four core zones, then four, then the
    // tips. The shuffle reverses each group, and must not mix them.
    const tiered: CreationSheetConfig = {
      ...config,
      zones: {
        humans: config.zones.humans,
        demons: [2, 0, 1, 0, 2, 1, 0, 1, 2, 0, 1, 2].map((tier) => ({ tier })),
      },
    };
    const start = creationEngine.initNight(tiered, reversed);
    expect(start.fillOrder.demons).toEqual([9, 6, 3, 1, 10, 7, 5, 2, 11, 8, 4, 0]);
    // Untiered zones are all in the first tier, so the whole side is one
    // shuffled group.
    expect(start.fillOrder.humans).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
  });

  it('clears the last round when the next one begins, and keeps what was filled', () => {
    const closed = playRound(creationEngine.initNight(config, noShuffle), TWO_BOLTS);
    const next = creationEngine.startNextRound(closed.state);
    expect(next.lastRound).toBeNull();
    expect(next.currentRound).toEqual({ roundIndex: 1, flips: [] });
    expect(next.filled.demons).toEqual([0, 1]);
  });

  it('wins the Night for the first side to fill all twelve', () => {
    const start = creationEngine.initNight(config, noShuffle);
    // 3 + 3 + 3 = 9, not there yet.
    const nine = playRounds(start, [THREE_LOCKS, THREE_LOCKS, THREE_LOCKS]);
    expect(nine.nightWinner).toBeNull();
    const twelve = playRound(creationEngine.startNextRound(nine.state), THREE_LOCKS);
    expect(twelve.nightWinner).toBe('humans');
    expect(twelve.state.filled.humans).toHaveLength(12);
  });

  it('simply completes the shape when a cell is worth more than is left', () => {
    // Joshua's ruling: the surplus is dropped and the Night is won.
    const start = creationEngine.initNight(config, noShuffle);
    const eleven = playRounds(start, [THREE_BOLTS, THREE_BOLTS, THREE_BOLTS, TWO_BOLTS]);
    expect(eleven.state.filled.demons).toHaveLength(11);
    expect(eleven.nightWinner).toBeNull();

    const last = playRound(creationEngine.startNextRound(eleven.state), THREE_BOLTS);
    expect(last.nightWinner).toBe('demons');
    expect(last.state.filled.demons).toHaveLength(12);
    expect(new Set(last.state.filled.demons).size).toBe(12);
    // The pause draws the one zone that was actually filled, not three.
    expect(last.state.lastRound).toEqual({ side: 'demons', zones: [11] });
    expect(last.pauseScale).toBe(1);
  });

  it("never lets one side's round touch the other's shape", () => {
    const start = creationEngine.initNight(config, noShuffle);
    const outcome = playRounds(start, [THREE_LOCKS, TWO_BOLTS, ONE_LOCK, THREE_BOLTS]);
    expect(outcome.state.filled.humans).toEqual([0, 1, 2, 3]);
    expect(outcome.state.filled.demons).toEqual([0, 1, 2, 3, 4]);
  });

  it('always ends, with exactly one winner, whatever the coin does', () => {
    // Every cell fills at least one zone for somebody, so 23 rounds is the
    // most a Night can run: eleven each, then one more.
    let seed = 12345;
    const coin = (): CoinFace => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return seed & 0x10000 ? H : T;
    };
    for (let night = 0; night < 200; night++) {
      let state = creationEngine.initNight(config, noShuffle);
      let winner: Side | null = null;
      let rounds = 0;
      while (!winner) {
        const outcome = playRound(state, [coin(), coin(), coin(), coin()]);
        rounds += 1;
        winner = outcome.nightWinner;
        if (!winner) state = creationEngine.startNextRound(outcome.state);
        else {
          const loser = winner === 'humans' ? 'demons' : 'humans';
          expect(outcome.state.filled[winner]).toHaveLength(12);
          expect(outcome.state.filled[loser].length).toBeLessThan(12);
        }
      }
      expect(rounds).toBeLessThanOrEqual(23);
    }
  });
});
