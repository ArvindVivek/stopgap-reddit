import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { DAY, mockApi } from './mockApi';

// Every screen at every size: no text clipped or running out of its button, nothing off the screen.
// The frame is 390x512 (320x512 under 364 wide) scaled to fill the window, so these sizes also check the scaling.
const SIZES: [number, number][] = [
  [320, 480], [360, 640], [375, 667], [390, 512], [390, 844], [414, 896], [430, 932],
  [844, 390], // landscape phone
  [552, 512], // Reddit's desktop inline
  [717, 640], // the popup
  [768, 1024], [1280, 800], [1920, 1080],
];
const URL = '/#tut=0&mute=1';
const CONTACT = 'test-results/contact';

type Steps = { type: 'toggle' | 'sluice'; canal?: number }[];

/** What is wrong on the screen now. Empty when everything fits. */
async function problems(page: Page): Promise<string[]> {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const out: string[] = [];
    const frame = document.getElementById('frame') as HTMLElement;
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
    };
    // A box a reader sees: a color, a picture, a border or an outline drawn with a shadow.
    const boxed = (el: Element) => {
      const cs = getComputedStyle(el);
      return (
        (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') ||
        cs.backgroundImage !== 'none' ||
        parseFloat(cs.borderTopWidth) > 0 ||
        cs.boxShadow !== 'none'
      );
    };
    const label = (el: Element) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : ''}`;
    const walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
    const slack = 2; // scaling rounds rects by a pixel or so
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      const text = (node.textContent ?? '').trim();
      const parent = node.parentElement;
      if (!text || !parent || !shown(parent)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const t = range.getBoundingClientRect();
      if (t.width === 0) continue;
      // 1. the element that holds the text does not scroll or clip it. (Where the element draws decoration with
      //    ::before or ::after, such as the posts under a sign, its scroll size includes them, so only 2 judges it.)
      let holder: Element | null = parent;
      while (holder && getComputedStyle(holder).display === 'inline') holder = holder.parentElement;
      const decorated = holder && (getComputedStyle(holder, '::before').content !== 'none' || getComputedStyle(holder, '::after').content !== 'none');
      if (holder && !decorated) {
        if (holder.scrollWidth > holder.clientWidth + 1) out.push(`"${text}" in ${label(holder)} is wider than its box (${holder.scrollWidth} > ${holder.clientWidth})`);
        // Up and down, the font's own line (about 1.07 em tall) may stand a little over a box set to a tighter line height.
        const lineSlack = 1 + 0.12 * parseFloat(getComputedStyle(holder).fontSize);
        if (holder.scrollHeight > holder.clientHeight + lineSlack) out.push(`"${text}" in ${label(holder)} is taller than its box (${holder.scrollHeight} > ${holder.clientHeight})`);
      }
      // 2. the text sits inside the nearest box that is drawn around it. The rect of a line of text is the font's
      //    full height, a little more than the ink, so up and down get a share of the font size as slack.
      let box: Element | null = parent;
      while (box && box !== frame && !boxed(box)) box = box.parentElement;
      const b = (box ?? frame).getBoundingClientRect();
      const sy = Math.max(slack, 0.2 * parseFloat(getComputedStyle(parent).fontSize) * (b.width / ((box ?? frame) as HTMLElement).offsetWidth || 1));
      if (t.left < b.left - slack || t.right > b.right + slack || t.top < b.top - sy || t.bottom > b.bottom + sy) {
        out.push(`"${text}" runs outside its box ${label(box ?? frame)} (text ${Math.round(t.left)}-${Math.round(t.right)}, box ${Math.round(b.left)}-${Math.round(b.right)})`);
      }
    }
    // 3. no sideways scroll, and 4. every control is on the screen
    if (document.documentElement.scrollWidth > window.innerWidth) out.push('the page scrolls sideways');
    if (document.documentElement.scrollHeight > window.innerHeight) out.push('the page scrolls down');
    for (const c of Array.from(frame.querySelectorAll('button')).filter(shown)) {
      const r = c.getBoundingClientRect();
      if (r.left < -slack || r.top < -slack || r.right > window.innerWidth + slack || r.bottom > window.innerHeight + slack) out.push(`${label(c)} is off the screen`);
    }
    return out;
  });
}

async function check(page: Page, screen: string) {
  const bad = await problems(page);
  expect(bad, `${screen}: ${bad.join(' | ')}`).toEqual([]);
}

async function solve(page: Page) {
  await page.waitForSelector('#frame:not(.over) .canal');
  const steps = await page.evaluate(() => {
    const w = window as unknown as { Stopgap: { solution(d: number, level: string): Steps } };
    const level = document.getElementById('frame')?.getAttribute('data-level') ?? 'medium';
    return w.Stopgap.solution(Number(document.getElementById('day')?.textContent?.replace('#', '')), level);
  });
  for (const s of steps) {
    if (s.type === 'toggle') await page.click(`.canal[data-i="${s.canal}"]`);
    else await page.click('#main');
  }
  await page.waitForSelector('#frame.v-result', { timeout: 15_000 });
  await page.waitForTimeout(1200); // the confetti and the bag count settle
}

async function open(page: Page) {
  await page.goto(URL);
  await page.waitForSelector('body:not(.booting)');
  await page.waitForSelector('#frame.v-start');
}

SIZES.forEach(([w, h], i) => {
  const dpr = (i % 3) + 1;
  test.describe(`${w}x${h} @${dpr}x`, () => {
    test.use({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });

    test('every screen of a normal day fits', async ({ page }) => {
      await mockApi(page);
      await open(page);
      await check(page, 'levels');
      await page.click('.level[data-level="hard"]');
      await check(page, 'levels, Hard lit');
      await page.click('.level[data-level="medium"]');
      await page.click('#main');
      await page.waitForSelector('.canal');
      await check(page, 'play');
      await page.click('.canal[data-i="0"]');
      await check(page, 'play with a dam');
      await page.click('#help');
      await page.waitForSelector('.tut');
      await check(page, 'help');
      await page.click('.tut-skip');
      await page.waitForSelector('#frame:not(.over) .canal');
      await solve(page);
      mkdirSync(CONTACT, { recursive: true });
      await page.screenshot({ path: `${CONTACT}/${String(i).padStart(2, '0')}-${w}x${h}-result.png` });
      await check(page, 'result');
      await page.click('#main'); // Levels
      await check(page, 'levels with one level done');
      await page.click('.level[data-level="medium"]');
      await page.click('#main'); // Practice
      await page.waitForSelector('#frame.v-replay');
      await check(page, 'practice');
    });

    test('day one: the screens that say to come back tomorrow fit', async ({ page }) => {
      await mockApi(page, { day: 1 });
      await open(page);
      await page.click('#main'); // Play Medium
      await solve(page);
      await check(page, 'day one result');
      await page.click('#main');
      await page.click('.level[data-level="medium"]');
      await expect(page.locator('#main')).toHaveText('Back tomorrow');
      await check(page, 'day one, Back tomorrow');
      expect(DAY).toBeGreaterThan(1);
    });
  });
});

test.describe('the check itself', () => {
  test.use({ viewport: { width: 390, height: 512 } });
  test('it catches a label that runs out of its button, as "Back tomorrow" did beside Share', async ({ page }) => {
    await mockApi(page);
    await open(page);
    await page.click('#main');
    await solve(page);
    expect(await problems(page)).toEqual([]);
    // The old bug: the long label at full size in the button that shares its row with Share.
    await page.evaluate(() => {
      const main = document.getElementById('main') as HTMLElement;
      main.textContent = 'Back tomorrow';
      main.classList.remove('tight');
      main.style.fontSize = '33px';
    });
    const bad = await problems(page);
    expect(bad.some((b) => b.includes('Back tomorrow'))).toBe(true);
  });
});
