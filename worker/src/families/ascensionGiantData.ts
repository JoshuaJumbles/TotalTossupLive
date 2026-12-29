import type { AscensionNode, Side } from '@total-tossup-live/shared';

/**
 * Giant: one fighter with a hammer climbing a giant. Read off Joshua's
 * drawing (Ascension/Levels/FlippinGiantStg0.png) and checked by him,
 * 2026-12-28. Panels are named for what is drawn in them.
 *
 * The humans hit harder here and the demons have the longer bar.
 */
export const ASCENSION_GIANT_NODES: Record<string, AscensionNode> = {
  start: { kind: 'fork', high: 'reaching', mid: 'on-the-arm', low: 'running' },

  reaching: { kind: 'fork', high: 'in-the-hand', mid: 'mouth', low: 'kick' },
  'on-the-arm': { kind: 'fork', high: 'kick', mid: 'shoulder', low: 'middle-burst' },
  running: { kind: 'fork', high: 'middle-burst', mid: 'hanging-hammer', low: 'bottom-burst' },

  shoulder: { kind: 'tie', high: 'mouth', low: 'hanging-hammer' },

  'in-the-hand': { kind: 'result', side: 'humans', points: 7 },
  kick: { kind: 'result', side: 'humans', points: 2 },
  'hanging-hammer': { kind: 'result', side: 'humans', points: 2 },
  mouth: { kind: 'result', side: 'demons', points: 1 },
  'middle-burst': { kind: 'result', side: 'demons', points: 1 },
  'bottom-burst': { kind: 'result', side: 'demons', points: 1 },
};

/**
 * Its two bars. The short one is the one played.
 *
 * Joshua drew 3 against 9 and 6 against 18, which gave the humans 37% of
 * Nights. These are the nearest lengths inside the accepted lean (his
 * call, 2026-12-28): 46.3% and 48.6%.
 */
export const ASCENSION_GIANT_ICONS: Record<'short' | 'long', Record<Side, number>> = {
  short: { humans: 3, demons: 7 },
  long: { humans: 6, demons: 15 },
};
