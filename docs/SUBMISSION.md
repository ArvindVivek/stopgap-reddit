# Stopgap: Devpost submission

## Project name (60 characters max)

Stopgap

## Elevator pitch (200 characters max)

A daily puzzle post: water runs from a spring to a village. Dam canals with sandbags, each canal has a price, and keep the village dry with the fewest bags. One new map every day.

## About the project (350 words max)

### Inspiration

We wanted a daily puzzle that needs no explanation: water flows down, you block it. Every canal costs a different number of sandbags, so the first dry village is not always the best one. A Reddit post suits a daily habit.

### What it does

Pick Easy (6-7 canals), Medium (7-10) or Hard (10, tight pars). Each is its own puzzle with its own stats. Water runs from a spring to a village. Tap a canal to lay a dam; its number is the cost in bags. Press Open sluice to test your dams. A leak costs nothing, so try again; the first dry test ends the day. Your score is bags used against par, the least any set can cost.

When you finish, the post shows how many people played today, piles of sandbags for how everyone did, how you compare, and your streak. A "Share as a comment" button posts your result line to the thread.

### How we built it

Stopgap is a Devvit Web app. The game is plain JavaScript on canvas in a pixel-art style, with 30 seeded maps for each of three levels. A small Hono server stores each player's result once per day in Redis, counts how everyone did, and keeps the streak. A scheduled task makes the daily post. The game runs inline at 390 by 512 pixels and at 320 wide.

### Challenges

Making par fair. We price every set of dams for every map of every level, and the generator turns down maps where a lazy habit, such as damming the cheapest canal on the route, reaches par. Fitting a readable game into a small inline frame was the other: tap targets are at least 48 pixels and text at least 22.

### What we learned

Rules that fit in one sentence leave room for decisions. Devvit clears local storage on each app version, so the player's record lives on the server.

### What's next

Showing which canals real players dammed first, a weekly board, and maps made by moderators.

## Built with

Devvit Web, TypeScript, JavaScript, Hono, Redis, Vite, Canvas, Vitest, Playwright, Kenney Tiny Town art, Pixelify Sans

## Ported?

No, N/A.

## Links

- Reddit username: u/Individual-Job-9355
- Post title pattern: "Stopgap #N: keep the village dry"
- App page: https://developers.reddit.com/apps/stopgap-daily (version 0.0.5)
- Test subreddit: https://www.reddit.com/r/stopgap_daily_dev
- Test post: https://www.reddit.com/r/stopgap_daily_dev/comments/1yfq6n1
- Source: https://github.com/ArvindVivek/stopgap-reddit (public)

**Video demo link:** your YouTube link for `docs/media/demo.mp4` (title and description in `docs/media/YOUTUBE.md`).

## Images

`docs/media/thumbnail.png` and `docs/media/gallery-1.png` to `gallery-3.png`, each 1500 by 1000.
