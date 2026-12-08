// The one game-specific file the server reads. See docs/DAILY-SHELL.md (when present).

export type GameConfig = {
  /** Short id, used in Redis keys and the localStorage-free record. */
  slug: string;
  /** The name players see. */
  name: string;
  /** True when a smaller score is the better day (Stopgap's score is the bags used). */
  lowerScoreIsBetter: boolean;
  /** The largest score a day can report. Scores outside 0..maxScore are refused. */
  maxScore: number;
  /** The daily post's title. */
  postTitle(day: number): string;
  /** The text Reddit shows where the app cannot run. */
  textFallback(day: number): string;
  /** The moderator menu item. devvit.json is static JSON, so it repeats these two strings; a unit
   *  test (tests/unit/config.test.ts) fails if they drift apart. */
  menuLabel: string;
  menuDescription: string;
};

export const GAME: GameConfig = {
  slug: 'stopgap',
  name: 'Stopgap',
  lowerScoreIsBetter: true,
  // Ten canals at three bags each is the most a day can cost.
  maxScore: 30,
  postTitle: (day) => `Stopgap #${day}: keep the village dry`,
  textFallback: (day) =>
    `Stopgap #${day}. Water runs from the spring to the village. Dam canals with sandbags, each canal has a price, and keep the village dry with the fewest bags. Open this post in the Reddit app or on reddit.com to play.`,
  menuLabel: "Post today's Stopgap",
  menuDescription: "Stopgap: post today's puzzle (only once per day)",
};
