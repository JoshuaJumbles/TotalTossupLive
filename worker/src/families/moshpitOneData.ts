// Written by web/scripts/prep-moshpit-assets.mjs from OGSheet1.json, a
// sheet exported from the Moshpit sheet editor. Change the sheet there and
// run the script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT_ONE_ENTITIES: MoshpitEntity[] = [
  { name: 'Imp', side: 'demons', strength: 2, cells: [12] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [13] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [14] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [15] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [8] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [9] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [10] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [11] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [4] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [5] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [6] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [7] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [0] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [1] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [2] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT_ONE_ROOMS = [
  0, 0, 0, 0,
  0, 0, 1, 1,
  0, 0, 1, 1,
  1, 1, 1, 1,
];
