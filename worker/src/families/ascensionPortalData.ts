import type { AscensionNode, Side } from '@total-tossup-live/shared';

/**
 * Portal: one fighter crossing to a gate the demons are pouring out of.
 * Read off Joshua's drawing (Ascension/Levels/flippinGiantPortal0.png)
 * and checked by him, 2026-12-28. Panels are named for what is drawn in
 * them.
 *
 * The even one: every result is worth one, and the bars match.
 */
export const ASCENSION_PORTAL_NODES: Record<string, AscensionNode> = {
  start: { kind: 'fork', high: 'hanging', mid: 'caught', low: 'lifted' },

  hanging: { kind: 'fork', high: 'tree-arm', mid: 'leap', low: 'kick' },
  caught: { kind: 'fork', high: 'leap', mid: 'claw', low: 'shield-charge' },
  lifted: { kind: 'fork', high: 'shield-push', mid: 'shield-charge', low: 'bomb' },

  leap: { kind: 'tie', high: 'kick', low: 'horned-demon' },
  'shield-charge': { kind: 'tie', high: 'tentacle-monster', low: 'shield-push' },

  'tree-arm': { kind: 'result', side: 'humans', points: 1 },
  kick: { kind: 'result', side: 'humans', points: 1 },
  'shield-push': { kind: 'result', side: 'humans', points: 1 },
  bomb: { kind: 'result', side: 'humans', points: 1 },
  'horned-demon': { kind: 'result', side: 'demons', points: 1 },
  claw: { kind: 'result', side: 'demons', points: 1 },
  'tentacle-monster': { kind: 'result', side: 'demons', points: 1 },
};

/**
 * Each side's bar. Any two bars alike are even here; six each makes a
 * Night about nine rounds, like the other two Sheets (Joshua's call,
 * 2026-12-28, in place of the four and the eight he drew).
 */
export const ASCENSION_PORTAL_ICONS: Record<Side, number> = { humans: 6, demons: 6 };
