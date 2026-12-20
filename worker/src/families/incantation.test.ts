import { describe, expect, it } from 'vitest';
import type { CoinFace, IncantationNightState, IncantationSheetConfig } from '@total-tossup-live/shared';
import { PHASE_DURATIONS_MS, resolveIncantationRound } from '@total-tossup-live/shared';
import { agrees, exactBalance, POSITION_KEYS, sampleBalance } from '../balance';
import { incantationEngine } from './incantation';

const H: CoinFace = 'heads';
const T: CoinFace = 'tails';

const config: IncantationSheetConfig = { familyId: 'incantation' };
const inOrder = (n: number) => Array.from({ length: n }, (_, i) => i);
const start = () => incantationEngine.initNight(config, inOrder);

function playRound(state: IncantationNightState, faces: CoinFace[]) {
  let current = state;
  let last: ReturnType<typeof incantationEngine.applyFlip> | undefined;
  faces.forEach((face, i) => {
    last = incantationEngine.applyFlip(current, config, face);
    current = last.state;
    // Every sequence below is exactly one round long.
    expect(last.roundClosed).toBe(i === faces.length - 1);
  });
  return last!;
}

describe('resolveIncantationRound', () => {
  it('gives a matched pair to the humans and a mixed one to the demons, whichever faces they are', () => {
    expect(resolveIncantationRound([H, H]).pairs).toEqual(['humans']);
    expect(resolveIncantationRound([T, T]).pairs).toEqual(['humans']);
    expect(resolveIncantationRound([H, T]).pairs).toEqual(['demons']);
    expect(resolveIncantationRound([T, H]).pairs).toEqual(['demons']);
  });

  it('says nothing about a pair with one flip down', () => {
    expect(resolveIncantationRound([])).toEqual({ pairs: [], winner: null });
    expect(resolveIncantationRound([H])).toEqual({ pairs: [], winner: null });
    expect(resolveIncantationRound([H, H, T])).toEqual({ pairs: ['humans'], winner: null });
  });

  it('never compares across two pairs', () => {
    // The middle two match, but they belong to different pairs.
    expect(resolveIncantationRound([H, T, T, H])).toEqual({ pairs: ['demons', 'demons'], winner: 'demons' });
  });

  it('is won by two pairs out of three', () => {
    expect(resolveIncantationRound([H, H, T, T]).winner).toBe('humans');
    expect(resolveIncantationRound([H, H, H, T]).winner).toBeNull();
    expect(resolveIncantationRound([H, H, H, T, T, T]).winner).toBe('humans');
    expect(resolveIncantationRound([H, H, H, T, T, H]).winner).toBe('demons');
  });
});

describe('incantationEngine', () => {
  it('fills the winner the next of its own zones', () => {
    const first = playRound(start(), [T, T, H, H]);
    expect(first.roundWinner).toBe('humans');
    expect(first.state.filled).toEqual({ humans: 1, demons: 0 });
    expect(first.state.lastRound).toEqual({ side: 'humans', zone: 0 });
    expect(first.nightWinner).toBeNull();

    const second = playRound(incantationEngine.startNextRound(first.state), [T, T, H, T, H, H]);
    expect(second.state.filled).toEqual({ humans: 2, demons: 0 });
    expect(second.state.lastRound).toEqual({ side: 'humans', zone: 1 });
  });

  it('gives the round to the pairs, not to the last face', () => {
    const result = playRound(start(), [H, T, T, H]);
    expect(result.flipWinner).toBe('humans');
    expect(result.roundWinner).toBe('demons');
  });

  it('is won by the sixth zone', () => {
    const result = playRound({ ...start(), filled: { humans: 5, demons: 5 } }, [H, T, H, T]);
    expect(result.nightWinner).toBe('demons');
    expect(result.state.filled).toEqual({ humans: 5, demons: 6 });
    expect(result.state.lastRound).toEqual({ side: 'demons', zone: 5 });
  });

  it('clears the round but keeps the zones for the next one', () => {
    const next = incantationEngine.startNextRound(playRound(start(), [H, H, H, H]).state);
    expect(next.currentRound).toEqual({ roundIndex: 1, flips: [] });
    expect(next.filled).toEqual({ humans: 1, demons: 0 });
    expect(next.lastRound).toBeNull();
  });

  it('gives the marking five seconds', () => {
    const { pauseScale } = playRound(start(), [H, H, H, H]);
    expect(PHASE_DURATIONS_MS.round_resolved * pauseScale!).toBeCloseTo(5_000);
  });

  it('is exactly even, over about 9.3 rounds', () => {
    const exact = exactBalance(incantationEngine, config, POSITION_KEYS.incantation);
    expect(exact.humans).toBeCloseTo(0.5, 12);
    expect(exact.rounds).toBeCloseTo(9.29, 2);
    const sheet = { id: 'test', familyId: 'incantation', name: 'test', style: 'simple' as const, config };
    expect(agrees({ sheet, exact, sampled: sampleBalance(incantationEngine, config) })).toBe(true);
  });
});
