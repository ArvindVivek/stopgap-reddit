import { expect, test, type Page } from '@playwright/test';
import { DAY, mockApi } from './mockApi';

// tut=0 skips the tutorial, mute=1 keeps the page silent.
const URL = '/#tut=0&mute=1';

type Steps = { type: 'toggle' | 'sluice'; canal?: number }[];

function watch(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Plays today's cheapest set, opens the sluice, and waits for the result screen. */
async function playToResult(page: Page) {
  await page.waitForSelector('#frame:not(.over) .canal');
  // The day the page is on (the server's when it answers, the calendar's when it does not).
  const steps = await page.evaluate(() => {
    const w = window as unknown as { Stopgap: { solution(d: number): Steps } };
    // The day on the sign: today's, or a practice day's.
    return w.Stopgap.solution(Number(document.getElementById('day')?.textContent?.replace('#', '')));
  });
  for (const s of steps) {
    if (s.type === 'toggle') await page.click(`.canal[data-i="${s.canal}"]`);
    else await page.click('#main');
  }
  await page.waitForSelector('#frame.v-result', { timeout: 15_000 });
}

async function noOverflow(page: Page) {
  const w = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
  expect(w.scroll).toBeLessThanOrEqual(w.inner);
}

test('a full day ends on real numbers, shares as a comment, and moves on to a practice day', async ({ page }, info) => {
  const errors = watch(page);
  const calls = await mockApi(page);
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await expect(page.locator('#day')).toHaveText(`#${DAY}`);
  await page.screenshot({ path: info.outputPath('play.png') });
  await noOverflow(page);

  await playToResult(page);
  await expect(page.locator('#headline')).not.toBeEmpty();
  expect(calls.done).toHaveLength(1);
  const narrow = (page.viewportSize()?.width ?? 390) <= 320;
  const cap = page.locator('#cap');
  await expect(cap).toHaveText(`13 played today \u00b7 ${narrow ? '' : 'you did '}better than 80% \u00b7 streak 3`);
  // Two lines at most, so the caption never runs into the piles.
  const lines = await cap.evaluate((el) => Math.round(el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight)));
  expect(lines).toBeLessThanOrEqual(2);
  // Three piles from the server's mark counts (10, 2 and 1 after this player), and "You" over the par pile.
  await expect(page.locator('.pile')).toHaveCount(3);
  await expect(page.locator('.pile .n')).toHaveText(['6', '4', '2']);
  await expect(page.locator('.pile').nth(0).locator('.you')).toHaveCount(1);
  await expect(page.locator('body')).not.toContainText(/sample players/i);
  await expect(page.locator('#main')).toHaveText('Practice');
  await expect(page.locator('#copy')).toHaveCount(0);
  const share = page.locator('#share');
  await expect(share).toBeVisible();
  await expect(share).toHaveText('Share as a comment');
  await page.screenshot({ path: info.outputPath('result.png') });
  await noOverflow(page);

  await share.click();
  await expect(share).toHaveText('Shared');
  expect(calls.comment).toHaveLength(1);
  expect((calls.comment[0] as { text: string }).text).toMatch(/^Stopgap #3: \d+ bags, par \d+/);
  await page.screenshot({ path: info.outputPath('shared.png') });

  await page.click('#main');
  await expect(page.locator('#day')).toHaveText(`#${DAY - 1}`);
  await expect(page.locator('#goal')).toContainText('Practice');
  await expect(share).toBeHidden();
  expect(errors).toEqual([]);
});

test('a finished day reopens on its result after a reload, even with the browser storage wiped', async ({ page }, info) => {
  const errors = watch(page);
  const calls = await mockApi(page);
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await playToResult(page);
  await page.waitForTimeout(900); // the bag count ticks up for 600 ms
  const headline = await page.locator('#headline').textContent();
  const bags = await page.locator('#bagsN').textContent();
  // The record reaches the server shortly after the finish; localStorage is then wiped, as a new app version does.
  await expect.poll(() => calls.store.length, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('body:not(.booting)');
  await page.waitForSelector('#frame.v-result');
  await expect(page.locator('#headline')).toHaveText(headline ?? '');
  await expect(page.locator('#bagsN')).toHaveText(bags ?? '');
  await expect(page.locator('.pile')).toHaveCount(3);
  await expect(page.locator('#share')).toHaveText('Share as a comment');
  // Share it, reload again: the server says it is shared, so the key is a disabled "Shared", never "Try again".
  await page.click('#share');
  await expect(page.locator('#share')).toHaveText('Shared');
  await page.reload();
  await page.waitForSelector('#frame.v-result');
  await expect(page.locator('#share')).toHaveText('Shared');
  await expect(page.locator('#share')).toBeDisabled();
  await expect(page.locator('#main')).toHaveText('Practice');
  expect(calls.comment).toHaveLength(1);
  await page.screenshot({ path: info.outputPath('reload.png') });
  await noOverflow(page);
  // Reopening is not a second finish: nothing more is reported.
  expect(calls.done).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('a part-played day resumes after a reload, even with the browser storage wiped', async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await page.waitForSelector('.canal');
  await page.click('.canal[data-i="0"]');
  await page.click('.canal[data-i="1"]');
  await expect(page.locator('.canal.dam')).toHaveCount(2);
  const bags = await page.locator('#count').textContent();
  await expect.poll(() => calls.store.length, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('body:not(.booting)');
  await page.waitForSelector('.canal');
  await expect(page.locator('#count')).toHaveText(bags ?? '');
  await expect(page.locator('.canal.dam')).toHaveCount(2);
  await expect(page.locator('#frame')).not.toHaveClass(/v-result/);
  expect(calls.done).toHaveLength(0);
});

test('Next day only goes to earlier days, as practice, and counts nothing', async ({ page }, info) => {
  const calls = await mockApi(page);
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await playToResult(page);
  expect(calls.done).toHaveLength(1);
  await expect(page.locator('#main')).toHaveText('Practice');
  const seen: number[] = [];
  for (let i = 0; i < 4; i++) {
    await page.click('#main');
    await expect(page.locator('#goal')).toContainText('Practice');
    const day = Number((await page.locator('#day').textContent())?.replace('#', ''));
    seen.push(day);
    expect(day).toBeLessThan(DAY); // never today's number or a later one
    await playToResult(page);
    await expect(page.locator('#share')).toBeHidden(); // a practice day is not shared
    await expect(page.locator('#piles')).toBeHidden(); // and has no community numbers
  }
  await page.screenshot({ path: info.outputPath('practice-result.png') });
  expect(seen).toEqual([2, 1, 2, 1]);
  // Nothing of it reached the server: one finish, one comment slot, and no record of an older day.
  expect(calls.done).toHaveLength(1);
  const stored = JSON.stringify(calls.store);
  expect(stored).not.toContain('stopgap:done:2');
  expect(stored).not.toContain('stopgap:done:1');
});

test('on day one there is nothing older, so the button says to come back tomorrow', async ({ page }) => {
  const calls = await mockApi(page, { day: 1 });
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await playToResult(page);
  const main = page.locator('#main');
  await expect(main).toHaveText('Back tomorrow');
  await main.click();
  await expect(page.locator('#frame')).toHaveClass(/v-result/);
  await expect(page.locator('#day')).toHaveText('#1');
  expect(calls.done).toHaveLength(1);
});

test('with only a couple of real players the panel says so instead of drawing piles', async ({ page }, info) => {
  await mockApi(page, { players: 1 });
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await playToResult(page);
  await expect(page.locator('#cap')).toHaveText("You're one of the first to play today");
  await expect(page.locator('.pile')).toHaveCount(0);
  await expect(page.locator('#share')).toBeVisible();
  await page.screenshot({ path: info.outputPath('first.png') });
  await noOverflow(page);
});

test('logged out: the game plays, and the result asks for a login', async ({ page }, info) => {
  const errors = watch(page);
  await mockApi(page, { username: null });
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await playToResult(page);
  await expect(page.locator('#cap')).toContainText('Log in to keep your streak');
  await expect(page.locator('#share')).toHaveText('Log in');
  await page.screenshot({ path: info.outputPath('logged-out.png') });
  await noOverflow(page);
  // The login prompt is Reddit's own and is not available outside Reddit; only real errors count.
  expect(errors.filter((e) => !/showLoginPrompt|Failed to load resource/.test(e))).toEqual([]);
});

test('the server is down: the game still plays from local state, with no made-up numbers', async ({ page }, info) => {
  await mockApi(page, { down: true });
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await playToResult(page);
  await expect(page.locator('#headline')).not.toBeEmpty();
  await expect(page.locator('#piles')).toBeHidden();
  await expect(page.locator('#share')).toBeHidden();
  await expect(page.locator('body')).not.toContainText(/sample players/i);
  await page.screenshot({ path: info.outputPath('offline.png') });
  await noOverflow(page);
});
