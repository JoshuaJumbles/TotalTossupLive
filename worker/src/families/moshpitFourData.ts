// Written by web/scripts/prep-moshpit-assets.mjs from OGSheet4.json, a
// sheet exported from the Moshpit sheet editor. Change the sheet there and
// run the script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT_FOUR_ENTITIES: MoshpitEntity[] = [
  { name: 'Fiend', side: 'demons', strength: 4, cells: [12] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [13] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [14] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [15] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [8] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [9] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [10] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [11] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [4] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [5] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [6] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [7] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [0] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [1] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [2] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT_FOUR_ROOMS = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];
