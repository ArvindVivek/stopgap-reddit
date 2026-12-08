import { expect, test, type Page } from '@playwright/test';
import { DAY, mockApi } from './mockApi';

// tut=0 skips the tutorial, mute=1 keeps the page silent.
const URL = '/#tut=0&mute=1';

type Steps = { type: 'toggle' | 'sluice'; canal?: number }[];
type Level = 'easy' | 'medium' | 'hard';
const NAME: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

function watch(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function noOverflow(page: Page) {
  const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
  expect(w.scroll).toBeLessThanOrEqual(w.inner);
}

/** Opens the page and waits for the level screen (or whatever the game opens on). */
async function open(page: Page) {
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
}

/** From the level screen: lights a level and starts it. */
async function startLevel(page: Page, level: Level) {
  await page.waitForSelector('#frame.v-start');
  await page.click(`.level[data-level="${level}"]`);
  await expect(page.locator('#main')).toHaveText(`Play ${NAME[level]}`);
  await page.click('#main');
  await expect(page.locator('#frame')).toHaveAttribute('data-level', level);
  await page.waitForSelector('#frame:not(.v-start):not(.over) .canal');
}

/** Plays the cheapest set of the level on show, opens the sluice, and waits for its result. */
async function playToResult(page: Page) {
  await page.waitForSelector('#frame:not(.over) .canal');
  const steps = await page.evaluate(() => {
    const w = window as unknown as { Stopgap: { solution(d: number, level: string): Steps } };
    const level = document.getElementById('frame')?.getAttribute('data-level') ?? 'medium';
    // The day on the sign: today's, or a practice day's.
    return w.Stopgap.solution(Number(document.getElementById('day')?.textContent?.replace('#', '')), level);
  });
  for (const s of steps) {
    if (s.type === 'toggle') await page.click(`.canal[data-i="${s.canal}"]`);
    else await page.click('#main');
  }
  await page.waitForSelector('#frame.v-result', { timeout: 15_000 });
}

async function playLevel(page: Page, level: Level) {
  await startLevel(page, level);
  await playToResult(page);
}

test('the level screen offers Easy, Medium and Hard with their sizes, Medium lit', async ({ page }, info) => {
  const errors = watch(page);
  await mockApi(page);
  await open(page);
  await expect(page.locator('#frame')).toHaveClass(/v-start/);
  await expect(page.locator('#day')).toHaveText(`#${DAY}`);
  await expect(page.locator('#goal')).toHaveText('Dam the water with the fewest bags.');
  await expect(page.locator('.level .nm')).toHaveText(['Easy', 'Medium', 'Hard']);
  await expect(page.locator('.level .sz')).toHaveText(['6-7 canals', '7-10 canals', '10 canals']);
  await expect(page.locator('.level.pick .nm')).toHaveText('Medium');
  await expect(page.locator('#main')).toHaveText('Play Medium');
  // The lit level looks lit: sack yellow with a dark bar on its edge; the others are plain wood.
  const look = await page.locator('.level').evaluateAll((els) => els.map((e) => ({ bg: getComputedStyle(e).backgroundColor, shadow: getComputedStyle(e).boxShadow })));
  expect(look.map((l) => l.bg)).toEqual(['rgb(234, 165, 108)', 'rgb(253, 190, 83)', 'rgb(234, 165, 108)']);
  expect(look[1]?.shadow).toMatch(/10px 0px 0px 0px inset/);
  expect(look[0]?.shadow).not.toMatch(/10px 0px 0px 0px inset/);
  await page.screenshot({ path: info.outputPath('levels.png') });
  await noOverflow(page);
  await page.click('.level[data-level="easy"]');
  await expect(page.locator('.level.pick .nm')).toHaveText('Easy');
  expect(await page.locator('.level.pick').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(253, 190, 83)');
  expect(await page.locator('.level[data-level="medium"]').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(234, 165, 108)');
  await expect(page.locator('#main')).toHaveText('Play Easy');
  await page.click('.level[data-level="hard"]');
  await expect(page.locator('#main')).toHaveText('Play Hard');
  await page.click('#main');
  await expect(page.locator('#goal')).toHaveText('Hard. Dam the water with the fewest bags.');
  await expect(page.locator('#frame')).toHaveAttribute('data-level', 'hard');
  expect(await page.locator('.canal').count()).toBe(10);
  await page.screenshot({ path: info.outputPath('hard-play.png') });
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test('each level is its own finish, with its own numbers, and shares as a comment', async ({ page }, info) => {
  const errors = watch(page);
  const calls = await mockApi(page);
  await open(page);
  const narrow = (page.viewportSize()?.width ?? 390) <= 320;
  const line = `13 played today · ${narrow ? '' : 'you did '}better than 80% · streak 3`;

  for (const level of ['medium', 'easy', 'hard'] as Level[]) {
    await playLevel(page, level);
    await expect(page.locator('#headline')).not.toBeEmpty();
    await expect(page.locator('#cap')).toHaveText(line);
    const lines = await page.locator('#cap').evaluate((el) => Math.round(el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines).toBeLessThanOrEqual(2);
    await expect(page.locator('.pile')).toHaveCount(3);
    await expect(page.locator('.pile .n')).toHaveText(['6', '4', '2']);
    await expect(page.locator('.pile').nth(0).locator('.you')).toHaveCount(1);
    await expect(page.locator('body')).not.toContainText(/sample players/i);
    await expect(page.locator('#main')).toHaveText('Levels');
    await expect(page.locator('#share')).toHaveText('Share as a comment');
    await page.screenshot({ path: info.outputPath(`result-${level}.png`) });
    await noOverflow(page);
    await page.click('#main'); // Levels
    await expect(page.locator('#frame')).toHaveClass(/v-start/);
  }
  // Three finishes, one per level, each its own variant to the server.
  expect(calls.done.map((d) => d.variant)).toEqual(['medium', 'easy', 'hard']);
  expect(calls.done.every((d) => d.day === DAY)).toBe(true);
  // The level screen marks all three done.
  await expect(page.locator('.level.got')).toHaveCount(3);
  await expect(page.locator('.level .sz').first()).toContainText('Done:');
  await page.screenshot({ path: info.outputPath('levels-done.png') });
  await noOverflow(page);

  // Share Hard's result: one comment a day, as the server allows.
  await page.click('.level[data-level="hard"]');
  await page.click('#main'); // Practice
  await expect(page.locator('#share')).toBeHidden();
  expect(calls.done).toHaveLength(3); // practice reports nothing
  expect(errors).toEqual([]);
});

test('the share line names the level and goes up as a comment once', async ({ page }) => {
  const calls = await mockApi(page);
  await open(page);
  await playLevel(page, 'hard');
  const share = page.locator('#share');
  await share.click();
  await expect(share).toHaveText('Shared');
  expect(calls.comment).toHaveLength(1);
  expect((calls.comment[0] as { text: string }).text).toMatch(/^Stopgap #3 Hard: \d+ bags, par \d+/);
});

test('a finished level reopens on its result after a reload, even with browser storage wiped', async ({ page }, info) => {
  const errors = watch(page);
  const calls = await mockApi(page);
  await open(page);
  await playLevel(page, 'easy');
  await page.click('#main');
  await playLevel(page, 'hard');
  await page.waitForTimeout(900); // the bag count ticks up for 600 ms
  const headline = await page.locator('#headline').textContent();
  const bags = await page.locator('#bagsN').textContent();
  await expect.poll(() => JSON.stringify(calls.store.at(-1) ?? ''), { timeout: 10_000 }).toContain('stopgap:done:hard');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('body:not(.booting)');
  // It reopens on the level finished last: its result, its numbers, and Share.
  await page.waitForSelector('#frame.v-result');
  await expect(page.locator('#frame')).toHaveAttribute('data-level', 'hard');
  await expect(page.locator('#headline')).toHaveText(headline ?? '');
  await expect(page.locator('#bagsN')).toHaveText(bags ?? '');
  await expect(page.locator('.pile')).toHaveCount(3);
  await expect(page.locator('#share')).toHaveText('Share as a comment');
  await page.screenshot({ path: info.outputPath('reload.png') });
  await noOverflow(page);
  // Medium was never played: it is lit and plays fresh; Easy and Hard stay done.
  await page.click('#main');
  await expect(page.locator('.level.got')).toHaveCount(2);
  await expect(page.locator('.level.pick .nm')).toHaveText('Medium');
  await expect(page.locator('#main')).toHaveText('Play Medium');
  // Reopening is not a second finish.
  expect(calls.done.map((d) => d.variant)).toEqual(['easy', 'hard']);
  expect(errors).toEqual([]);
});

test('a part-played level resumes after a reload, and the other levels stay as they were', async ({ page }) => {
  const calls = await mockApi(page);
  await open(page);
  await playLevel(page, 'medium');
  await page.click('#main');
  await startLevel(page, 'hard');
  await page.click('.canal[data-i="0"]');
  await page.click('.canal[data-i="1"]');
  await expect(page.locator('.canal.dam')).toHaveCount(2);
  await expect.poll(() => JSON.stringify(calls.store.at(-1) ?? ''), { timeout: 10_000 }).toContain('"level":"hard"');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('body:not(.booting)');
  await page.waitForSelector('.canal');
  await expect(page.locator('#frame')).toHaveAttribute('data-level', 'hard');
  await expect(page.locator('.canal.dam')).toHaveCount(2);
  await expect(page.locator('#frame')).not.toHaveClass(/v-result/);
  expect(calls.done.map((d) => d.variant)).toEqual(['medium']);
});

test('practice is per level, labeled, never a later day, and counts nothing', async ({ page }, info) => {
  const calls = await mockApi(page);
  await open(page);
  await playLevel(page, 'easy');
  await page.click('#main');
  await expect(page.locator('.level.pick .nm')).toHaveText('Medium'); // the first level not done
  await page.click('.level[data-level="easy"]');
  await expect(page.locator('#main')).toHaveText('Practice');
  const seen: number[] = [];
  for (let i = 0; i < 4; i++) {
    await page.click('#main');
    await expect(page.locator('#goal')).toContainText('Easy: dam the water, fewest bags.');
    await expect(page.locator('#goal')).toContainText('Practice');
    const day = Number((await page.locator('#day').textContent())?.replace('#', ''));
    seen.push(day);
    expect(day).toBeLessThan(DAY); // never today's number or a later one
    await playToResult(page);
    await expect(page.locator('#share')).toBeHidden(); // a practice day is not shared
    await expect(page.locator('#piles')).toBeHidden(); // and has no community numbers
    await page.click('#main'); // Levels
    await page.click('.level[data-level="easy"]');
  }
  await page.screenshot({ path: info.outputPath('practice.png') });
  expect(seen).toEqual([2, 1, 2, 1]);
  // Hard's practice starts from the newest older day again: each level has its own pointer.
  await page.click('.level[data-level="hard"]');
  await expect(page.locator('#main')).toHaveText('Play Hard'); // not done: today's is first, no practice offered
  // Nothing of it reached the server: one finish, and no record of an older day.
  expect(calls.done).toHaveLength(1);
  const stored = JSON.stringify(calls.store);
  expect(stored).not.toContain(':done:easy:2');
  expect(stored).not.toContain(':done:easy:1');
});

test('on day one there is nothing older, so a finished level says to come back tomorrow', async ({ page }) => {
  const calls = await mockApi(page, { day: 1 });
  await open(page);
  await playLevel(page, 'medium');
  await page.click('#main');
  await page.click('.level[data-level="medium"]');
  const main = page.locator('#main');
  await expect(main).toHaveText('Back tomorrow');
  await main.click();
  await expect(page.locator('#frame')).toHaveClass(/v-start/);
  await expect(page.locator('#day')).toHaveText('#1');
  expect(calls.done).toHaveLength(1);
});

test('with only a couple of real players the panel says so instead of drawing piles', async ({ page }, info) => {
  await mockApi(page, { players: 1 });
  await open(page);
  await playLevel(page, 'medium');
  await expect(page.locator('#cap')).toHaveText("You're one of the first to play today");
  await expect(page.locator('.pile')).toHaveCount(0);
  await expect(page.locator('#share')).toBeVisible();
  await page.screenshot({ path: info.outputPath('first.png') });
  await noOverflow(page);
});

test('logged out: the game plays, and the result asks for a login', async ({ page }, info) => {
  const errors = watch(page);
  await mockApi(page, { username: null });
  await open(page);
  await playLevel(page, 'medium');
  await expect(page.locator('#cap')).toContainText('Log in to keep your streak');
  await expect(page.locator('#share')).toHaveText('Log in');
  await page.screenshot({ path: info.outputPath('logged-out.png') });
  await noOverflow(page);
  // The login prompt is Reddit's own and is not available outside Reddit; only real errors count.
  expect(errors.filter((e) => !/showLoginPrompt|Failed to load resource/.test(e))).toEqual([]);
});

test('the server is down: every level still plays from local state, with no made-up numbers', async ({ page }, info) => {
  await mockApi(page, { down: true });
  await open(page);
  await playLevel(page, 'easy');
  await expect(page.locator('#headline')).not.toBeEmpty();
  await expect(page.locator('#piles')).toBeHidden();
  await expect(page.locator('#share')).toBeHidden();
  await expect(page.locator('body')).not.toContainText(/sample players/i);
  await page.screenshot({ path: info.outputPath('offline.png') });
  await noOverflow(page);
});
