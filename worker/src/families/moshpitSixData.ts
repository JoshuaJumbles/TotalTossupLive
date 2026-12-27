// Written by web/scripts/prep-moshpit-assets.mjs from OGSheet6.json, a
// sheet exported from the Moshpit sheet editor. Change the sheet there and
// run the script again rather than editing this.

import type { MoshpitEntity } from '@total-tossup-live/shared';

/** Every fighter on the Sheet, in reading order from its top left. */
export const MOSHPIT_SIX_ENTITIES: MoshpitEntity[] = [
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [12] },
  { name: 'Behemoth', side: 'demons', strength: 6, cells: [9, 10, 13, 14] },
  { name: 'Bomber', side: 'humans', strength: 5, cells: [15] },
  { name: 'Hammer', side: 'humans', strength: 3, cells: [8] },
  { name: 'Unarmed', side: 'humans', strength: 1, cells: [11] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [4] },
  { name: 'King', side: 'humans', strength: 7, cells: [1, 2, 5, 6] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [7] },
  { name: 'Imp', side: 'demons', strength: 2, cells: [0] },
  { name: 'Fiend', side: 'demons', strength: 4, cells: [3] },
];

/** The room each cell is in, by cell number: the bottom row first. */
export const MOSHPIT_SIX_ROOMS = [
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
  0, 0, 0, 0,
];
