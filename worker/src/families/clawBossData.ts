import type { CreationZone } from '@total-tossup-live/shared';

/** Claw Boss's maze takes the fighters 48 steps, so twelve points of four. */
export const CLAWBOSS_TARGET = 12;

/** The twelve marks on the four fighters, in the order of the Sheet's mark
 * art: two wounds on each, then one big one apiece that takes them out.
 * Every wound lands before any fighter goes down. */
export const CLAWBOSS_MARKS: CreationZone[] = [
  ...Array.from({ length: 8 }, () => ({ tier: 0 })),
  ...Array.from({ length: 4 }, () => ({ tier: 1 })),
];
