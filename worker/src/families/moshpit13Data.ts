// Written by web/scripts/prep-moshpit-assets.mjs from "Sheet 13", a sheet
// exported from the Moshpit sheet editor. Change the sheet there and run the
// script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT13_ENTITIES: MoshpitEntity[] = [
  { name: 'Wizard', side: 'humans', strength: 4, cells: [15], overhang: [{ row: 4, column: 3 }] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [12] },
  { name: 'Flyer', side: 'demons', strength: 3, cells: [13, 14] },
  { name: 'Wizard', side: 'demons', strength: 5, cells: [4, 8] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [9] },
  { name: 'Wizard', side: 'humans', strength: 4, cells: [6, 10] },
  { name: 'Magic Skull', side: 'demons', strength: 2, cells: [11] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [5] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [7] },
  { name: 'Flyer', side: 'demons', strength: 3, cells: [0], overhang: [{ row: -1, column: 0 }] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [1] },
  { name: 'Archer', side: 'humans', strength: 2, cells: [2] },
  { name: 'Magic Skull', side: 'demons', strength: 2, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT13_ROOMS = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];
