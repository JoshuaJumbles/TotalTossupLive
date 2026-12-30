import type { ChannelSnapshot } from '@total-tossup-live/shared';

/**
 * The finished Nights of the Week in progress, kept so a viewer can leaf
 * back through them.
 *
 * Each is the channel's own snapshot as it stood the moment the Night was
 * won. That is the whole trick: a snapshot is already everything a client
 * needs to draw a Sheet, so a finished Night needs no format of its own
 * and no second renderer. A client draws it with the code that drew it
 * live, and gets the Week's score as it stood that Night for free.
 *
 * One storage key a Night, not one list: a Night's state is the largest
 * thing in a snapshot, and seven of them in one value is the kind of
 * number that is fine until a Family with a bigger board arrives.
 *
 * Nothing is ever deleted. A new Week's Nights overwrite the old Week's
 * as they finish, and until they do the old ones are told apart by the
 * Season and Week they carry — see nightsOfWeek. That keeps this off the
 * Week-boundary path entirely, which is the path that has crashed before.
 */

const NIGHT_KEY_PREFIX = 'night:';

export function nightKey(nightNumber: number): string {
  return `${NIGHT_KEY_PREFIX}${nightNumber}`;
}

/** Every key a Week of this length can have written. */
export function nightKeys(nightsPerWeek: number): string[] {
  return Array.from({ length: nightsPerWeek }, (_, i) => nightKey(i + 1));
}

/**
 * Of whatever is stored, the Nights that belong to the Week the channel
 * is in now, oldest first.
 *
 * During the pause after a Week is won the channel is still "in" that
 * Week, so all of its Nights are here, the last included. Once the next
 * Week begins there are none until its first Night ends.
 */
export function nightsOfWeek(stored: Iterable<ChannelSnapshot>, now: ChannelSnapshot): ChannelSnapshot[] {
  return [...stored]
    .filter((night) => night.seasonNumber === now.seasonNumber && night.weekNumber === now.weekNumber)
    .sort((a, b) => a.nightNumber - b.nightNumber);
}
