// Written by web/scripts/prep-moshpit-assets.mjs from OGSheet5.json, a
// sheet exported from the Moshpit sheet editor. Change the sheet there and
// run the script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT_FIVE_ENTITIES: MoshpitEntity[] = [
  { name: 'Imp', side: 'demons', strength: 2, cells: [12] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [13] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [14] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [15] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [8] },
  { name: 'Behemoth', side: 'demons', strength: 6, cells: [5, 6, 9, 10] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [11] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [4] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [7] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [0] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [1] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [2] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT_FIVE_ROOMS = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];
