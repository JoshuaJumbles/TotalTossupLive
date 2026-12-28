import type { Sheet } from '@total-tossup-live/shared';
import type { Shuffle } from './families/types';

/**
 * A channel that plays its Sheets as a shuffled playlist rather than in
 * the order they are listed (see ChannelPreset.shuffled).
 *
 * A playlist, not a dice roll each Night: every Sheet comes up once
 * before any comes up twice. That matters more here than it would for a
 * fixed rotation, because a Week is a best-of and usually stops short of
 * its last Nights -- in listed order the Sheets at the end of a list as
 * long as the Week are the ones nobody sees. The playlist runs on through
 * Weeks and Seasons, so what one Week leaves unplayed opens the next.
 *
 * `remaining` is what the channel has stored of the current run through,
 * by Sheet id; empty or missing starts a fresh one. Ids are stored rather
 * than positions so that a deploy that adds, drops or reorders Sheets
 * cannot make the stored run mean something else: an id no longer on the
 * channel is skipped, and a new Sheet joins at the next shuffle.
 *
 * `lastPlayed` is the Sheet the channel is coming from, so a fresh
 * shuffle never opens with the Night that just ended.
 */
export function drawFromPlaylist(
  sheets: readonly Sheet[],
  remaining: readonly string[],
  lastPlayed: string | null,
  shuffle: Shuffle,
): { sheet: Sheet; remaining: string[] } {
  const byId = new Map(sheets.map((sheet) => [sheet.id, sheet]));
  let queue = remaining.filter((id) => byId.has(id));
  if (queue.length === 0) {
    queue = shuffle(sheets.length).map((index) => sheets[index].id);
    // The same Sheet twice running reads as the channel being stuck.
    // Sending it to the back keeps the rest of the shuffle as drawn.
    if (queue.length > 1 && queue[0] === lastPlayed) queue.push(queue.shift()!);
  }
  const [next, ...rest] = queue;
  return { sheet: byId.get(next)!, remaining: rest };
}
