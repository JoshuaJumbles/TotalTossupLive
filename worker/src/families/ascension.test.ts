import { describe, expect, it } from 'vitest';
import type { AscensionNightState, AscensionNode, AscensionSheetConfig, CoinFace, Side } from '@total-tossup-live/shared';
import {
  ASCENSION_MAX_FLIPS,
  ascensionEdge,
  ascensionInPlay,
  ascensionOpenSlots,
  ascensionPairSlot,
  walkAscension,
} from '@total-tossup-live/shared';
import { agrees, exactBalance, leanPoints, MAX_LEAN_POINTS, POSITION_KEYS, sampleBalance } from '../balance';
import { ascensionEngine, assertAscensionSheet } from './ascension';
import { ASCENSION_CASTLE_ICONS, ASCENSION_CASTLE_NODES } from './ascensionCastleData';
import { ASCENSION_GIANT_ICONS, ASCENSION_GIANT_NODES } from './ascensionGiantData';
import { ASCENSION_PORTAL_ICONS, ASCENSION_PORTAL_NODES } from './ascensionPortalData';

const H: CoinFace = 'heads';
const T: CoinFace = 'tails';

const sheet = (nodes: Record<string, AscensionNode>, icons: Record<Side, number>): AscensionSheetConfig => ({
  familyId: 'ascension',
  nodes,
  start: 'start',
  icons,
});

const castle = sheet(ASCENSION_CASTLE_NODES, ASCENSION_CASTLE_ICONS.short);
const portal = sheet(ASCENSION_PORTAL_NODES, ASCENSION_PORTAL_ICONS.short);
const giant = sheet(ASCENSION_GIANT_NODES, ASCENSION_GIANT_ICONS.short);

/** Joshua's three sheets, each with both its bars. */
const DRAWN: [string, AscensionSheetConfig][] = [
  ['castle, short bars', castle],
  ['castle, long bars', sheet(ASCENSION_CASTLE_NODES, ASCENSION_CASTLE_ICONS.long)],
  ['portal, short bars', portal],
  ['portal, long bars', sheet(ASCENSION_PORTAL_NODES, ASCENSION_PORTAL_ICONS.long)],
  ['giant, short bars', giant],
  ['giant, long bars', sheet(ASCENSION_GIANT_NODES, ASCENSION_GIANT_ICONS.long)],
];

const inOrder = (n: number) => Array.from({ length: n }, (_, i) => i);
const start = (config: AscensionSheetConfig) => ascensionEngine.initNight(config, inOrder);

/** Plays exactly one round. */
function playRound(state: AscensionNightState, config: AscensionSheetConfig, faces: CoinFace[]) {
  let current = state;
  let last: ReturnType<typeof ascensionEngine.applyFlip> | undefined;
  faces.forEach((face, i) => {
    last = ascensionEngine.applyFlip(current, config, face);
    current = last.state;
    expect(last.roundClosed).toBe(i === faces.length - 1);
  });
  return last!;
}

/** Plays rounds one after another, and returns the last. */
function playRounds(config: AscensionSheetConfig, rounds: CoinFace[][]) {
  let state = start(config);
  let last: ReturnType<typeof ascensionEngine.applyFlip> | undefined;
  rounds.forEach((faces, i) => {
    if (i > 0) state = ascensionEngine.startNextRound(state);
    last = playRound(state, config, faces);
    state = last.state;
  });
  return last!;
}

/** Every way a round's flips can fall, with its chance. */
function everyRound(config: AscensionSheetConfig): { faces: CoinFace[]; chance: number }[] {
  const rounds: { faces: CoinFace[]; chance: number }[] = [];
  const flip = (faces: CoinFace[], chance: number) => {
    if (walkAscension(config, faces).result) {
      rounds.push({ faces, chance });
      return;
    }
    expect(faces.length).toBeLessThan(ASCENSION_MAX_FLIPS);
    flip([...faces, H], chance / 2);
    flip([...faces, T], chance / 2);
  };
  flip([], 1);
  return rounds;
}

describe('ascensionPairSlot', () => {
  it('reads two heads as high, two tails as low, and one of each as mid either way round', () => {
    expect(ascensionPairSlot(H, H)).toBe('high');
    expect(ascensionPairSlot(T, T)).toBe('low');
    expect(ascensionPairSlot(H, T)).toBe('mid');
    expect(ascensionPairSlot(T, H)).toBe('mid');
  });
});

describe('ascensionOpenSlots', () => {
  it('rules out low on a first flip of heads, and high on tails', () => {
    const fork = castle.nodes.start;
    expect(ascensionOpenSlots(fork)).toEqual(['high', 'mid', 'low']);
    expect(ascensionOpenSlots(fork, H)).toEqual(['high', 'mid']);
    expect(ascensionOpenSlots(fork, T)).toEqual(['mid', 'low']);
  });

  it('gives a tie two edges and a result none', () => {
    expect(ascensionOpenSlots(castle.nodes.spearman)).toEqual(['high', 'low']);
    expect(ascensionOpenSlots(castle.nodes.horde)).toEqual([]);
  });
});

describe('walkAscension', () => {
  it('stands on the start until a pair is down, holding its first flip', () => {
    expect(walkAscension(castle, [])).toEqual({ route: ['start'], slots: [], pending: null, result: null });
    expect(walkAscension(castle, [T])).toEqual({ route: ['start'], slots: [], pending: T, result: null });
  });

  it('follows two pairs to a result', () => {
    const walk = walkAscension(castle, [H, T, H, H]);
    expect(walk.route).toEqual(['start', 'archer', 'speared-demon']);
    expect(walk.slots).toEqual(['mid', 'high']);
    expect(walk.result).toEqual({ kind: 'result', side: 'humans', points: 1 });
  });

  it('waits on a tie for one more flip, heads for its high edge', () => {
    const waiting = walkAscension(castle, [H, H, T, H]);
    expect(waiting.route).toEqual(['start', 'catapult', 'lit-bomb']);
    expect(waiting.pending).toBeNull();
    expect(waiting.result).toBeNull();

    expect(walkAscension(castle, [H, H, T, H, H]).route).toEqual(['start', 'catapult', 'lit-bomb', 'bomb-lands']);
    const low = walkAscension(castle, [H, H, T, H, T]);
    expect(low.route).toEqual(['start', 'catapult', 'lit-bomb', 'skull']);
    expect(low.slots).toEqual(['high', 'mid', 'low']);
    expect(low.result).toEqual({ kind: 'result', side: 'demons', points: 7 });
  });

  it('reaches a result two ways', () => {
    // The speared demon, from the catapult's low edge and the archer's high.
    expect(walkAscension(castle, [H, H, T, T]).route).toEqual(['start', 'catapult', 'speared-demon']);
    expect(walkAscension(castle, [T, H, H, H]).route).toEqual(['start', 'archer', 'speared-demon']);
  });
});

describe('ascensionInPlay', () => {
  const names = (config: AscensionSheetConfig, faces: CoinFace[]) => [...ascensionInPlay(config, faces).nodes].sort();

  it('starts with the whole Sheet', () => {
    const all = ascensionInPlay(castle, []);
    expect([...all.nodes].sort()).toEqual(Object.keys(castle.nodes).sort());
    // Three edges for each of four forks, two for each of two ties.
    expect(all.edges.size).toBe(16);
  });

  it('drops a branch on the first flip of a pair, before the pair lands', () => {
    // Heads rules out the gate, and with it everything only the gate leads to.
    const after = ascensionInPlay(castle, [H]);
    expect(after.nodes.has('gate')).toBe(false);
    expect(after.nodes.has('spearman')).toBe(false);
    expect(after.nodes.has('horde')).toBe(false);
    expect(after.edges.has(ascensionEdge('start', 'low'))).toBe(false);
    // The fireball is the gate's too, but the archer still leads to it.
    expect(after.nodes.has('fireball')).toBe(true);
    expect(after.edges.has(ascensionEdge('gate', 'high'))).toBe(false);
  });

  it('keeps a result an arrow no longer leads to while another still does', () => {
    // On the catapult with tails down: its high edge to the bomb landing
    // is out, but the lit bomb's tie can still end there.
    const after = ascensionInPlay(castle, [H, H, T]);
    expect(after.edges.has(ascensionEdge('catapult', 'high'))).toBe(false);
    expect(after.nodes.has('bomb-lands')).toBe(true);
    expect([...after.nodes].sort()).toEqual(['bomb-lands', 'catapult', 'lit-bomb', 'skull', 'speared-demon', 'start']);
  });

  it('ends as the way the traveller came and nothing else', () => {
    expect(names(castle, [H, H, T, H, T])).toEqual(['catapult', 'lit-bomb', 'skull', 'start']);
    expect([...ascensionInPlay(castle, [H, H, T, H, T]).edges].sort()).toEqual(['catapult:mid', 'lit-bomb:low', 'start:high']);
  });
});

describe('ascensionEngine', () => {
  it('starts with both bars whole', () => {
    expect(start(castle)).toEqual({
      familyId: 'ascension',
      currentRound: { roundIndex: 0, flips: [] },
      crossed: { humans: 0, demons: 0 },
      lastRound: null,
    });
  });

  it('crosses a result off the other side\'s bar', () => {
    const humansScore = playRound(start(castle), castle, [H, T, H, H]);
    expect(humansScore.roundWinner).toBe('humans');
    expect(humansScore.nightWinner).toBeNull();
    expect(humansScore.state.crossed).toEqual({ humans: 0, demons: 1 });
    expect(humansScore.state.lastRound).toEqual({
      route: ['start', 'archer', 'speared-demon'],
      side: 'humans',
      points: 1,
      from: 0,
      marks: 1,
    });

    const demonsScore = playRound(start(castle), castle, [T, T, T, T]);
    expect(demonsScore.roundWinner).toBe('demons');
    expect(demonsScore.state.crossed).toEqual({ humans: 2, demons: 0 });
    expect(demonsScore.state.lastRound).toMatchObject({ side: 'demons', points: 2, from: 0, marks: 2 });
  });

  it('takes a fifth flip on a tie and not otherwise', () => {
    const fourth = [H, H, T, H].reduce(
      (state, face) => ascensionEngine.applyFlip(state, castle, face).state,
      start(castle),
    );
    expect(fourth.currentRound.flips).toHaveLength(4);
    expect(fourth.lastRound).toBeNull();
    const fifth = ascensionEngine.applyFlip(fourth, castle, T);
    expect(fifth.roundClosed).toBe(true);
    expect(fifth.state.lastRound).toMatchObject({ route: ['start', 'catapult', 'lit-bomb', 'skull'], marks: 7 });
  });

  it('ends the Night when a bar runs out, and a big result just finishes it', () => {
    // Two of the humans' seven, then a seven against the five that are left.
    const last = playRounds(castle, [
      [T, T, T, T],
      [H, H, T, H, T],
    ]);
    expect(last.nightWinner).toBe('demons');
    expect(last.state.crossed).toEqual({ humans: 7, demons: 0 });
    expect(last.state.lastRound).toMatchObject({ points: 7, from: 2, marks: 5 });
  });

  it('gives the Night to the humans on the third gem', () => {
    const round = [H, T, H, H];
    expect(playRounds(castle, [round, round]).nightWinner).toBeNull();
    const last = playRounds(castle, [round, round, round]);
    expect(last.nightWinner).toBe('humans');
    expect(last.state.crossed).toEqual({ humans: 0, demons: 3 });
  });

  it('asks for a longer pause the more icons a round crosses off', () => {
    expect(playRound(start(castle), castle, [H, T, H, H]).pauseScale).toBe(1);
    expect(playRound(start(castle), castle, [T, T, T, T]).pauseScale).toBe(1.25);
    expect(playRound(start(castle), castle, [H, H, T, H, T]).pauseScale).toBe(2.5);
  });

  it('clears the round for the next one and keeps the bars', () => {
    const closed = playRound(start(castle), castle, [T, T, T, T]).state;
    const next = ascensionEngine.startNextRound(closed);
    expect(next.currentRound).toEqual({ roundIndex: 1, flips: [] });
    expect(next.lastRound).toBeNull();
    expect(next.crossed).toEqual(closed.crossed);
  });
});

describe('assertAscensionSheet', () => {
  const withNodes = (changes: Record<string, AscensionNode>) =>
    sheet({ ...ASCENSION_CASTLE_NODES, ...changes }, ASCENSION_CASTLE_ICONS.short);

  it.each(DRAWN)('accepts %s', (name, config) => {
    expect(() => assertAscensionSheet(name, config)).not.toThrow();
  });

  it('refuses an edge to a panel that is not there', () => {
    expect(() => assertAscensionSheet('x', withNodes({ gate: { kind: 'fork', high: 'fireball', mid: 'spearman', low: 'moat' } }))).toThrow(
      /"gate" leading low to "moat"/,
    );
  });

  it('refuses a panel nothing leads to', () => {
    expect(() => assertAscensionSheet('x', withNodes({ moat: { kind: 'result', side: 'demons', points: 1 } }))).toThrow(
      /"moat", which nothing leads to/,
    );
  });

  it('refuses a round that is not two pairs of flips', () => {
    // A result straight off the start.
    expect(() => assertAscensionSheet('x', withNodes({ start: { kind: 'fork', high: 'catapult', mid: 'archer', low: 'horde' } }))).toThrow(
      /"horde" straight after the start/,
    );
    // A third fork.
    expect(() =>
      assertAscensionSheet('x', withNodes({ spearman: { kind: 'fork', high: 'arrowed-monster', mid: 'fireball', low: 'horde' } })),
    ).toThrow(/"spearman" as a third fork/);
    // A tie that leads to a tie.
    expect(() => assertAscensionSheet('x', withNodes({ spearman: { kind: 'tie', high: 'lit-bomb', low: 'horde' } }))).toThrow(
      /a tie leading to "lit-bomb"/,
    );
  });

  it('refuses a tie that goes to one side either way', () => {
    expect(() => assertAscensionSheet('x', withNodes({ spearman: { kind: 'tie', high: 'fireball', low: 'horde' } }))).toThrow(
      /tie "spearman" going to the demons either way/,
    );
  });

  it('refuses a fork that one flip can settle', () => {
    // High and mid both the humans': heads on the first flip decides it.
    expect(() =>
      assertAscensionSheet('x', withNodes({ archer: { kind: 'fork', high: 'speared-demon', mid: 'arrowed-monster', low: 'fireball' } })),
    ).toThrow(/"archer" settled for the humans once the first flip of its pair is heads/);
  });

  it('refuses a result worth nothing and a bar with nothing on it', () => {
    expect(() => assertAscensionSheet('x', withNodes({ horde: { kind: 'result', side: 'demons', points: 0 } }))).toThrow(
      /"horde" worth 0 points/,
    );
    expect(() => assertAscensionSheet('x', sheet(ASCENSION_CASTLE_NODES, { humans: 8, demons: 0 }))).toThrow(
      /gives the demons a bar of 0 icons/,
    );
  });
});

describe("Joshua's three sheets", () => {
  it.each([
    ['castle', castle],
    ['portal', portal],
    ['giant', giant],
  ] as const)('%s gives each side exactly half the rounds', (_name, config) => {
    const humans = everyRound(config)
      .filter(({ faces }) => walkAscension(config, faces).result!.side === 'humans')
      .reduce((sum, { chance }) => sum + chance, 0);
    expect(humans).toBe(0.5);
  });

  it('the hard hitters on castle and giant score alike: 21 points in 16 rounds, against 8', () => {
    const points = (config: AscensionSheetConfig, side: Side) =>
      everyRound(config).reduce((sum, { faces, chance }) => {
        const result = walkAscension(config, faces).result!;
        return sum + (result.side === side ? chance * result.points : 0);
      }, 0);
    expect(points(castle, 'demons')).toBe(21 / 16);
    expect(points(castle, 'humans')).toBe(8 / 16);
    expect(points(giant, 'humans')).toBe(21 / 16);
    expect(points(giant, 'demons')).toBe(8 / 16);
  });

  it.each(DRAWN)('%s: the exact balance and the sampled Nights agree', (_name, config) => {
    const exact = exactBalance(ascensionEngine, config, POSITION_KEYS.ascension);
    const sampled = sampleBalance(ascensionEngine, config);
    expect(agrees({ sheet: { id: 'x', familyId: 'ascension', name: 'x', style: 'simple', config }, exact, sampled })).toBe(true);
  });

  it('portal is exactly even with either bar', () => {
    for (const icons of Object.values(ASCENSION_PORTAL_ICONS)) {
      expect(exactBalance(ascensionEngine, sheet(ASCENSION_PORTAL_NODES, icons), POSITION_KEYS.ascension).humans).toBeCloseTo(0.5, 12);
    }
  });

  // The other two lean a little whichever nearby lengths their bars are
  // cut to. These are the ones Joshua settled on (see the data files),
  // held here so a change to a graph or a bar shows what it did.
  it('castle and giant sit inside the accepted lean, with either bar', () => {
    const humans = (nodes: Record<string, AscensionNode>, icons: Record<Side, number>) =>
      exactBalance(ascensionEngine, sheet(nodes, icons), POSITION_KEYS.ascension).humans;
    expect(humans(ASCENSION_CASTLE_NODES, ASCENSION_CASTLE_ICONS.short)).toBeCloseTo(0.537, 3);
    expect(humans(ASCENSION_CASTLE_NODES, ASCENSION_CASTLE_ICONS.long)).toBeCloseTo(0.514, 3);
    expect(humans(ASCENSION_GIANT_NODES, ASCENSION_GIANT_ICONS.short)).toBeCloseTo(0.463, 3);
    expect(humans(ASCENSION_GIANT_NODES, ASCENSION_GIANT_ICONS.long)).toBeCloseTo(0.486, 3);
    for (const [nodes, bars] of [
      [ASCENSION_CASTLE_NODES, ASCENSION_CASTLE_ICONS],
      [ASCENSION_GIANT_NODES, ASCENSION_GIANT_ICONS],
    ] as const) {
      for (const icons of Object.values(bars)) {
        expect(leanPoints(humans(nodes, icons))).toBeLessThanOrEqual(MAX_LEAN_POINTS);
      }
    }
  });
});
