import type { AscensionNode, AscensionSheetConfig, CoinFace } from './family';

/** Flips a round can take, at most: two pairs and a tie-break. Every
 * Sheet is held to this shape (see the worker's assertAscensionSheet), so
 * a renderer can lay out its coins without reading the graph. */
export const ASCENSION_MAX_FLIPS = 5;

/** One of the edges out of a panel, by height. A tie has no `mid`. */
export type AscensionSlot = 'high' | 'mid' | 'low';

/** The edge a finished pair of flips takes out of a fork: heads is up and
 * tails is down, so two of a kind go all the way and one of each stays in
 * the middle. Which of the two came first makes no difference. */
export function ascensionPairSlot(first: CoinFace, second: CoinFace): AscensionSlot {
  if (first !== second) return 'mid';
  return first === 'heads' ? 'high' : 'low';
}

/**
 * The edges still open out of a panel. `pending` is the first flip of a
 * pair whose second is not down yet: heads rules out `low` and tails
 * rules out `high`, which is what lets a Sheet narrow on every coin
 * rather than every other one.
 */
export function ascensionOpenSlots(node: AscensionNode, pending: CoinFace | null = null): AscensionSlot[] {
  if (node.kind === 'result') return [];
  if (node.kind === 'tie') return ['high', 'low'];
  if (pending === null) return ['high', 'mid', 'low'];
  return pending === 'heads' ? ['high', 'mid'] : ['mid', 'low'];
}

/** The panel an edge leads to. */
export function ascensionTarget(node: AscensionNode, slot: AscensionSlot): string | null {
  if (node.kind === 'result') return null;
  if (node.kind === 'tie') return slot === 'mid' ? null : node[slot];
  return node[slot];
}

/** An edge's name, for telling a renderer which arrows are in play. */
export const ascensionEdge = (from: string, slot: AscensionSlot): string => `${from}:${slot}`;

/** An Ascension round, as far as its flips have taken it. */
export interface AscensionWalk {
  /** The panels the traveller has been on, the start first. The last is
   * where they stand now. */
  route: string[];
  /** The edge taken out of each panel of `route` but the last. */
  slots: AscensionSlot[];
  /** The first flip of a pair whose second is not down yet, else null. */
  pending: CoinFace | null;
  /** The result the round ended on, or null while it is still going. */
  result: Extract<AscensionNode, { kind: 'result' }> | null;
}

/**
 * Follows a round's flips across a Sheet.
 *
 * Shared because the engine and both renderers ask the same question:
 * the engine to score the round, a renderer to show where the traveller
 * is and what they can still reach. Flips past a result are ignored.
 */
export function walkAscension(config: AscensionSheetConfig, faces: readonly CoinFace[]): AscensionWalk {
  const route = [config.start];
  const slots: AscensionSlot[] = [];
  let used = 0;
  for (;;) {
    const node = config.nodes[route[route.length - 1]];
    if (node.kind === 'result') return { route, slots, pending: null, result: node };

    let slot: AscensionSlot;
    if (node.kind === 'tie') {
      if (used >= faces.length) return { route, slots, pending: null, result: null };
      slot = faces[used] === 'heads' ? 'high' : 'low';
      used += 1;
    } else {
      if (used >= faces.length) return { route, slots, pending: null, result: null };
      if (used + 1 >= faces.length) return { route, slots, pending: faces[used], result: null };
      slot = ascensionPairSlot(faces[used], faces[used + 1]);
      used += 2;
    }
    slots.push(slot);
    route.push(ascensionTarget(node, slot)!);
  }
}

/** What a renderer keeps bold: see ascensionInPlay. Edges are named by
 * ascensionEdge. */
export interface AscensionInPlay {
  nodes: Set<string>;
  edges: Set<string>;
}

/**
 * Every panel and arrow that is still part of this round: the way the
 * traveller came, and everything the flips can still take them to.
 * Whatever is left out can no longer happen, and is what a Sheet fades.
 */
export function ascensionInPlay(config: AscensionSheetConfig, faces: readonly CoinFace[]): AscensionInPlay {
  const walk = walkAscension(config, faces);
  const nodes = new Set(walk.route);
  const edges = new Set(walk.slots.map((slot, i) => ascensionEdge(walk.route[i], slot)));

  const open = (from: string, pending: CoinFace | null): void => {
    const node = config.nodes[from];
    for (const slot of ascensionOpenSlots(node, pending)) {
      const to = ascensionTarget(node, slot)!;
      edges.add(ascensionEdge(from, slot));
      // A panel already opened has had its own edges followed.
      if (!nodes.has(to)) {
        nodes.add(to);
        open(to, null);
      }
    }
  };
  open(walk.route[walk.route.length - 1], walk.pending);
  return { nodes, edges };
}
