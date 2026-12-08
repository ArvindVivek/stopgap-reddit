# Devpost submission: Stopgap

Copy each field into the Devpost form as is.

## Project name (60 characters max)

Stopgap

## Elevator pitch (200 characters max)

A daily Reddit puzzle where water runs from a spring to a village, and you dam the canals with sandbags. Each canal has a price, so the trick is keeping the village dry with the fewest bags.

## About the project

```markdown
### Inspiration

I wanted a daily puzzle that needs no explaining, because water running downhill is something everyone already understands, and blocking it is the most natural thing in the world to try. The twist that made it a puzzle was giving every canal a price in sandbags, which means the first dry village you find usually isn't the cheapest one. That gap between "it works" and "it works on par" felt like something people would want to compare in a comment thread, and a Reddit post that comes back every morning seemed like the right home for it.

### What it does

Each day's post holds three puzzles, and each one is its own little game with its own stats and streak. Water flows from a spring at the top of a pixel-art map down to a village at the bottom, and your job is to dam the canals so it never arrives, while spending as few bags as you can. Par is shown on the map before you start, right beside your running count, so you always know the target.

- Easy has 6 or 7 canals, Medium has 7 to 10, and Hard has 10 canals with tight pars.
- You tap a canal to lay a dam on it, and the number on the canal is how many bags that dam costs.
- You press Open sluice to test your dams, and since a leak costs nothing you can fix it and try again.
- The first dry test ends the day, and your score is the bags you used against par.

When you finish, the post shows how many people played today, piles of sandbags for how everyone did, where you landed among them, and your streak. A "Share as a comment" button posts your result line straight into the thread.

### How I built it

Stopgap is a Devvit Web app. The game itself is plain JavaScript drawing on a canvas in a pixel-art style, with 30 seeded maps for each of the three levels, and every map's par is exact because it comes from pricing every possible set of dams rather than from a guess. A small Hono server stores each player's result once per day in Redis, counts how everyone did, and keeps the streak, while a scheduled task creates the daily post. The server, stats and comment sharing come from a daily shell I first built for another game, so most of my time here went into the puzzle.

### Challenges I ran into

Honestly the hardest part was making par feel fair. I price every set of dams for every map of every level, and the generator throws out any map where a lazy habit, like damming the cheapest canal on the water's route, happens to land on par.

The other challenge was fitting a readable game into a small inline frame. It runs at 390 by 512 pixels and also at 320 wide, so I kept tap targets at 48 pixels or more and text at 22 pixels or more, and a fit test checks every screen at 13 window sizes to make sure no text spills out of its box.

### Accomplishments I'm proud of

I'm proud that the whole rule fits in one line under the title, "Dam the water with the fewest bags," and yet the Hard maps still make me stop and count before I open the sluice. I'm also happy with how a leak reads, since the water's path stays damp with dots and a drop at the village, so you see where your plan failed without any red error text.

### What I learned

It turned out that rules short enough for one sentence leave a lot of room for real decisions, which was more fun to discover than I expected. On the technical side, I learned that Devvit clears local storage on each app version, so the player's record and streak had to live on the server for reopened posts to come back as they were left.

### What's next

The first thing I'd add is a view of which canals real players dammed first on each map. Showing the most common opening would turn the result screen into a conversation starter, since people love seeing that half the subreddit fell for the same cheap canal.

After that I'd like a weekly board for each level, since a single day is over in a couple of minutes and a week of results gives regulars something to chase between posts. Further out, I'd love to let moderators make their own maps for their subreddit, and because the generator can already price any map exactly and reject unfair ones, a moderator's map could get a checked par before it ever goes live.
```

## Built with

Devvit Web, TypeScript, JavaScript, Hono, Redis, Vite, Canvas, Vitest, Playwright, Kenney Tiny Town art, Pixelify Sans

## Try it out links

- App page: https://developers.reddit.com/apps/stopgap-daily (version 0.0.5)
- Test post: https://www.reddit.com/r/stopgap_daily_dev/comments/1yfq6n1
- Test subreddit: https://www.reddit.com/r/stopgap_daily_dev
- Source code: https://github.com/ArvindVivek/stopgap-reddit (public)

**Video demo link:** your YouTube link for `docs/media/demo.mp4` (the title and description are in `docs/media/YOUTUBE.md`).

## Additional info

- Reddit username: u/Individual-Job-9355
- Post title pattern: "Stopgap #N: keep the village dry"
- App page: https://developers.reddit.com/apps/stopgap-daily (version 0.0.5)
- Test post: https://www.reddit.com/r/stopgap_daily_dev/comments/1yfq6n1
- Ported from an earlier game? No, N/A.
- Original game link: N/A.

## Media

Upload `docs/media/thumbnail.png` and `docs/media/gallery-1.png` to `gallery-3.png`, each 1500 by 1000.
