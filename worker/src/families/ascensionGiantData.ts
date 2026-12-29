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
 * Each side's bar.
 *
 * Joshua drew 3 against 9, which gave the humans 37% of Nights and ended
 * them in four or five rounds. This is the length he settled on
 * (2026-12-28): 48.6% to the humans, and about nine rounds a Night, like
 * the other two Sheets and most other Families. The Castle's data file
 * lists the shorter and longer bars worth trying; mirror them here.
 */
export const ASCENSION_GIANT_ICONS: Record<Side, number> = { humans: 6, demons: 15 };
