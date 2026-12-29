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

/**
 * Each side's bar.
 *
 * Joshua drew 8 against 3, which gave the humans 56% of Nights and ended
 * them in four or five rounds. This is the length he settled on
 * (2026-12-28): 51.4% to the humans, and about nine rounds a Night, like
 * the other two Sheets and most other Families.
 *
 * If shorter or longer Nights are wanted later, the bars to reach for
 * (the Giant is this Sheet's mirror, and the Portal is even at any
 * matched length):
 *
 *   12 v 5   humans 49.9%   7.4 rounds   the nearest to even on the grid
 *   15 v 6   humans 51.4%   9.2 rounds   this one
 *   17 v 7   humans 48.9%  10.8 rounds
 *
 * One icon either side of any of them moves the odds three to five points.
 */
export const ASCENSION_CASTLE_ICONS: Record<Side, number> = { humans: 15, demons: 6 };
