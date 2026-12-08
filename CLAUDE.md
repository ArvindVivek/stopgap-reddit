# Stopgap (Reddit Game of the Day 2026)

A daily sandbag-dam puzzle as a Devvit Web app (0.15.x), copied from the daily shell in `../birdsong` (see its `docs/DAILY-SHELL.md`). Three levels a day (Easy, Medium, Hard), each its own `variant` with its own stats.

## Layout
- `public/game/logic.js`: the rules and the seeded maps. `daySpec(day, level)` gives a level's map with exact par. Medium is the original week table, unchanged.
- `public/game/ui.js`: the page. Views: start (level screen), play, result. Talks to the shell through `window.StopgapUI` (set here, used by `src/client/game/game.ts`).
- `src/client/shell/*`, `src/server/*`: the shared daily shell. Do not edit.
- `tests/game/stopgap.test.cjs`: rules for 30 days x 3 levels. `tests/e2e/stopgap.spec.ts`: full days, reloads and practice. `tests/e2e/fit.spec.ts`: every screen at 13 sizes, text inside its box.
- e2e port 4333 (set in playwright.config.ts). `npm run gate` runs everything.

## Gotchas
- Run devvit through `npm --prefix <repo> run upload|install-sub|logs`, never `cd`. Never `pkill` by name: other games have the same file names.
- Promo video: `VIDEO_PORT=4343 npm run video` (build, capture, make). Stud Swap's capture holds the default port 4342, so a second game must set its own port or `listen` fails with EADDRINUSE. Do not run two captures at once.
- The screencast sends a frame only when something changes. On a busy machine a still scene was sampled late, so captions and results showed stale frames. `tests/e2e/video/stage.html` has a one-pixel `#pulse` that changes about ten times a second to keep frames coming. Do not remove it.
- `npm run gate` clears `test-results/`, including `test-results/video`. Copy anything you want to keep (the contact sheet is in `docs/media/`).
- A level's practice days are older days only; a later puzzle would spoil tomorrow's post.
