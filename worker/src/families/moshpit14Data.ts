// Written by web/scripts/prep-moshpit-assets.mjs from "Sheet 14", a sheet
// exported from the Moshpit sheet editor. Change the sheet there and run the
// script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT14_ENTITIES: MoshpitEntity[] = [
  { name: 'BigWorm', side: 'demons', strength: 3, cells: [13, 14], overhang: [{ row: 4, column: 2 }] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [12] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [15] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [8] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [9] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [10] },
  { name: 'Wizard', side: 'humans', strength: 4, cells: [7, 11] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [4] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [5] },
  { name: 'Wizard', side: 'demons', strength: 5, cells: [2, 6] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [0] },
  { name: 'Wizard', side: 'humans', strength: 4, cells: [1], overhang: [{ row: -1, column: 1 }] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT14_ROOMS = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];
