import { describe, expect, it } from 'vitest';
import type { CoinFace, MazeNightState, MazeSheetConfig } from '@total-tossup-live/shared';
import { resolveMazeRound } from '@total-tossup-live/shared';
import { agrees, exactBalance, POSITION_KEYS, sampleBalance } from '../balance';
import { MAZE_PRESET } from '../presets';
import { assertMazeSheet, mazeEngine } from './maze';

const H: CoinFace = 'heads';
const T: CoinFace = 'tails';

/** Both sides in the maze, the wizard race's shape and its target. */
const race: MazeSheetConfig = {
  familyId: 'maze',
  target: 11,
  progress: { humans: { kind: 'maze' }, demons: { kind: 'maze' } },
};

/** Demons run, humans cross off twelve marks in two tiers of six. */
const defense: MazeSheetConfig = {
  familyId: 'maze',
  target: 12,
  progress: {
    humans: { kind: 'marks', zones: Array.from({ length: 12 }, (_, i) => ({ tier: i % 2 })) },
    demons: { kind: 'maze' },
  },
};

const noShuffle = (n: number) => Array.from({ length: n }, (_, i) => i);
const reversed = (n: number) => Array.from({ length: n }, (_, i) => n - 1 - i);

function playRound(state: MazeNightState, faces: CoinFace[], config = race) {
  let current = state;
  let last: ReturnType<typeof mazeEngine.applyFlip> | undefined;
  faces.forEach((face, i) => {
    last = mazeEngine.applyFlip(current, config, face);
    current = last.state;
    // Every sequence below is exactly one round long.
    expect(last.roundClosed).toBe(i === faces.length - 1);
  });
  return last!;
}

const withPoints = (humans: number, demons: number, config = race): MazeNightState => ({
  ...mazeEngine.initNight(config, noShuffle),
  points: { humans, demons },
});

describe('resolveMazeRound', () => {
  it('is undecided until a side has three', () => {
    expect(resolveMazeRound([])).toBeNull();
    expect(resolveMazeRound([H, H])).toBeNull();
    expect(resolveMazeRound([H, H, T, T])).toBeNull();
  });

  it.each([
    [[H, H, T, H]],
    [[H, T, H, H]],
    [[T, H, H, T, H]],
    [[H, T, T, H, H]],
    [[T, H, T, H, H]],
  ])('%j is a 1-pointer', (faces) => {
    expect(resolveMazeRound(faces)).toEqual({ face: H, points: 1, closed: true });
  });

  it.each([[[H, H, H]], [[T, H, H, H]], [[T, T, H, H, H]]])('%j is three in a row, and waits on a bonus', (faces) => {
    expect(resolveMazeRound(faces)).toEqual({ face: H, points: 2, closed: false });
    expect(resolveMazeRound([...faces, T])).toEqual({ face: H, points: 2, closed: true });
    expect(resolveMazeRound([...faces, H])).toEqual({ face: H, points: 3, closed: true });
  });
});

describe('mazeEngine', () => {
  it('moves the side that won the round', () => {
    const start = mazeEngine.initNight(race, noShuffle);
    const result = playRound(start, [T, H, T, H, T]);
    expect(result.roundWinner).toBe('demons');
    expect(result.state.points).toEqual({ humans: 0, demons: 1 });
    expect(result.state.lastRound).toEqual({ side: 'demons', from: 0, gained: 1 });
    expect(result.nightWinner).toBeNull();
  });

  it('gives a missed bonus round to the side that earned it, not the last flip', () => {
    const result = playRound(withPoints(4, 0), [H, H, H, T]);
    expect(result.flipWinner).toBe('demons');
    expect(result.roundWinner).toBe('humans');
    expect(result.state.lastRound).toEqual({ side: 'humans', from: 4, gained: 2 });
    expect(result.pauseScale).toBe(1.5);
  });

  it('wins at the target and drops points past it', () => {
    const result = playRound(withPoints(10, 10), [T, T, T, T]);
    expect(result.nightWinner).toBe('demons');
    expect(result.state.points).toEqual({ humans: 10, demons: 11 });
    expect(result.state.lastRound).toEqual({ side: 'demons', from: 10, gained: 1 });
  });

  it('clears the round but keeps the points for the next one', () => {
    const { state } = playRound(mazeEngine.initNight(race, noShuffle), [H, H, H, H]);
    const next = mazeEngine.startNextRound(state);
    expect(next.currentRound).toEqual({ roundIndex: 1, flips: [] });
    expect(next.points).toEqual({ humans: 3, demons: 0 });
    expect(next.lastRound).toBeNull();
  });

  it('orders marks by tier, shuffled within one, and none for a side in the maze', () => {
    const { markOrder } = mazeEngine.initNight(defense, reversed);
    expect(markOrder.humans).toEqual([10, 8, 6, 4, 2, 0, 11, 9, 7, 5, 3, 1]);
    expect(markOrder.demons).toEqual([]);
  });

  it.each([
    ['race', race],
    ['defense', defense],
  ])('is exactly even as a %s', (_name, config) => {
    const exact = exactBalance(mazeEngine, config, POSITION_KEYS.maze);
    expect(exact.humans).toBeCloseTo(0.5, 12);
    const sheet = { id: 'test', familyId: 'maze', name: 'test', style: 'simple' as const, config };
    expect(agrees({ sheet, exact, sampled: sampleBalance(mazeEngine, config) })).toBe(true);
  });

  it('takes about 11.7 rounds to reach twelve', () => {
    expect(exactBalance(mazeEngine, defense, POSITION_KEYS.maze).rounds).toBeCloseTo(11.7, 1);
  });
});

describe('assertMazeSheet', () => {
  it('accepts both kinds of Sheet', () => {
    expect(() => assertMazeSheet('race', race)).not.toThrow();
    expect(() => assertMazeSheet('defense', defense)).not.toThrow();
  });

  it('rejects a Sheet that cannot be played or drawn', () => {
    expect(() => assertMazeSheet('x', { ...race, target: 0 })).toThrow(/target/);
    expect(() => assertMazeSheet('x', { ...defense, target: 11 })).toThrow(/12 marks for 11 points/);
    const marks = defense.progress.humans;
    expect(() => assertMazeSheet('x', { ...defense, progress: { humans: marks, demons: marks } })).toThrow(/nobody/);
  });
});

describe('Firestorm', () => {
  const config = MAZE_PRESET.sheets.find((sheet) => sheet.id === 'firestorm')!.config as MazeSheetConfig;

  it('has the demons run a twelve-point maze while the humans put out three fires', () => {
    expect(config.target).toBe(12);
    expect(config.progress.demons).toEqual({ kind: 'maze' });
  });

  it('wounds every fire three times before putting any out', () => {
    const { markOrder } = mazeEngine.initNight(config, reversed);
    expect(markOrder.humans).toEqual([8, 7, 6, 5, 4, 3, 2, 1, 0, 11, 10, 9]);
  });
});

describe('Claw Boss', () => {
  const config = MAZE_PRESET.sheets.find((sheet) => sheet.id === 'clawboss')!.config as MazeSheetConfig;

  it('has the humans run a twelve-point maze while the demons take out four fighters', () => {
    expect(config.target).toBe(12);
    expect(config.progress.humans).toEqual({ kind: 'maze' });
    expect(() => assertMazeSheet('clawboss', config)).not.toThrow();
  });

  it('wounds every fighter twice before taking any out', () => {
    const { markOrder } = mazeEngine.initNight(config, reversed);
    expect(markOrder.demons).toEqual([7, 6, 5, 4, 3, 2, 1, 0, 11, 10, 9, 8]);
    expect(markOrder.humans).toEqual([]);
  });
});

describe.each(['magicspiral', 'prisonescape', 'carchase'])('%s', (id) => {
  it('has both sides run the maze, for the same eleven points', () => {
    const config = MAZE_PRESET.sheets.find((sheet) => sheet.id === id)!.config as MazeSheetConfig;
    expect(config.target).toBe(11);
    expect(config.progress).toEqual({ humans: { kind: 'maze' }, demons: { kind: 'maze' } });
    expect(mazeEngine.initNight(config, reversed).markOrder).toEqual({ humans: [], demons: [] });
  });
});
