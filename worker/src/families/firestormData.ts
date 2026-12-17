import type { CreationZone } from '@total-tossup-live/shared';

/** Firestorm's maze takes the fires 48 steps, so twelve points of four. */
export const FIRESTORM_TARGET = 12;

/** The twelve marks on the three fires, in the order of the Sheet's mark
 * art: three wounds on each, left to right, then one big one apiece that
 * puts it out. Every wound lands before any fire goes out. */
export const FIRESTORM_MARKS: CreationZone[] = [
  ...Array.from({ length: 9 }, () => ({ tier: 0 })),
  ...Array.from({ length: 3 }, () => ({ tier: 1 })),
];
