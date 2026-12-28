// Written by web/scripts/prep-moshpit-assets.mjs from "Sheet 12", a sheet
// exported from the Moshpit sheet editor. Change the sheet there and run the
// script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT16_ENTITIES: MoshpitEntity[] = [
  { name: 'Wizard', side: 'humans', strength: 4, cells: [8, 12] },
  { name: 'BigWorm', side: 'demons', strength: 3, cells: [9, 10, 13] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [14] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [15] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [11] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [4] },
  { name: 'BigWorm', side: 'demons', strength: 3, cells: [1, 2, 6] },
  { name: 'Worm', side: 'demons', strength: 1, cells: [5] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [7] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [0] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT16_ROOMS = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];
