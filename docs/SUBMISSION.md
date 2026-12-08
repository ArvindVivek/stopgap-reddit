# Stopgap: Devpost submission

## Project name (60 characters max)

Stopgap

## Elevator pitch (200 characters max)

A daily puzzle post: water runs from a spring to a village. Dam canals with sandbags, each canal has a price, and keep the village dry with the fewest bags. One new map every day.

## About the project (350 words max)

### Inspiration

We wanted a daily puzzle that needs no explanation: water flows down, you block it. The twist is that every canal costs a different number of sandbags, so the first dry village is not always the best one. We built it for Reddit's daily habit, where a post is the game and the comments are the conversation.

### What it does

Each day's post is a small map with a spring at the top, a village at the bottom and seven to ten canals between them. Tap a canal to lay a dam, tap again to lift it. A number on each canal says how many bags a dam there costs. Press Open sluice to test your dams. A leak costs nothing, so you can try again, but the first dry test ends the day. Your score is the bags you used against par, the least any dry set can cost. Three marks: on par, one or two over, or more.

When you finish, the post shows how many people played today, how you compare, and your streak. A "Share as a comment" button posts your result line to the thread.

### How we built it

Stopgap is a Reddit Devvit Web app. The game is plain JavaScript on canvas in a pixel-art style, with a fixed 30-day set of maps made from a seed. A small Hono server on Devvit stores each player's result once per day in Redis, counts how everyone did, and keeps the streak. A scheduled task makes the daily post. The game runs inline at 390 by 512 pixels and works at 320 wide.

### Challenges

Making par fair. We solved every map by trying every set of dams, and the generator turns down maps where a lazy habit, such as damming the cheapest canal on the route, lands on par. Fitting a readable game into a small inline frame was the other one: every tap target is at least 48 pixels and the smallest text is 22 pixels.

### What we learned

Rules that fit in one sentence leave room for the decisions. Also, Devvit clears the browser's local storage on each app version, so the player's record has to live on the server.

### What's next

Real players' dam choices on the "see everyone" screen instead of sample players, a weekly board, and maps made by moderators.

## Built with

Devvit Web, TypeScript, JavaScript, Hono, Redis, Vite, Canvas, Vitest, Playwright, Kenney Tiny Town art, Pixelify Sans

## Ported?

No, N/A.

## Links

- Reddit username: u/Individual-Job-9355
- Post title pattern: "Stopgap #N: keep the village dry"
- App page: TODO https://developers.reddit.com/apps/stopgap-daily
- Test post: TODO

## Images

`docs/media/thumbnail.png` and `docs/media/gallery-1.png` to `gallery-3.png`, each 1500 by 1000.
