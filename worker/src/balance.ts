/**
 * How fair each Sheet is: the chance each side wins a Night, and how many
 * rounds a Night takes, worked out by playing the real engines.
 *
 * This exists because "abstractly balanced" and "balanced in play" turned
 * out to be different things -- a Sheet can give both sides the same
 * number of cells and still lean several points one way, because of what
 * those cells do once a Night is under way. The only way to know is to
 * play it out, so this plays it out.
 *
 * Two methods, on purpose:
 *
 *  - exactBalance() walks every position a Night can reach, weighting
 *    each coin flip at one half. No sampling, so no noise: the answer is
 *    the real probability, and a one-point change in a target shows up as
 *    exactly the difference it makes.
 *  - sampleBalance() just plays a lot of Nights with random flips.
 *
 * The exact walk depends on POSITION_KEYS saying which positions play out
 * identically from here on, and a wrong key gives a confident wrong
 * answer. The sampled run needs no such knowledge, so it is the check on
 * the exact one -- see agrees(). Both go through engineFor(), the same
 * lookup a live channel uses, so the numbers describe what is deployed.
 *
 *   npm run balance
 */

import type { CoinFace, Sheet, SheetConfig } from '@total-tossup-live/shared';
import { moshpitSquares } from '@total-tossup-live/shared';
import { engineFor } from './families/registry';
import type { FamilyEngine } from './families/types';
import { channelDirectory, presetFor } from './presets';

/**
 * The most either side may be favoured on any Sheet, in percentage points
 * away from an even 50 -- 5 means no side wins more than 55% of Nights.
 * Some lean is accepted (Joshua's call); this is the line past which a
 * Sheet should be looked at rather than shipped, and balance.test.ts
 * holds every Sheet to it.
 */
export const MAX_LEAN_POINTS = 5;

/** Nights played per Sheet for the sampled cross-check. Enough that a
 * wrong position key shows, few enough that the whole table is quick. */
export const SAMPLE_NIGHTS = 20_000;

/**
 * Everything about a Night's state that affects how the rest of it plays,
 * and nothing else, as a string. Two states with the same key must have
 * identical futures: the exact walk only works each key out once.
 *
 * Mostly this means counts rather than lists -- which nine targets are
 * down, or which zones are filled, changes the picture but not the odds.
 * A new Family needs an entry here; agrees() is what catches a key that
 * leaves something out. A key is handed the Sheet's config too, for a
 * Family whose state only means something read against it.
 */
export const POSITION_KEYS: Record<string, (state: any, config: any) => string> = {
  bestof: (s) => `${s.roundPoints.humans},${s.roundPoints.demons}`,
  teamwork: (s) =>
    [s.humans.action, s.humans.defense, s.demons.action, s.demons.defense].map((marks) => marks.length).join(','),
  trifecta: (s) => `${s.destroyed.humans.length},${s.destroyed.demons.length},${[...s.activated].sort().join('+')}`,
  rpf: (s) => `${s.damage.humans.join(',')}|${s.damage.demons.join(',')}`,
  creation: (s) => `${s.filled.humans.length},${s.filled.demons.length}`,
  flashpoint: (s) => `${s.marked.humans},${s.marked.demons},${[...s.unlocked].sort().join('+')}`,
  maze: (s) => `${s.points.humans},${s.points.demons}`,
  incantation: (s) => `${s.filled.humans},${s.filled.demons}`,
  // Marks taken by each side in each room. Which squares carry them is
  // the engine's choice and changes nothing: a room's wounds all land
  // before its first knockout, and knockouts go in a fixed order.
  moshpit: (s, config) => {
    const taken = new Map<string, number>();
    moshpitSquares(config.entities).forEach((square, index) => {
      const entity = config.entities[square.entity];
      const where = `${config.rooms[square.onGrid ? index : entity.cells[0]]}${entity.side}`;
      taken.set(where, (taken.get(where) ?? 0) + s.wounds[index]);
    });
    return [...taken.entries()].sort().join('|');
  },
  ascension: (s) => `${s.crossed.humans},${s.crossed.demons}`,
};

const FACES: CoinFace[] = ['heads', 'tails'];

/** A round that has not closed after this many flips is a bug in the
 * engine, not a long round. */
const MAX_FLIPS_PER_ROUND = 64;

const inOrder = (n: number) => Array.from({ length: n }, (_, i) => i);

export interface ExactBalance {
  /** The chance humans win the Night, 0 to 1. Demons win the rest: a
   * Night always ends with a winner. */
  humans: number;
  /** Rounds a Night takes, on average. */
  rounds: number;
}

/**
 * The exact chance humans win a Night of this Sheet, and its average
 * length, by walking every reachable position once.
 *
 * A round that changes nothing (Trifecta's tile before any element is
 * lit) leaves the Night where it was, so it is divided out rather than
 * followed -- following it would never finish.
 */
export function exactBalance<TState, TConfig extends SheetConfig>(
  engine: FamilyEngine<TState, TConfig>,
  config: TConfig,
  positionKey: (state: TState, config: TConfig) => string,
): ExactBalance {
  const key = (state: TState) => positionKey(state, config);
  const solved = new Map<string, ExactBalance>();
  const solving = new Set<string>();

  const solve = (roundStart: TState): ExactBalance => {
    const here = key(roundStart);
    const known = solved.get(here);
    if (known) return known;
    if (solving.has(here)) {
      throw new Error(`balance: position "${here}" can be reached again from itself, so the exact walk cannot finish`);
    }
    solving.add(here);

    let humans = 0;
    let roundsAfter = 0;
    let unchanged = 0;

    const playRound = (state: TState, chance: number, flips: number): void => {
      if (flips >= MAX_FLIPS_PER_ROUND) throw new Error(`balance: a round at "${here}" never closed`);
      for (const face of FACES) {
        const outcome = engine.applyFlip(state, config, face);
        const share = chance / 2;
        if (!outcome.roundClosed) {
          playRound(outcome.state, share, flips + 1);
        } else if (outcome.nightWinner) {
          if (outcome.nightWinner === 'humans') humans += share;
        } else {
          const next = engine.startNextRound(outcome.state);
          if (key(next) === here) {
            unchanged += share;
          } else {
            const rest = solve(next);
            humans += share * rest.humans;
            roundsAfter += share * rest.rounds;
          }
        }
      }
    };
    playRound(roundStart, 1, 0);

    if (unchanged >= 1) throw new Error(`balance: position "${here}" can never change, so the Night never ends`);
    const result = { humans: humans / (1 - unchanged), rounds: (1 + roundsAfter) / (1 - unchanged) };
    solving.delete(here);
    solved.set(here, result);
    return result;
  };

  return solve(engine.initNight(config, inOrder));
}

export interface SampledBalance {
  nights: number;
  humans: number;
  rounds: number;
  /** Spread of the Night length, for judging how far the average above
   * can be from the truth. */
  roundsDeviation: number;
  /** 19 Nights in 20 are over within this many rounds. */
  rounds95: number;
}

/** A small seeded generator (mulberry32), so a run can be repeated
 * exactly -- a balance figure that moves between runs is no use for
 * telling whether a change moved it. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Plays `nights` whole Nights with fair random flips and counts. */
export function sampleBalance<TState, TConfig extends SheetConfig>(
  engine: FamilyEngine<TState, TConfig>,
  config: TConfig,
  nights: number = SAMPLE_NIGHTS,
  seed = 1,
): SampledBalance {
  const random = seeded(seed);
  const shuffle = (n: number) => {
    const order = inOrder(n);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  };

  let humanWins = 0;
  const lengths: number[] = [];
  for (let night = 0; night < nights; night++) {
    let state = engine.initNight(config, shuffle);
    let rounds = 0;
    for (;;) {
      const outcome = engine.applyFlip(state, config, random() < 0.5 ? 'heads' : 'tails');
      state = outcome.state;
      if (!outcome.roundClosed) continue;
      rounds++;
      if (outcome.nightWinner) {
        if (outcome.nightWinner === 'humans') humanWins++;
        break;
      }
      state = engine.startNextRound(state);
    }
    lengths.push(rounds);
  }

  const mean = lengths.reduce((sum, n) => sum + n, 0) / nights;
  const variance = lengths.reduce((sum, n) => sum + (n - mean) ** 2, 0) / nights;
  lengths.sort((a, b) => a - b);
  return {
    nights,
    humans: humanWins / nights,
    rounds: mean,
    roundsDeviation: Math.sqrt(variance),
    rounds95: lengths[Math.min(nights - 1, Math.ceil(nights * 0.95) - 1)],
  };
}

export interface SheetBalance {
  sheet: Sheet;
  exact: ExactBalance;
  sampled: SampledBalance;
}

/** Both methods, for one Sheet. */
export function sheetBalance(sheet: Sheet, nights: number = SAMPLE_NIGHTS): SheetBalance {
  const engine = engineFor(sheet.familyId);
  const key = POSITION_KEYS[sheet.familyId];
  if (!key) {
    throw new Error(
      `balance: no position key for the "${sheet.familyId}" Family -- add one to POSITION_KEYS in worker/src/balance.ts`,
    );
  }
  return {
    sheet,
    exact: exactBalance(engine, sheet.config, key),
    sampled: sampleBalance(engine, sheet.config, nights),
  };
}

/** How far from even a Sheet is, in percentage points: 53.4% is 3.4. */
export function leanPoints(humans: number): number {
  return Math.abs(humans - 0.5) * 100;
}

/** How many standard errors the sampled figures may sit from the exact
 * ones. Four is wide enough that an honest run essentially never trips
 * it, and a position key that drops something moves the answer by far
 * more. */
const AGREEMENT_ERRORS = 4;

/**
 * Whether the sampled Nights are consistent with the exact answer, on
 * both the win chance and the Night length. A false here means the exact
 * figure is not to be trusted -- almost certainly a POSITION_KEYS entry
 * treating two different positions as the same.
 */
export function agrees({ exact, sampled }: SheetBalance): boolean {
  const root = Math.sqrt(sampled.nights);
  const winError = Math.sqrt(exact.humans * (1 - exact.humans)) / root;
  const roundsError = sampled.roundsDeviation / root;
  return (
    Math.abs(exact.humans - sampled.humans) <= AGREEMENT_ERRORS * winError + 1e-9 &&
    Math.abs(exact.rounds - sampled.rounds) <= AGREEMENT_ERRORS * roundsError + 1e-9
  );
}

/**
 * Every Sheet any channel plays, once each, in the order the channels
 * list them. Read from the presets rather than listed here, so a new
 * Sheet is covered the moment it is added to a rotation.
 */
export function allSheets(): Sheet[] {
  const byId = new Map<string, Sheet>();
  for (const { id } of channelDirectory()) {
    for (const sheet of presetFor(id).sheets) {
      if (!byId.has(sheet.id)) byId.set(sheet.id, sheet);
    }
  }
  return [...byId.values()];
}
