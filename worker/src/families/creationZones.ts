import type { CreationZone } from '@total-tossup-live/shared';
import { ZONES_PER_SIDE } from './creation';

/**
 * A side's twelve zones from one of Joshua's priority lists.
 *
 * He writes them off the numbered preview that
 * web/scripts/extract-fill-zones.mjs draws (`--preview`), as the zones'
 * printed numbers in groups: "H4 H1 H12 H9 / H8 H5 / H6 H7 / ...". Each
 * group is a tier -- everything in one is filled before anything in the
 * next, in an order shuffled fresh each Night (see creation.ts's
 * fillOrderFor). This takes the same groups, with the same 1-based
 * numbers, so a list can be checked against his by eye.
 *
 * Throws unless every zone appears exactly once: a list with a number
 * doubled or dropped is a typo, and it should stop the Sheet loading
 * rather than quietly fill two zones together.
 */
export function zonesByPriority(tiers: number[][]): CreationZone[] {
  const zones: (CreationZone | undefined)[] = Array.from({ length: ZONES_PER_SIDE }, () => undefined);
  tiers.forEach((labels, tier) => {
    for (const label of labels) {
      if (!Number.isInteger(label) || label < 1 || label > ZONES_PER_SIDE) {
        throw new Error(`Zone ${label} is not one of 1-${ZONES_PER_SIDE}`);
      }
      if (zones[label - 1]) throw new Error(`Zone ${label} is listed twice`);
      zones[label - 1] = { tier };
    }
  });
  const missing = zones.flatMap((zone, index) => (zone ? [] : [index + 1]));
  if (missing.length > 0) throw new Error(`Zone(s) ${missing.join(', ')} are not listed`);
  return zones as CreationZone[];
}

/** A side filled in one fixed order, the same every Night: a list with
 * no groups, each zone a tier of its own. */
export function zonesInOrder(labels: number[]): CreationZone[] {
  return zonesByPriority(labels.map((label) => [label]));
}

/** A side with no priorities, filled in a fully shuffled order. */
export function zonesShuffled(): CreationZone[] {
  return Array.from({ length: ZONES_PER_SIDE }, () => ({}));
}
