// Written by web/scripts/prep-moshpit-assets.mjs from "Sheet 15", a sheet
// exported from the Moshpit sheet editor. Change the sheet there and run the
// script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT15_ENTITIES: MoshpitEntity[] = [
  { name: 'King', side: 'humans', strength: 7, cells: [13, 14], overhang: [{ row: 4, column: 1 }, { row: 4, column: 2 }] },
  { name: 'Flyer', side: 'demons', strength: 3, cells: [8, 12] },
  { name: 'Magic Skull', side: 'demons', strength: 2, cells: [15] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [9] },
  { name: 'Magic Skull', side: 'demons', strength: 2, cells: [10] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [11] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [4] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [5] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [6] },
  { name: 'Wizard', side: 'demons', strength: 5, cells: [3, 7] },
  { name: 'BigWorm', side: 'demons', strength: 3, cells: [1], overhang: [{ row: -1, column: 0 }, { row: -1, column: 1 }] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [0] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [2] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT15_ROOMS = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];
