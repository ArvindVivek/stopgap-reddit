// Stopgap's adapter to the daily shell: the scripts to load after Core, the day's real numbers handed
// to the game's result screen, and a "Share as a comment" key beside Next day.
import type { Stats } from '../../shared/api';
import type { CoreApi, Finish, Shell } from '../shell/types';
import './game.css';

/** Loaded in this order after /core/core.js. */
export const GAME_SCRIPTS = ['/game/sounds.js', '/game/logic.js', '/game/art.js', '/game/ui.js'];

/** What the game's result screen draws: the head count, the marks of everyone, and one caption. */
export type Crowd = { players: number; counts: Record<1 | 2 | 3, number>; line: string };

/** "12 played today, you did better than 80%, streak 3" in the game's plain words. */
export function statsLine(stats: Stats, loggedIn: boolean, narrow = false): string {
  // 0 means the server has no result of the viewer's to compare, or nobody was beaten: nothing to boast about.
  const beat = stats.beatPct > 0 ? stats.beatPct : null;
  // The caption has room for two lines: 34 characters each at 390 wide, 28 at 320 wide.
  if (!loggedIn) {
    // The streak prompt is long, so it replaces the head count when there is a percent to show.
    const head = beat !== null ? (narrow ? `you beat ${beat}%` : `you did better than ${beat}%`) : `${stats.players} played today`;
    return `${head} · Log in to keep your streak`;
  }
  const parts = [`${stats.players} played today`];
  // "you did" goes at 320 wide, where the full line would take three lines.
  if (beat !== null) parts.push(`${narrow ? '' : 'you did '}better than ${beat}%`);
  parts.push(`streak ${stats.streak}`);
  return parts.join(' · ');
}

export function crowdOf(stats: Stats, loggedIn: boolean, narrow = false): Crowd {
  return { players: stats.players, counts: stats.markCounts, line: statsLine(stats, loggedIn, narrow) };
}

type GameUi = { setStats(level: string, crowd: Crowd): void };

export function mountGame(shell: Shell, _core: CoreApi): void {
  const frame = document.getElementById('frame');
  const foot = document.getElementById('foot');
  const ui = (window as unknown as { StopgapUI?: GameUi }).StopgapUI;
  if (!frame || !foot) return;

  // One entry per level (the variant sent with each finish): easy, medium or hard.
  const stats: Record<string, Stats> = {};
  const shares: Record<string, string> = {};
  const finished: Record<string, boolean> = {};
  let shared = !!shell.init?.commented;
  const narrow = () => frame.dataset.w === '320';

  const key = document.createElement('button');
  key.type = 'button';
  key.id = 'share';
  key.className = 'key';
  key.hidden = true;
  foot.appendChild(key);

  const level = () => frame.dataset.level ?? 'medium';

  const render = () => {
    const lv = level();
    // No numbers means the server could not be reached, so there is nothing to share to. A practice day is never today's.
    key.hidden = !frame.classList.contains('v-result') || frame.classList.contains('v-replay') || !finished[lv] || !stats[lv];
    key.textContent = !shell.username ? 'Log in' : shared ? 'Shared' : 'Share as a comment';
    key.disabled = shared;
  };

  shell.onFinish((f: Finish) => {
    // A reopened post sends each kept finish again with restored: true; the game is already on its result.
    const lv = f.variant;
    if (!lv) return;
    finished[lv] = true;
    if (f.share) shares[lv] = f.share;
    if (f.stats) {
      stats[lv] = f.stats;
      ui?.setStats(lv, crowdOf(f.stats, !!shell.username, narrow()));
    }
    render();
  });

  key.addEventListener('click', async () => {
    if (!shell.username) {
      shell.promptLogin();
      return;
    }
    const text = shares[level()];
    if (shared || !text) return;
    key.disabled = true;
    key.textContent = 'Sharing';
    const outcome = await shell.shareAsComment(text);
    if (outcome === 'ok' || outcome === 'already') shared = true;
    else if (outcome === 'login') shell.promptLogin();
    render();
    if (outcome === 'error') key.textContent = 'Try again';
  });

  new MutationObserver(render).observe(frame, { attributes: true, attributeFilter: ['class', 'data-level'] });
  render();
}
