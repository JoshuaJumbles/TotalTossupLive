// Written by web/scripts/prep-moshpit-assets.mjs from OGSheet2.json, a
// sheet exported from the Moshpit sheet editor. Change the sheet there and
// run the script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT_TWO_ENTITIES: MoshpitEntity[] = [
  { name: 'Imp', side: 'demons', strength: 2, cells: [12] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [13] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [14] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [15] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [8] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [9] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [10] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [11] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [4] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [5] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [6] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [7] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [0] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [1] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [2] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT_TWO_ROOMS = [
  1, 0, 0, 0,
  1, 1, 0, 0,
  1, 1, 0, 0,
  1, 1, 1, 0,
];
