import type { AscensionSheetConfig, AscensionNightState, CoinFace, Side } from '@total-tossup-live/shared';
import { ascensionOpenSlots, ascensionTarget, walkAscension } from '@total-tossup-live/shared';
import type { FamilyEngine } from './types';

/** How much longer the pause runs for each icon crossed off after the
 * first, as a share of the base beat: a result can cross off seven, and
 * they share the pause the way Moshpit's marks do. */
const EXTRA_BEAT_PER_MARK = 0.25;

const SIDES: Side[] = ['humans', 'demons'];
const other = (side: Side): Side => (side === 'humans' ? 'demons' : 'humans');

/**
 * The Ascension Family -- one engine for every Sheet where a traveller
 * crosses a scene from panel to panel and the panel they end on scores
 * (see shared/family.ts's AscensionSheetConfig for the rules, and
 * shared/ascension.ts's walkAscension for how the flips are read).
 *
 * The engine keeps no place of its own for the traveller: where they are
 * is the round's flips read against the Sheet, the same way a grid
 * Family's cell is.
 */
export const ascensionEngine: FamilyEngine<AscensionNightState, AscensionSheetConfig> = {
  initNight() {
    return {
      familyId: 'ascension',
      currentRound: { roundIndex: 0, flips: [] },
      crossed: { humans: 0, demons: 0 },
      lastRound: null,
    };
  },

  applyFlip(state, config, face) {
    // Not meaningful here: a flip is a step up or down, and neither is
    // anyone's. The same placeholder the grid Families use.
    const flipWinner: Side = face === 'heads' ? 'humans' : 'demons';
    const sequenceIndex = state.currentRound.flips.length;
    const flips = [...state.currentRound.flips, { sequenceIndex, face, winner: flipWinner } as const];
    const currentRound = { ...state.currentRound, flips };

    const { route, result } = walkAscension(
      config,
      flips.map((flip) => flip.face as CoinFace),
    );
    if (!result) {
      return {
        state: { ...state, currentRound },
        flipWinner,
        roundClosed: false,
        roundWinner: null,
        nightWinner: null,
      };
    }

    const { side, points } = result;
    const loser = other(side);
    const from = state.crossed[loser];
    // A big result against a short bar just finishes it.
    const marks = Math.min(points, config.icons[loser] - from);
    const crossed = { ...state.crossed, [loser]: from + marks };

    return {
      state: { ...state, currentRound, crossed, lastRound: { route, side, points, from, marks } },
      flipWinner,
      roundClosed: true,
      roundWinner: side,
      nightWinner: crossed[loser] >= config.icons[loser] ? side : null,
      pauseScale: 1 + Math.max(0, marks - 1) * EXTRA_BEAT_PER_MARK,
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
 * An Ascension Sheet's invariants, checked when its config is built.
 *
 * The shape every Sheet shares, which a renderer's coin row and the
 * engine's round length both lean on: the start is a fork, each of its
 * edges leads to a fork, each of theirs leads to a result or a tie, and
 * a tie's two edges lead to results. So a round is always two pairs of
 * flips, with one more on a tie. Every edge has to lead to a panel that
 * exists, and every panel has to be reachable.
 *
 * And Joshua's design rule (2026-12-28), that a round is never settled
 * before its last flip: at any point where a coin is about to be flipped,
 * both sides can still win the round. For a tie that means its two
 * results are for different sides. For a fork it has to hold after
 * either first flip of the pair, so both of `high` and `mid`, and both of
 * `mid` and `low`, have to leave each side a way to win.
 *
 * Deliberately NOT checked: what results are worth, or how long the bars
 * are. Those are the balance table's to judge.
 */
export function assertAscensionSheet(id: string, config: AscensionSheetConfig): void {
  const fail = (problem: string): never => {
    throw new Error(`Ascension Sheet "${id}" ${problem}`);
  };
  const { nodes } = config;
  const kindOf = (name: string) => nodes[name]?.kind;

  for (const side of SIDES) {
    const count = config.icons[side];
    if (!Number.isInteger(count) || count < 1) fail(`gives the ${side} a bar of ${count} icons`);
  }

  for (const [name, node] of Object.entries(nodes)) {
    if (node.kind === 'result') {
      if (!Number.isInteger(node.points) || node.points < 1) fail(`has "${name}" worth ${node.points} points`);
      continue;
    }
    for (const slot of ascensionOpenSlots(node)) {
      const to = ascensionTarget(node, slot)!;
      if (!nodes[to]) fail(`has "${name}" leading ${slot} to "${to}", which is not a panel`);
    }
  }

  if (kindOf(config.start) !== 'fork') fail(`starts on "${config.start}", which is not a fork`);

  // The shape, a level at a time from the start.
  const leadsTo = (from: string[]) => [
    ...new Set(from.flatMap((name) => ascensionOpenSlots(nodes[name]).map((slot) => ascensionTarget(nodes[name], slot)!))),
  ];
  const second = leadsTo([config.start]);
  for (const name of second) {
    if (kindOf(name) !== 'fork') fail(`has "${name}" straight after the start, where only a fork can be`);
  }
  const third = leadsTo(second);
  for (const name of third) {
    if (kindOf(name) === 'fork') fail(`has "${name}" as a third fork in a row -- a round is two pairs of flips`);
  }
  const ties = third.filter((name) => kindOf(name) === 'tie');
  const afterTies = leadsTo(ties);
  for (const name of afterTies) {
    if (kindOf(name) !== 'result') fail(`has a tie leading to "${name}", which is not a result`);
  }
  const reached = new Set([config.start, ...second, ...third, ...afterTies]);
  for (const name of Object.keys(nodes)) {
    if (!reached.has(name)) fail(`has "${name}", which nothing leads to`);
  }

  // Who can still win from a panel. Safe to recurse: the shape above has
  // no way back.
  const winnable = (name: string): Set<Side> => {
    const node = nodes[name];
    if (node.kind === 'result') return new Set([node.side]);
    return new Set(ascensionOpenSlots(node).flatMap((slot) => [...winnable(ascensionTarget(node, slot)!)]));
  };
  // Ties first: one that goes a single way is the cause, and a fork that
  // leads to it would only be the symptom.
  const undecided = Object.entries(nodes).sort(([, a], [, b]) => Number(b.kind === 'tie') - Number(a.kind === 'tie'));
  for (const [name, node] of undecided) {
    if (node.kind === 'result') continue;
    const firstFlips = node.kind === 'tie' ? [null] : (['heads', 'tails'] as const);
    for (const pending of firstFlips) {
      const sides = new Set(ascensionOpenSlots(node, pending).flatMap((slot) => [...winnable(ascensionTarget(node, slot)!)]));
      if (sides.size < SIDES.length) {
        const [only] = [...sides];
        fail(
          node.kind === 'tie'
            ? `has the tie "${name}" going to the ${only} either way`
            : `has "${name}" settled for the ${only} once the first flip of its pair is ${pending}`,
        );
      }
    }
  }
}
