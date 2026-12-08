import { describe, expect, it } from 'vitest';
import { crowdOf, statsLine } from '../../src/client/game/game';
import type { Stats } from '../../src/shared/api';

const s = (players: number, beatPct: number | null, streak: number): Stats => ({
  players,
  markCounts: { 1: 1, 2: 2, 3: players - 3 },
  beatPct,
  streak,
});

describe('the result screen numbers', () => {
  it('reads players, the share beaten and the streak', () => {
    expect(statsLine(s(13, 80, 3), true)).toBe('13 played today · you did better than 80% · streak 3');
  });
  it('drops "you did" at 320 wide so the line stays on two lines', () => {
    expect(statsLine(s(13, 80, 3), true, true)).toBe('13 played today · better than 80% · streak 3');
  });
  it('asks a logged-out player to log in in place of the streak', () => {
    expect(statsLine(s(13, 80, 0), false)).toBe('you did better than 80% · Log in to keep your streak');
    expect(statsLine(s(13, 80, 0), false, true)).toBe('you beat 80% · Log in to keep your streak');
  });
  it('leaves the comparison out when there is none', () => {
    expect(statsLine(s(5, null, 2), true)).toBe('5 played today · streak 2');
  });
  it('hands the game the real mark counts and nothing made up', () => {
    const c = crowdOf(s(13, 80, 3), true);
    expect(c).toEqual({ players: 13, counts: { 1: 1, 2: 2, 3: 10 }, line: '13 played today · you did better than 80% · streak 3' });
  });
});
