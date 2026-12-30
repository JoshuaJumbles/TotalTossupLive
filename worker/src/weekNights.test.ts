import { describe, expect, it } from 'vitest';
import type { ChannelSnapshot } from '@total-tossup-live/shared';
import { nightKey, nightKeys, nightsOfWeek } from './weekNights';

function night(seasonNumber: number, weekNumber: number, nightNumber: number): ChannelSnapshot {
  return { seasonNumber, weekNumber, nightNumber } as ChannelSnapshot;
}

describe('the finished Nights of a Week', () => {
  it('has a key for each Night a Week can run to', () => {
    expect(nightKeys(3)).toEqual([nightKey(1), nightKey(2), nightKey(3)]);
    expect(new Set(nightKeys(7)).size).toBe(7);
  });

  it('keeps the Nights of the Week the channel is in, oldest first', () => {
    const stored = [night(4, 2, 3), night(4, 2, 1), night(4, 2, 2)];
    expect(nightsOfWeek(stored, night(4, 2, 4)).map((n) => n.nightNumber)).toEqual([1, 2, 3]);
  });

  it('leaves out what an earlier Week left behind', () => {
    // Week 2 ran to five Nights; Week 3 has finished two, which have
    // overwritten Nights 1 and 2 and nothing else.
    const stored = [night(4, 3, 1), night(4, 3, 2), night(4, 2, 3), night(4, 2, 4), night(4, 2, 5)];
    expect(nightsOfWeek(stored, night(4, 3, 3)).map((n) => n.nightNumber)).toEqual([1, 2]);
  });

  it('does not mistake the same Week of another Season for this one', () => {
    expect(nightsOfWeek([night(3, 1, 1), night(3, 1, 2)], night(4, 1, 1))).toEqual([]);
  });

  it('has the last Night while the Week it won is still up', () => {
    // week_won: the Week number has not moved on yet.
    const stored = [night(4, 2, 1), night(4, 2, 2), night(4, 2, 3), night(4, 2, 4)];
    expect(nightsOfWeek(stored, night(4, 2, 4)).map((n) => n.nightNumber)).toEqual([1, 2, 3, 4]);
  });
});
