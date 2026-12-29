import type { AscensionNode, Side } from '@total-tossup-live/shared';

/**
 * Castle: a siege seen from the wall. Read off Joshua's drawing
 * (Ascension/Levels/flippinGiantCastle0.png) and checked by him,
 * 2026-12-28. Panels are named for what is drawn in them.
 *
 * The demons hit harder here and the humans have the longer bar.
 */
export const ASCENSION_CASTLE_NODES: Record<string, AscensionNode> = {
  start: { kind: 'fork', high: 'catapult', mid: 'archer', low: 'gate' },

  catapult: { kind: 'fork', high: 'bomb-lands', mid: 'lit-bomb', low: 'speared-demon' },
  archer: { kind: 'fork', high: 'speared-demon', mid: 'fireball', low: 'arrowed-monster' },
  gate: { kind: 'fork', high: 'fireball', mid: 'spearman', low: 'horde' },

  'lit-bomb': { kind: 'tie', high: 'bomb-lands', low: 'skull' },
  spearman: { kind: 'tie', high: 'arrowed-monster', low: 'horde' },

  'bomb-lands': { kind: 'result', side: 'humans', points: 1 },
  'speared-demon': { kind: 'result', side: 'humans', points: 1 },
  'arrowed-monster': { kind: 'result', side: 'humans', points: 1 },
  fireball: { kind: 'result', side: 'demons', points: 2 },
  horde: { kind: 'result', side: 'demons', points: 2 },
  skull: { kind: 'result', side: 'demons', points: 7 },
};

/** The two bars Joshua drew for it. The short one is the one played. */
export const ASCENSION_CASTLE_ICONS: Record<'short' | 'long', Record<Side, number>> = {
  short: { humans: 8, demons: 3 },
  long: { humans: 16, demons: 6 },
};
