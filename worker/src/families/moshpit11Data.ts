// Written by web/scripts/prep-moshpit-assets.mjs from "Sheet 11", a sheet
// exported from the Moshpit sheet editor. Change the sheet there and run the
// script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT11_ENTITIES: MoshpitEntity[] = [
  { name: 'Wizard', side: 'humans', strength: 4, cells: [12], overhang: [{ row: 4, column: 0 }] },
  { name: 'Wizard', side: 'humans', strength: 4, cells: [15], overhang: [{ row: 4, column: 3 }] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [13] },
  { name: 'Magic Skull', side: 'demons', strength: 2, cells: [14] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [8] },
  { name: 'Magic Skull', side: 'demons', strength: 2, cells: [9] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [10] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [11] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [4] },
  { name: 'Wizard', side: 'demons', strength: 5, cells: [5, 6] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [7] },
  { name: 'Magic Skull', side: 'demons', strength: 2, cells: [0] },
  { name: 'BigWorm', side: 'demons', strength: 3, cells: [2], overhang: [{ row: -1, column: 1 }, { row: -1, column: 2 }] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [1] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT11_ROOMS = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];
