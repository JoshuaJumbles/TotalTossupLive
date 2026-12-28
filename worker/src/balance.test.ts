import { describe, expect, it } from 'vitest';
import type { CoinFace, Side, SheetConfig } from '@total-tossup-live/shared';
import type { FamilyEngine } from './families/types';
import { MAX_LEAN_POINTS, agrees, allSheets, exactBalance, leanPoints, sampleBalance, sheetBalance } from './balance';

/**
 * A race small enough to work out by hand: one flip a round, heads is a
 * point for humans and tails a point for demons, each side with its own
 * target. `idleEvery` makes some rounds do nothing at all, the way
 * Trifecta's tile does before anything is lit.
 */
interface RaceConfig {
  familyId: 'race';
  humans: number;
  demons: number;
  /** Flips per round. With 2, a round only scores when both flips match,
   * so half of all rounds change nothing. */
  flips: 1 | 2;
}
interface RaceState {
  points: Record<Side, number>;
  flips: CoinFace[];
}

const raceEngine: FamilyEngine<RaceState, RaceConfig & SheetConfig> = {
  initNight: () => ({ points: { humans: 0, demons: 0 }, flips: [] }),
  applyFlip(state, config, face) {
    const flips = [...state.flips, face];
    const flipWinner: Side = face === 'heads' ? 'humans' : 'demons';
    if (flips.length < config.flips) {
      return { state: { ...state, flips }, flipWinner, roundClosed: false, roundWinner: null, nightWinner: null };
    }
    const scores = flips.every((f) => f === face);
    const points = scores ? { ...state.points, [flipWinner]: state.points[flipWinner] + 1 } : state.points;
    return {
      state: { points, flips },
      flipWinner,
      roundClosed: true,
      roundWinner: flipWinner,
      nightWinner: points[flipWinner] >= config[flipWinner] ? flipWinner : null,
    };
  },
  startNextRound: (state) => ({ ...state, flips: [] }),
};
const raceKey = (state: RaceState) => `${state.points.humans},${state.points.demons}`;
const race = (humans: number, demons: number, flips: 1 | 2 = 1) =>
  ({ familyId: 'race', humans, demons, flips }) as unknown as RaceConfig & SheetConfig;

describe('exactBalance', () => {
  it('finds an even race even', () => {
    const result = exactBalance(raceEngine, race(2, 2), raceKey);
    expect(result.humans).toBeCloseTo(0.5, 12);
    // Over in 2 rounds half the time, 3 the other half.
    expect(result.rounds).toBeCloseTo(2.5, 12);
  });

  it('finds the lean in an uneven one', () => {
    // Humans need one point, demons two: demons only win on tails-tails.
    const result = exactBalance(raceEngine, race(1, 2), raceKey);
    expect(result.humans).toBeCloseTo(0.75, 12);
    expect(result.rounds).toBeCloseTo(1.5, 12);
  });

  it('counts rounds that change nothing without following them forever', () => {
    // Same race, but half of all rounds score nothing: the odds are
    // untouched and the Night takes twice as long.
    const result = exactBalance(raceEngine, race(1, 2, 2), raceKey);
    expect(result.humans).toBeCloseTo(0.75, 12);
    expect(result.rounds).toBeCloseTo(3, 12);
  });

  it('refuses a position key that makes a Night look endless', () => {
    expect(() => exactBalance(raceEngine, race(2, 2), () => 'same')).toThrow(/never change/);
  });
});

describe('sampleBalance', () => {
  it('lands on the exact answer, and the same one every run', () => {
    const first = sampleBalance(raceEngine, race(1, 2), 20_000);
    expect(first.humans).toBeCloseTo(0.75, 1);
    expect(first.rounds).toBeCloseTo(1.5, 1);
    expect(first.rounds95).toBe(2);
    expect(sampleBalance(raceEngine, race(1, 2), 20_000)).toEqual(first);
  });
});

describe('every Sheet', () => {
  const sheets = allSheets();

  it('is found, across every Family', () => {
    expect(new Set(sheets.map((sheet) => sheet.familyId))).toEqual(
      new Set(['bestof', 'teamwork', 'trifecta', 'rpf', 'creation', 'flashpoint', 'maze', 'incantation', 'moshpit']),
    );
    expect(new Set(sheets.map((sheet) => sheet.id)).size).toBe(sheets.length);
  });

  // The exact figure is only as good as its position key, so each Sheet's
  // sampled Nights have to bear it out; then the Sheet itself has to be
  // inside the accepted lean. A failure on the first is a bug in
  // balance.ts. A failure on the second is a design decision: rebalance
  // the Sheet, or raise MAX_LEAN_POINTS on purpose.
  it.each(sheets.map((sheet) => [sheet.id, sheet] as const))('%s is within the accepted lean', (_id, sheet) => {
    const balance = sheetBalance(sheet);
    expect(agrees(balance)).toBe(true);
    expect(leanPoints(balance.exact.humans)).toBeLessThanOrEqual(MAX_LEAN_POINTS);
  });
});
