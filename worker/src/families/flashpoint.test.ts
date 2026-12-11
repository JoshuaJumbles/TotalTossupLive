import { describe, expect, it } from 'vitest';
import type { CoinFace, FlashpointNightState, FlashpointSheetConfig } from '@total-tossup-live/shared';
import { lockBoxIndexFor } from '@total-tossup-live/shared';
import { assertFlashpointSheet, flashpointEngine } from './flashpoint';
import { FLASHPOINT_PRESET } from '../presets';

function sheetConfig(id: string): FlashpointSheetConfig {
  const sheet = FLASHPOINT_PRESET.sheets.find((s) => s.id === id);
  if (!sheet) throw new Error(`No Flashpoint Sheet with id "${id}"`);
  return sheet.config as FlashpointSheetConfig;
}

const config = sheetConfig('armwrestle');

/** The four flips that land on a cell: the first three spell the pair
 * (heads = 1, most significant first), the fourth picks its half. */
function landOn(pairIndex: number, half: 'o' | 'x'): CoinFace[] {
  const bit = (on: boolean): CoinFace => (on ? 'heads' : 'tails');
  return [bit((pairIndex & 4) !== 0), bit((pairIndex & 2) !== 0), bit((pairIndex & 1) !== 0), bit(half === 'x')];
}

// Arm Wrestle's cells by name, off Joshua's page.
const HAND_3 = landOn(0, 'o'); // OOO, open
const HAND_1 = landOn(1, 'o'); // OOX, open
const FLAME_2 = landOn(0, 'x'); // OOO, open
const HAND_7_LEFT_BOX = landOn(4, 'x'); // XOO, humans' box 1
const HAND_5_LEFT_BOX = landOn(2, 'x'); // OXO, humans' box 1
const HAND_7_RIGHT_BOX = landOn(7, 'x'); // XXX, humans' box 3
const FLAME_6_LEFT_BOX = landOn(6, 'o'); // XXO, demons' box 0
const FLAME_6_LEFT_BOX_LOWER = landOn(4, 'o'); // XOO, demons' box 0

function playRound(state: FlashpointNightState, faces: CoinFace[], sheet = config) {
  let current = state;
  let last: ReturnType<typeof flashpointEngine.applyFlip> | undefined;
  for (const face of faces) {
    last = flashpointEngine.applyFlip(current, sheet, face);
    current = last.state;
    if (last.roundClosed) break;
  }
  return last!;
}

/** Plays rounds back to back, resetting between them the way the
 * coordinator's round_resolved pause does. */
function playRounds(state: FlashpointNightState, sequences: CoinFace[][], sheet = config) {
  let current = state;
  let last: ReturnType<typeof flashpointEngine.applyFlip> | undefined;
  for (const faces of sequences) {
    last = playRound(current, faces, sheet);
    if (last.nightWinner) break;
    current = flashpointEngine.startNextRound(last.state);
  }
  return last!;
}

const start = () => flashpointEngine.initNight(config, (n) => Array.from({ length: n }, (_, i) => i));

describe('Arm Wrestle', () => {
  it("matches the grid on Joshua's page, row by row, locks and all", () => {
    const read = (index: number) => {
      const pair = config.arrangement[index];
      const show = (half: 'o' | 'x') => {
        const cell = pair[half];
        const locked = lockBoxIndexFor(config.lockBoxes, index, half) !== -1;
        return `${cell.side === 'humans' ? 'hand' : 'flame'} ${cell.value}${locked ? ' locked' : ''}`;
      };
      return `${show('o')} | ${show('x')}`;
    };
    expect(read(6)).toBe('flame 6 locked | hand 1'); // XXO
    expect(read(4)).toBe('flame 6 locked | hand 7 locked'); // XOO
    expect(read(2)).toBe('flame 2 | hand 5 locked'); // OXO
    expect(read(0)).toBe('hand 3 | flame 2'); // OOO
    expect(read(7)).toBe('flame 2 | hand 7 locked'); // XXX
    expect(read(5)).toBe('flame 6 locked | hand 5 locked'); // XOX
    expect(read(3)).toBe('flame 6 locked | hand 3'); // OXX
    expect(read(1)).toBe('hand 1 | flame 2'); // OOX
  });

  it('has four lock boxes, two a side, each around a 12', () => {
    const boxes = config.lockBoxes.map((box) => {
      const cells = box.cells.map((cell) => config.arrangement[cell.pairIndex][cell.half]);
      return `${cells[0].side} ${cells.map((cell) => cell.value).join('+')}`;
    });
    expect(boxes).toEqual(['demons 6+6', 'humans 7+5', 'demons 6+6', 'humans 7+5']);
  });

  it("gives each side its own hand, on a bar of twelve", () => {
    expect(config.icons).toEqual({ humans: 'humanhand', demons: 'demonhand' });
    expect(config.barLength).toBe(12);
  });
});

describe('Joust', () => {
  const joust = sheetConfig('joust');

  it("matches the grid on Joshua's page, row by row, locks and all", () => {
    const read = (index: number) => {
      const pair = joust.arrangement[index];
      const show = (half: 'o' | 'x') => {
        const cell = pair[half];
        const locked = lockBoxIndexFor(joust.lockBoxes, index, half) !== -1;
        return `${cell.side === 'humans' ? 'lance' : 'mace'} ${cell.value}${locked ? ' locked' : ''}`;
      };
      return `${show('o')} | ${show('x')}`;
    };
    expect(read(6)).toBe('mace 2 | lance 7 locked'); // XXO
    expect(read(4)).toBe('mace 2 | lance 5 locked'); // XOO
    expect(read(2)).toBe('lance 5 locked | mace 2'); // OXO
    expect(read(0)).toBe('lance 7 locked | mace 2'); // OOO
    expect(read(7)).toBe('lance 1 | mace 6 locked'); // XXX
    expect(read(5)).toBe('lance 3 | mace 6 locked'); // XOX
    expect(read(3)).toBe('mace 6 locked | lance 3'); // OXX
    expect(read(1)).toBe('mace 6 locked | lance 1'); // OOX
  });

  it('has four lock boxes, two a side, each around a 12', () => {
    const boxes = joust.lockBoxes.map((box) => {
      const cells = box.cells.map((cell) => joust.arrangement[cell.pairIndex][cell.half]);
      return `${cells[0].side} ${cells.map((cell) => cell.value).join('+')}`;
    });
    expect(boxes).toEqual(['humans 7+5', 'demons 6+6', 'humans 5+7', 'demons 6+6']);
  });

  it('gives the lance to the humans and the mace to the demons, with the humans on the left', () => {
    expect(joust.icons).toEqual({ humans: 'lance', demons: 'mace' });
    expect(joust.leftSide).toBeUndefined();
    expect(joust.barLength).toBe(12);
  });
});

describe('Truck Gunner', () => {
  const truck = sheetConfig('truckgunner');

  it("matches the grid on Joshua's page, row by row, locks and all", () => {
    const read = (index: number) => {
      const pair = truck.arrangement[index];
      const show = (half: 'o' | 'x') => {
        const cell = pair[half];
        const locked = lockBoxIndexFor(truck.lockBoxes, index, half) !== -1;
        return `${cell.side === 'humans' ? 'gun' : 'demon'} ${cell.value}${locked ? ' locked' : ''}`;
      };
      return `${show('o')} | ${show('x')}`;
    };
    expect(read(6)).toBe('gun 1 | demon 6 locked'); // XXO
    expect(read(4)).toBe('gun 3 | demon 6 locked'); // XOO
    expect(read(2)).toBe('gun 7 locked | demon 2'); // OXO
    expect(read(0)).toBe('gun 5 locked | demon 2'); // OOO
    expect(read(7)).toBe('demon 6 locked | gun 3'); // XXX
    expect(read(5)).toBe('demon 6 locked | gun 1'); // XOX
    expect(read(3)).toBe('demon 2 | gun 5 locked'); // OXX
    expect(read(1)).toBe('demon 2 | gun 7 locked'); // OOX
  });

  it('has four lock boxes, two a side, each around a 12', () => {
    const boxes = truck.lockBoxes.map((box) => {
      const cells = box.cells.map((cell) => truck.arrangement[cell.pairIndex][cell.half]);
      return `${cells[0].side} ${cells.map((cell) => cell.value).join('+')}`;
    });
    expect(boxes).toEqual(['demons 6+6', 'demons 6+6', 'humans 7+5', 'humans 5+7']);
  });

  it('gives the gun to the humans and the demon head to the demons, with the humans on the left', () => {
    expect(truck.icons).toEqual({ humans: 'gun', demons: 'demon' });
    expect(truck.leftSide).toBeUndefined();
    expect(truck.barLength).toBe(12);
  });
});

describe('Escape', () => {
  const escape = sheetConfig('escape');

  it("matches the grid on Joshua's page, row by row, locks and all", () => {
    const read = (index: number) => {
      const pair = escape.arrangement[index];
      const show = (half: 'o' | 'x') => {
        const cell = pair[half];
        const locked = lockBoxIndexFor(escape.lockBoxes, index, half) !== -1;
        return `${cell.side === 'humans' ? 'claw' : 'tooth'} ${cell.value}${locked ? ' locked' : ''}`;
      };
      return `${show('o')} | ${show('x')}`;
    };
    expect(read(6)).toBe('tooth 6 locked | claw 3'); // XXO
    expect(read(4)).toBe('tooth 6 locked | claw 1'); // XOO
    expect(read(2)).toBe('tooth 6 locked | claw 3'); // OXO
    expect(read(0)).toBe('tooth 6 locked | claw 1'); // OOO
    expect(read(7)).toBe('tooth 2 | claw 5 locked'); // XXX
    expect(read(5)).toBe('tooth 2 | claw 7 locked'); // XOX
    expect(read(3)).toBe('tooth 2 | claw 7 locked'); // OXX
    expect(read(1)).toBe('tooth 2 | claw 5 locked'); // OOX
  });

  it('has four lock boxes, two a side, each around a 12', () => {
    const boxes = escape.lockBoxes.map((box) => {
      const cells = box.cells.map((cell) => escape.arrangement[cell.pairIndex][cell.half]);
      return `${cells[0].side} ${cells.map((cell) => cell.value).join('+')}`;
    });
    expect(boxes).toEqual(['demons 6+6', 'humans 5+7', 'demons 6+6', 'humans 7+5']);
  });

  it('gives the claw to the humans and the tooth to the demons, with the humans on the upper bar', () => {
    expect(escape.icons).toEqual({ humans: 'claw', demons: 'tooth' });
    expect(escape.leftSide).toBeUndefined();
    expect(escape.barLength).toBe(12);
  });
});

describe('Flood', () => {
  const flood = sheetConfig('flood');

  it("matches the grid on Joshua's page, row by row, locks and all", () => {
    const read = (index: number) => {
      const pair = flood.arrangement[index];
      const show = (half: 'o' | 'x') => {
        const cell = pair[half];
        const locked = lockBoxIndexFor(flood.lockBoxes, index, half) !== -1;
        return `${cell.side === 'humans' ? 'crown' : 'knife'} ${cell.value}${locked ? ' locked' : ''}`;
      };
      return `${show('o')} | ${show('x')}`;
    };
    expect(read(6)).toBe('crown 7 locked | knife 2'); // XXO
    expect(read(4)).toBe('crown 5 locked | knife 6 locked'); // XOO
    expect(read(2)).toBe('crown 3 | knife 6 locked'); // OXO
    expect(read(0)).toBe('knife 2 | crown 1'); // OOO
    expect(read(7)).toBe('knife 2 | crown 1'); // XXX
    expect(read(5)).toBe('crown 5 locked | knife 2'); // XOX
    expect(read(3)).toBe('crown 7 locked | knife 6 locked'); // OXX
    expect(read(1)).toBe('crown 3 | knife 6 locked'); // OOX
  });

  it('has four lock boxes, two a side, each around a 12', () => {
    const boxes = flood.lockBoxes.map((box) => {
      const cells = box.cells.map((cell) => flood.arrangement[cell.pairIndex][cell.half]);
      return `${cells[0].side} ${cells.map((cell) => cell.value).join('+')}`;
    });
    expect(boxes).toEqual(['humans 7+5', 'demons 6+6', 'humans 5+7', 'demons 6+6']);
  });

  it('gives the crown to the humans and the knife to the demons, with the humans on the upper bar', () => {
    expect(flood.icons).toEqual({ humans: 'crown', demons: 'knife' });
    expect(flood.leftSide).toBeUndefined();
    expect(flood.barLength).toBe(12);
  });
});

describe('flashpointEngine', () => {
  it('does not close a round before all 4 flips land', () => {
    const outcome = playRound(start(), HAND_3.slice(0, 3));
    expect(outcome.roundClosed).toBe(false);
    expect(outcome.state.currentRound.flips).toHaveLength(3);
    expect(outcome.state.lastRound).toBeNull();
  });

  it("marks an open cell's number on that side's own bar", () => {
    const hand = playRound(start(), HAND_3);
    expect(hand.roundClosed).toBe(true);
    expect(hand.roundWinner).toBe('humans');
    expect(hand.state.marked).toEqual({ humans: 3, demons: 0 });
    expect(hand.state.lastRound).toEqual({ side: 'humans', unlocked: null, spaces: [0, 1, 2] });

    const flame = playRound(start(), FLAME_2);
    expect(flame.roundWinner).toBe('demons');
    expect(flame.state.marked).toEqual({ humans: 0, demons: 2 });
  });

  it('opens a lock box the first time a round lands in it, and marks nothing', () => {
    const outcome = playRound(start(), HAND_7_LEFT_BOX);
    expect(outcome.roundClosed).toBe(true);
    expect(outcome.state.marked).toEqual({ humans: 0, demons: 0 });
    expect(outcome.state.unlocked).toEqual([1]);
    expect(outcome.state.lastRound).toEqual({ side: 'humans', unlocked: 1, spaces: [] });
    // Still the box's side's round, and never a Night-winner.
    expect(outcome.roundWinner).toBe('humans');
    expect(outcome.nightWinner).toBeNull();
  });

  it('plays either cell of an opened box as normal from then on', () => {
    const same = playRounds(start(), [HAND_7_LEFT_BOX, HAND_7_LEFT_BOX]);
    expect(same.state.marked.humans).toBe(7);
    expect(same.state.lastRound).toEqual({ side: 'humans', unlocked: null, spaces: [0, 1, 2, 3, 4, 5, 6] });

    // Opened through the 7, then landed on the 5 it shares the box with.
    const other = playRounds(start(), [HAND_7_LEFT_BOX, HAND_5_LEFT_BOX]);
    expect(other.state.marked.humans).toBe(5);
    expect(other.state.unlocked).toEqual([1]);
  });

  it("leaves a side's other box, and the other side's boxes, locked", () => {
    const outcome = playRounds(start(), [HAND_7_LEFT_BOX, HAND_7_RIGHT_BOX, FLAME_6_LEFT_BOX]);
    // Three rounds, three locks crossed off, no bar touched.
    expect(outcome.state.unlocked).toEqual([1, 3, 0]);
    expect(outcome.state.marked).toEqual({ humans: 0, demons: 0 });
  });

  it('runs the two bars as separate races', () => {
    const outcome = playRounds(start(), [HAND_3, FLAME_2, HAND_1, FLAME_2]);
    expect(outcome.state.marked).toEqual({ humans: 4, demons: 4 });
    // The demons' second 2 lands on their own spaces 2 and 3.
    expect(outcome.state.lastRound).toEqual({ side: 'demons', unlocked: null, spaces: [2, 3] });
  });

  it('wins the Night for the first side to fill its bar', () => {
    const outcome = playRounds(start(), [FLAME_6_LEFT_BOX, FLAME_6_LEFT_BOX, FLAME_6_LEFT_BOX_LOWER]);
    expect(outcome.state.marked.demons).toBe(12);
    expect(outcome.nightWinner).toBe('demons');
    expect(outcome.roundWinner).toBe('demons');
  });

  it('fills the bar and no further when a number is bigger than the spaces left', () => {
    // Humans to 10 (7 + 3), then a 7 with two spaces left.
    const outcome = playRounds(start(), [HAND_7_LEFT_BOX, HAND_7_LEFT_BOX, HAND_3, HAND_7_LEFT_BOX]);
    expect(outcome.state.marked.humans).toBe(12);
    expect(outcome.state.lastRound).toEqual({ side: 'humans', unlocked: null, spaces: [10, 11] });
    expect(outcome.nightWinner).toBe('humans');
  });

  it("races to the Sheet's own bar length", () => {
    const longer: FlashpointSheetConfig = { ...config, barLength: 18 };
    const twelve = playRounds(flashpointEngine.initNight(longer, () => []), [FLAME_6_LEFT_BOX, FLAME_6_LEFT_BOX, FLAME_6_LEFT_BOX_LOWER], longer);
    expect(twelve.state.marked.demons).toBe(12);
    expect(twelve.nightWinner).toBeNull();
    const eighteen = playRound(flashpointEngine.startNextRound(twelve.state), FLAME_6_LEFT_BOX, longer);
    expect(eighteen.nightWinner).toBe('demons');
  });

  it('clears the last round when the next one begins, and keeps the bars and the open boxes', () => {
    const closed = playRounds(start(), [HAND_7_LEFT_BOX, HAND_3]);
    const next = flashpointEngine.startNextRound(closed.state);
    expect(next.lastRound).toBeNull();
    expect(next.currentRound).toEqual({ roundIndex: 2, flips: [] });
    expect(next.marked).toEqual({ humans: 3, demons: 0 });
    expect(next.unlocked).toEqual([1]);
  });

  it('stretches the pause a little for each extra mark, not a whole beat', () => {
    expect(playRound(start(), HAND_1).pauseScale).toBe(1);
    expect(playRound(start(), HAND_3).pauseScale).toBe(1.5);
    expect(playRounds(start(), [HAND_7_LEFT_BOX, HAND_7_LEFT_BOX]).pauseScale).toBe(2.5);
    // Paced by what was actually marked, not by the cell's number.
    expect(playRounds(start(), [HAND_7_LEFT_BOX, HAND_7_LEFT_BOX, HAND_3, HAND_7_LEFT_BOX]).pauseScale).toBe(1.25);
    // Crossing off a lock is one beat.
    expect(playRound(start(), HAND_7_LEFT_BOX).pauseScale ?? 1).toBe(1);
  });
});

describe('assertFlashpointSheet', () => {
  const withBoxes = (lockBoxes: FlashpointSheetConfig['lockBoxes']): FlashpointSheetConfig => ({ ...config, lockBoxes });

  it('accepts every Sheet in the preset', () => {
    for (const sheet of FLASHPOINT_PRESET.sheets) {
      expect(() => assertFlashpointSheet(sheet.id, sheet.config as FlashpointSheetConfig)).not.toThrow();
    }
  });

  it('refuses a pair that gives both cells to one side', () => {
    const broken: FlashpointSheetConfig = {
      ...config,
      arrangement: { ...config.arrangement, 0: { o: { side: 'humans', value: 3 }, x: { side: 'humans', value: 2 } } },
    };
    expect(() => assertFlashpointSheet('broken', broken)).toThrow('gives both cells of pair 0 to humans');
  });

  it('refuses a lock box whose cells are not one above the other', () => {
    // Side by side in one row.
    expect(() => assertFlashpointSheet('broken', withBoxes([{ cells: [{ pairIndex: 6, half: 'o' }, { pairIndex: 6, half: 'x' }] }]))).toThrow('not one above the other');
    // Same half, but two rows apart (pairs 6 and 2 have 4 between them).
    expect(() => assertFlashpointSheet('broken', withBoxes([{ cells: [{ pairIndex: 6, half: 'o' }, { pairIndex: 2, half: 'o' }] }]))).toThrow('not one above the other');
  });

  it('refuses a lock box holding one cell of each side', () => {
    // 2.o is the demons' 2 and 0.o the humans' 3: stacked, but not a side's.
    expect(() => assertFlashpointSheet('broken', withBoxes([{ cells: [{ pairIndex: 2, half: 'o' }, { pairIndex: 0, half: 'o' }] }]))).toThrow('holding one cell of each side');
  });

  it('refuses a cell in two lock boxes', () => {
    const boxes = [
      { cells: [{ pairIndex: 6, half: 'o' }, { pairIndex: 4, half: 'o' }] },
      { cells: [{ pairIndex: 4, half: 'o' }, { pairIndex: 2, half: 'o' }] },
    ] satisfies FlashpointSheetConfig['lockBoxes'];
    expect(() => assertFlashpointSheet('broken', withBoxes(boxes))).toThrow('cell 4o in more than one lock box');
  });

  it('refuses a bar with no spaces', () => {
    expect(() => assertFlashpointSheet('broken', { ...config, barLength: 0 })).toThrow('has a bar of 0 spaces');
  });
});
