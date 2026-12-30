import type { Sheet } from '@total-tossup-live/shared';
import { describe, expect, it } from 'vitest';
import { drawFromPlaylist } from './playlist';
import { BATTLE_PRESET, MOSHPIT_PRESET, PRODUCTION_PRESET } from './presets';

// Only the id matters to a playlist.
const sheet = (id: string): Sheet => ({ id, familyId: 'bestof', name: id, style: 'simple', config: { familyId: 'bestof' } });
const SHEETS = ['a', 'b', 'c', 'd'].map(sheet);
const inOrder = (n: number) => Array.from({ length: n }, (_, i) => i);
const reversed = (n: number) => inOrder(n).reverse();

/** Plays `nights` Nights from a fresh channel, as the coordinator would. */
function play(sheets: Sheet[], nights: number, shuffle: (n: number) => number[]) {
  const played: string[] = [];
  let remaining: string[] = [];
  for (let night = 0; night < nights; night++) {
    const draw = drawFromPlaylist(sheets, remaining, played.at(-1) ?? null, shuffle);
    played.push(draw.sheet.id);
    remaining = draw.remaining;
  }
  return played;
}

describe('drawFromPlaylist', () => {
  it('deals a fresh shuffle when nothing is stored', () => {
    const draw = drawFromPlaylist(SHEETS, [], null, reversed);
    expect(draw.sheet.id).toBe('d');
    expect(draw.remaining).toEqual(['c', 'b', 'a']);
  });

  it('plays what is left before shuffling again', () => {
    const draw = drawFromPlaylist(SHEETS, ['b', 'a'], 'c', reversed);
    expect(draw.sheet.id).toBe('b');
    expect(draw.remaining).toEqual(['a']);
  });

  it('plays every Sheet once before any Sheet twice', () => {
    const played = play(SHEETS, 12, reversed);
    for (const run of [played.slice(0, 4), played.slice(4, 8), played.slice(8, 12)]) {
      expect([...run].sort()).toEqual(['a', 'b', 'c', 'd']);
    }
  });

  it('never opens a new shuffle with the Sheet that just played', () => {
    // A shuffle that would open with it: it goes to the back instead,
    // and the rest keep the order they were drawn in.
    const first = drawFromPlaylist(SHEETS, [], 'd', () => [3, 1, 2, 0]);
    expect(first.sheet.id).toBe('b');
    expect(first.remaining).toEqual(['c', 'a', 'd']);

    // The same shuffle every time ends each run on the Sheet the next
    // would open with.
    const played = play(SHEETS, 40, reversed);
    for (let night = 1; night < played.length; night++) expect(played[night]).not.toBe(played[night - 1]);
  });

  it('repeats a lone Sheet rather than having nothing to play', () => {
    expect(play([sheet('only')], 3, inOrder)).toEqual(['only', 'only', 'only']);
  });

  it('skips a stored Sheet the channel no longer has', () => {
    const draw = drawFromPlaylist(SHEETS, ['gone', 'c', 'also-gone', 'a'], 'b', inOrder);
    expect(draw.sheet.id).toBe('c');
    expect(draw.remaining).toEqual(['a']);
    // And shuffles afresh if none of what was stored is left.
    expect(drawFromPlaylist(SHEETS, ['gone'], null, inOrder).sheet.id).toBe('a');
  });
});

describe('which channels shuffle', () => {
  it('is Moshpit, whose Sheets are a pool rather than a running order', () => {
    expect(MOSHPIT_PRESET.shuffled).toBe(true);
  });

  it('is the main channel, which draws from every Family', () => {
    expect(PRODUCTION_PRESET.shuffled).toBe(true);
  });

  it('is not Battle, whose Nights escalate in the order listed', () => {
    expect(BATTLE_PRESET.shuffled).toBeFalsy();
  });
});
