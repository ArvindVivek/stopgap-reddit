// Stopgap's adapter to the daily shell: the scripts to load after Core, and the two Reddit touches
// drawn into the game's own shared screen: today's numbers in place of the thread prompt, and a
// "Share as a comment" key beside Next day.
import type { Stats } from '../../shared/api';
import type { CoreApi, Finish, Shell } from '../shell/types';
import './game.css';

/** Loaded in this order after /core/core.js. */
export const GAME_SCRIPTS = ['/game/sounds.js', '/game/logic.js', '/game/art.js', '/game/ui.js'];

/** "12 played today, you did better than 80%, streak 3" in the game's plain words. */
export function statsLine(stats: Stats, loggedIn: boolean, finished: boolean, narrow = false): string {
  const beat = finished && stats.beatPct !== null ? stats.beatPct : null;
  // The thread line has room for two lines: 34 characters each at 390 wide, 28 at 320 wide.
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

export function mountGame(shell: Shell, _core: CoreApi): void {
  const frame = document.getElementById('frame');
  const thread = document.getElementById('thread');
  const foot = document.getElementById('foot');
  if (!frame || !thread || !foot) return;

  const prompt = thread.textContent ?? '';
  let stats: Stats | null = shell.init?.stats ?? null;
  let share: string | null = null;
  let finished = !!shell.init?.result;
  let shared = !!shell.init?.commented;

  const key = document.createElement('button');
  key.type = 'button';
  key.id = 'share';
  key.className = 'key';
  key.hidden = true;
  foot.appendChild(key);

  const label = () => {
    if (!shell.username) return 'Log in';
    return shared ? 'Shared' : 'Share as a comment';
  };

  const render = () => {
    const onShared = frame.classList.contains('v-shared');
    // The thread line keeps the game's own question until there are numbers to show.
    thread.textContent = stats && stats.players > 0 && finished ? statsLine(stats, !!shell.username, finished, frame.dataset.w === '320') : prompt;
    // No numbers means the server could not be reached, so there is nothing to share to.
    key.hidden = !onShared || !finished || !stats;
    key.textContent = label();
    key.disabled = shared;
  };

  shell.onFinish((f: Finish) => {
    finished = true;
    if (f.stats) stats = f.stats;
    if (f.share) share = f.share;
    render();
  });

  key.addEventListener('click', async () => {
    if (!shell.username) {
      shell.promptLogin();
      return;
    }
    if (shared || !share) return;
    key.disabled = true;
    key.textContent = 'Sharing';
    const outcome = await shell.shareAsComment(share);
    if (outcome === 'ok' || outcome === 'already') {
      shared = true;
    } else if (outcome === 'login') {
      shell.promptLogin();
    }
    render();
    if (outcome === 'error') key.textContent = 'Try again';
  });

  new MutationObserver(render).observe(frame, { attributes: true, attributeFilter: ['class'] });
  render();
}
