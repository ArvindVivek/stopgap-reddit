// Everything about Stopgap's promo video: the words, the sounds, the music and the scripted play.
// capture.ts and tools/make-video.mjs are generic; this is the only game-specific file.
import type { Helpers, VideoConfig } from './capture.ts';

const DAY = 1; // the day of the real post: Stopgap #1

const POST = 'https://www.reddit.com/r/stopgap_daily_dev/comments/1yfq6n1';
// Numbers in captions are spelled out: the game's face draws a 5 like an S.
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n: number) => WORDS[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const config: VideoConfig = {
  slug: 'stopgap',
  name: 'Stopgap',
  pitch: 'Dam the water with the fewest bags.',
  sub: 'r/stopgap_daily_dev',
  user: 'u/Individual-Job-9355',
  postTitle: 'Stopgap #1: keep the village dry',
  postUrl: POST,
  gameUrl: '/index.html#tut=0&mute=1',
  accent: '#fdbe53',
  glow: '253, 190, 83',
  outroLine: 'New puzzle every day on Reddit',
  outroBy: 'Built on Devvit',
  // The first player of the day, as the server really answers: no one else has finished, so no invented numbers.
  api: { username: 'Individual-Job-9355', day: DAY, stats: { players: 1, markCounts: { 1: 0, 2: 0, 3: 1 }, beatPct: 100, streak: 1 } },
  soundsFile: 'public/game/sounds.js',
  // The game's own clips, at the volumes it plays them or a little louder (a video has no hardware volume).
  sfx: {
    button: { files: ['button'], volume: 0.7 },
    place: { files: ['place1', 'place2', 'place3'], volume: 0.8 },
    reveal: { files: ['reveal'], volume: 0.7 },
    hold: { files: ['hold'], volume: 0.7 },
    wrong: { files: ['wrong'], volume: 0.8 },
    right: { files: ['right'], volume: 0.8 },
    win: { files: ['win'], volume: 0.9 },
    comment: { files: ['button'], volume: 0.7 },
  },
  sfxCredit:
    'The game\'s own clips: 50 RPG sound effects by Kenney, 40 CC0 water / splash / slime SFX by rubberduck, 512 Sound Effects (8-bit style) by SubspaceAudio, and 85 Short music jingles by Kenney (all CC0). Pixelify Sans (SIL OFL) and Tiny Town by Kenney (CC0) draw the game. Full table in docs/ASSET-CREDITS.md.',
  music: { bpm: 120, root: 0, seed: 3, mood: 'bright', style: 'chip' },
  youtube: {
    title: 'Stopgap: a daily puzzle on Reddit where you dam the water (Devvit)',
    description:
      `Water runs from a spring to your village. Dam the canals with sandbags, each canal has a price, and keep the village dry with the fewest bags. A new map every day in three levels: Easy, Medium and Hard.\nPlay it in the post: ${POST}\nBuilt on Devvit for the Reddit Game of the Day hackathon.`,
    tags: ['Stopgap', 'Devvit', 'Reddit', 'puzzle game', 'daily puzzle', 'pixel art', 'web game', 'hackathon'],
  },

  async beats(h: Helpers) {
    const canal = (i: number) => h.inGame(`.canal[data-i="${i}"]`);
    const main = h.inGame('#main');
    const levelPlank = (n: string) => h.inGame(`.level[data-level="${n}"]`);

    // the cheapest set of a level today, the canals to dam in order
    const planOf = async (level: string) =>
      (await h.game.evaluate(
        ([d, lv]) => {
          const L = (window as unknown as { Stopgap: { solution(d: number, lv: string): { type: string; canal?: number }[] } }).Stopgap;
          return L.solution(d as number, lv as string).filter((s) => s.type === 'toggle').map((s) => s.canal as number);
        },
        [DAY, level] as const,
      )) as number[];

    // when the game's own water meets each dam and ends its test, from the rules (the game steps it every 55 ms)
    const floodOf = async (level: string, down: number[]) =>
      (await h.game.evaluate(
        ([d, lv, dams]) => {
          const L = (window as unknown as { Stopgap: { daySpec(d: number, lv: string): { canals: unknown[]; par: number }; flood(s: unknown, dams: number[]): { reached: boolean; villageAt: number; end: number; fills: { hit: number }[] }; bagsOf(s: unknown, dams: number[]): number } }).Stopgap;
          const spec = L.daySpec(d as number, lv as string);
          const flags = spec.canals.map((_, i) => ((dams as number[]).includes(i) ? 1 : 0));
          const f = L.flood(spec, flags);
          const tick = (p: number) => Math.ceil(p / 0.25) * 0.055 + 0.03;
          return {
            reached: f.reached,
            holds: f.fills.filter((x) => x.hit >= 0).map((x) => tick(x.hit)),
            endAt: tick(f.reached ? f.villageAt : f.end),
            bags: L.bagsOf(spec, flags),
            par: spec.par,
          };
        },
        [DAY, level, down] as const,
      )) as { reached: boolean; holds: number[]; endAt: number; bags: number; par: number };

    /** Opens the sluice for real, and logs when each sound of the test falls. */
    const sluice = async (level: string, down: number[]) => {
      const f = await floodOf(level, down);
      await h.tap(main, 'reveal');
      for (const t of f.holds) h.log('hold', { delay: t });
      if (f.reached) h.log('wrong', { delay: f.endAt });
      else {
        [0, 2, 4, 7].forEach((semi, i) => h.log('right', { delay: f.endAt + i * 0.24, semi }));
        h.log('win', { delay: f.endAt + 0.9 });
      }
      return f;
    };

    const medium = await planOf('medium');
    const hard = await planOf('hard');
    const down: number[] = [];
    const dam = async (i: number, list: number[]) => {
      await h.tap(canal(i), 'place');
      list.push(i);
    };

    // 1. the title card: the name, the pitch and a large live view of the game
    h.beat('title', 2);
    await h.wait(3600);
    await h.stage('intro', false);
    await h.wait(800);

    // 2. the post slides into the feed and is tapped open
    h.beat('feed', 2.8);
    await h.stage('slideIn');
    await h.wait(1000);
    await h.caption('A new puzzle every day');
    await h.wait(1900);
    await h.tap(h.page.locator('#go'), 'button');
    await h.stage('openApp');
    await h.wait(1100);

    // 3. how to play: the levels, then a first dam, a leak and its fix
    h.beat('levels', 2);
    await h.caption('Three levels every day');
    await h.wait(2000);
    await h.caption('Medium is picked for you');
    await h.wait(1900);
    await h.tap(main, 'button');
    await h.wait(1100);
    h.beat('how', 2);
    await h.caption('Tap a canal to dam it');
    await h.wait(700);
    await dam(medium[0]!, down);
    await h.wait(1500);
    await h.caption('The number is its cost in bags');
    await h.wait(2200);
    await h.caption('Open the sluice to test it');
    await h.wait(800);
    await sluice('medium', down); // one dam is not enough: a leak
    await h.wait(2500);
    h.beat('leak', 0.6);
    await h.caption('A leak costs nothing');
    await h.wait(1900);
    await h.caption('Add the missing dams');
    await h.wait(600);
    for (const i of medium.slice(1)) {
      await dam(i, down);
      await h.wait(500);
    }
    await h.wait(900);

    // 4. the day, to the win
    h.beat('play', 2.2);
    await h.caption('Open it again. Village dry!');
    await h.wait(700);
    const f = await sluice('medium', down);
    await h.inGame('#frame.v-result').waitFor({ state: 'visible', timeout: 15000 });
    await h.wait(300);

    // 5. the result, then the share as the player's own comment
    h.beat('result', 2.2);
    await h.caption(`${cap(word(f.bags))} bags. Par ${word(f.par)}`);
    await h.wait(2400);
    h.beat('share', 4.4);
    await h.caption('Share it as a comment');
    await h.wait(600);
    await h.tap(h.inGame('#share'), 'comment');
    await h.wait(700);
    await h.stage('comments', false);
    h.beat('comment', 1.8);
    await h.wait(3000);
    await h.stage('comments', true);
    await h.wait(1200);

    // 6. a quick Hard round: the first dams, then a jump cut to the win
    h.beat('hard', 2);
    await h.caption('Want more? Try Hard');
    await h.wait(900);
    await h.tap(main, 'button'); // Levels
    await h.wait(1000);
    await h.tap(levelPlank('hard'), 'button');
    await h.wait(900);
    await h.caption('Ten canals. Tighter pars.');
    await h.wait(700);
    await h.tap(main, 'button'); // Play Hard
    await h.wait(1000);
    h.beat('hard-map', 1.2);
    const hardDown: number[] = [];
    for (const i of hard.slice(0, -1)) {
      await dam(i, hardDown);
      await h.wait(550);
    }
    const endCut = h.cut();
    await dam(hard.at(-1)!, hardDown);
    await sluice('hard', hardDown);
    await h.inGame('#frame.v-result').waitFor({ state: 'visible', timeout: 15000 });
    endCut();
    h.log('win'); // the sting as the result arrives
    h.beat('hard-win', 1.6);
    await h.caption('Bigger map, same rules');
    await h.wait(2600);

    // 7. the closing card
    h.beat('outro', 2.8);
    await h.caption(null);
    await h.stage('outro', true);
    await h.wait(4400);
  },
};
