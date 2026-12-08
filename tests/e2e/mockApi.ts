// A stand-in for the Devvit server behind page.route: the same /api contract, with the calls kept
// so a spec can check what the client sent.
import type { Page, Route } from '@playwright/test';
import type { DoneResponse, InitResponse, Stats } from '../../src/shared/api';

export const DAY = 3;

export const STATS: Stats = { players: 12, markCounts: { 1: 2, 2: 4, 3: 6 }, beatPct: 80, streak: 3 };

export type MockOptions = {
  /** null plays logged out. */
  username?: string | null;
  /** Answer /api/init with a server error, as when Reddit is slow or down. */
  down?: boolean;
  /** Players the server already counted before this one finishes. Default 12. */
  players?: number;
  /** Today's puzzle number as the post gives it. Default 3. */
  day?: number;
};

export type Calls = { done: unknown[]; comment: unknown[]; store: unknown[] };

export async function mockApi(page: Page, opts: MockOptions = {}): Promise<Calls> {
  const { username = 'alice', down = false, players = STATS.players, day = DAY } = opts;
  const calls: Calls = { done: [], comment: [], store: [] };
  // What the server remembers between loads of the page, as the real one does.
  let record: Record<string, unknown> = {};
  let finished = false;
  let commented = false;
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const body = route.request().postData();
    if (down) return json(route, { ok: false, error: 'down' }, 500);
    switch (url.pathname) {
      case '/api/init': {
        const init: InitResponse = { day, username, record, stats: finished ? { ...STATS, players: players + 1 } : null, commented };
        return json(route, init);
      }
      case '/api/store':
        calls.store.push(JSON.parse(body ?? 'null'));
        record = (calls.store[calls.store.length - 1] as { record: Record<string, unknown> }).record;
        return json(route, { ok: true });
      case '/api/done': {
        const sent = JSON.parse(body ?? 'null') as { score: number; mark: 1 | 2 | 3 };
        calls.done.push(sent);
        finished = true;
        const res: DoneResponse = { stats: { ...STATS, players: players + 1 } };
        return json(route, res);
      }
      case '/api/comment':
        if (!username) return json(route, { ok: false, code: 'login', error: 'login' }, 401);
        calls.comment.push(JSON.parse(body ?? 'null'));
        commented = true;
        return json(route, { ok: true, commentId: 't1_mock' });
      default:
        return json(route, { ok: false, error: 'not found' }, 404);
    }
  });
  return calls;
}
