# Stopgap for Reddit

A daily sandbag-dam puzzle as a Reddit post (Devvit Web 0.15.6, app `stopgap-daily`). Water runs from a spring to a village. Lay sandbags on the canals to keep the village dry: each canal costs some bags, and the goal is to use as few as you can. Each day has three maps, Easy, Medium and Hard, and they are the same for everyone. Your streak and the subreddit's results are kept for each level.

- The game: `public/game/` (rules and seeded maps in `logic.js`, page in `ui.js`). Design notes are in `docs/STOPGAP-NOTES.md`.
- The daily shell (server, bridge, stats, comments) comes from Birdsong for Reddit: https://github.com/ArvindVivek/birdsong-reddit (`docs/DAILY-SHELL.md`).
- Hackathon submission copy: `docs/SUBMISSION.md`. Art and sound credits: `docs/ASSET-CREDITS.md`.

```
npm install
npm run gate         # game rules, Vitest, types, lint, build, Playwright
npm run upload       # devvit upload
npm run install-sub -- <private subreddit>
VIDEO_PORT=4343 npm run video   # the promo video, written to docs/media/demo.mp4
```
