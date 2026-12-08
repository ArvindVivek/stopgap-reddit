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
    const w = window as unknown as { Stopgap: { solution(d: number): Steps }; Core: { opts: { day: number } } };
    return w.Stopgap.solution(w.Core.opts.day);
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

test('a full day ends on the stats line and shares as a comment', async ({ page }, info) => {
  const errors = watch(page);
  const calls = await mockApi(page);
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await expect(page.locator('#day')).toHaveText(`#${DAY}`);
  await page.screenshot({ path: info.outputPath('play.png') });
  await noOverflow(page);

  await playToResult(page);
  await expect(page.locator('#headline')).not.toBeEmpty();
  await expect(page.locator('#bagsN')).not.toBeEmpty();
  await page.screenshot({ path: info.outputPath('result.png') });
  await noOverflow(page);
  expect(calls.done).toHaveLength(1);

  await page.click('#main');
  await page.waitForSelector('#frame.v-shared');
  const narrow = (page.viewportSize()?.width ?? 390) <= 320;
  await expect(page.locator('#thread')).toHaveText(`13 played today · ${narrow ? '' : 'you did '}better than 80% · streak 3`);
  // Two lines at most, so the line never runs under the buttons below it.
  const lines = await page.locator('#thread').evaluate((el) => Math.round(el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight)));
  expect(lines).toBeLessThanOrEqual(2);
  const share = page.locator('#share');
  await expect(share).toBeVisible();
  await expect(share).toHaveText('Share as a comment');
  await page.screenshot({ path: info.outputPath('shared.png') });
  await noOverflow(page);

  await share.click();
  await expect(share).toHaveText('Shared');
  expect(calls.comment).toHaveLength(1);
  expect((calls.comment[0] as { text: string }).text).toMatch(/^Stopgap #3: \d+ bags, par \d+/);
  await page.screenshot({ path: info.outputPath('shared-after.png') });
  expect(errors).toEqual([]);
});

test('logged out: the game plays, and the shared screen asks for a login', async ({ page }, info) => {
  const errors = watch(page);
  await mockApi(page, { username: null });
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await playToResult(page);
  await page.click('#main');
  await page.waitForSelector('#frame.v-shared');
  await expect(page.locator('#thread')).toContainText('Log in to keep your streak');
  await expect(page.locator('#share')).toHaveText('Log in');
  await page.screenshot({ path: info.outputPath('logged-out.png') });
  await noOverflow(page);
  // The login prompt is Reddit's own and is not available outside Reddit; only real errors count.
  expect(errors.filter((e) => !/showLoginPrompt|Failed to load resource/.test(e))).toEqual([]);
});

test('the server is down: the game still plays from local state', async ({ page }, info) => {
  await mockApi(page, { down: true });
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await playToResult(page);
  await expect(page.locator('#headline')).not.toBeEmpty();
  await page.click('#main');
  await page.waitForSelector('#frame.v-shared');
  // With no numbers the game keeps its own question and offers no share key.
  await expect(page.locator('#thread')).toHaveText('Which dam turned out not to be needed?');
  await page.screenshot({ path: info.outputPath('offline.png') });
  await noOverflow(page);
});
