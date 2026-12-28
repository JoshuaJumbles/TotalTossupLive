// Written by web/scripts/prep-moshpit-assets.mjs from "Sheet 8", a sheet
// exported from the Moshpit sheet editor. Change the sheet there and run the
// script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT8_ENTITIES: MoshpitEntity[] = [
  { name: 'Behemoth', side: 'demons', strength: 6, cells: [13, 14], overhang: [{ row: 4, column: 1 }, { row: 4, column: 2 }] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [12] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [15] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [8] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [9] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [10] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [11] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [4] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [5] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [6] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [7] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [0] },
  { name: 'King', side: 'humans', strength: 7, cells: [1, 2], overhang: [{ row: -1, column: 2 }, { row: -1, column: 1 }] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT8_ROOMS = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];
