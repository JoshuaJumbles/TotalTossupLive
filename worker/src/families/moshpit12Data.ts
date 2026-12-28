// Written by web/scripts/prep-moshpit-assets.mjs from "Sheet 12", a sheet
// exported from the Moshpit sheet editor. Change the sheet there and run the
// script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT12_ENTITIES: MoshpitEntity[] = [
  { name: 'Hammer', side: 'humans', strength: 3, cells: [12] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [13] },
  { name: 'Wizard', side: 'humans', strength: 4, cells: [10, 14] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [15] },
  { name: 'Flyer', side: 'demons', strength: 3, cells: [4, 8] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [9] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [11] },
  { name: 'Wizard', side: 'humans', strength: 4, cells: [1, 5] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [6] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [7] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [0] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [2] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT12_ROOMS = [
  1, 1, 0, 0,
  1, 1, 1, 0,
  1, 0, 0, 0,
  1, 1, 0, 0,
];
