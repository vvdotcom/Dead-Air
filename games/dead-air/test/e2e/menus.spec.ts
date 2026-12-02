// Smoke test of the menus (spec menus Req 7) and the tapes (spec save-load): the VCR title, options kept across a
// reload, the VHS pause frame (HOME ONLY away from the motel), and a tape recorded at Dusk played back by Continue
// after quitting to the title from the night. Keyboard only, through the read-only hook.
import { expect, test, type Page } from '@playwright/test';
import { menu, screenshotsDir, waitForMenu, watchConsole, type DuskView } from './helpers.ts';

const dusk = async (page: Page): Promise<DuskView> => {
  const d = await page.evaluate(() => window.__deadair?.dusk() ?? null);
  if (!d) throw new Error('no dusk reader');
  return d;
};

async function pick(page: Page, index: number): Promise<void> {
  for (let i = 0; i < 12 && (await menu(page)).selected !== index; i++) {
    const before = (await menu(page)).selected;
    await page.keyboard.press(before < index ? 'ArrowDown' : 'ArrowUp');
    await expect.poll(async () => (await menu(page)).selected).not.toBe(before);
  }
  expect((await menu(page)).selected).toBe(index);
}

test('the title, options kept after a reload, keyboard only', async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto('/?scene=title');
  let m = await waitForMenu(page, 'title');
  expect(m.items).toEqual(['new', 'load', 'options']);
  await page.screenshot({ path: `${screenshotsDir}menu-title.png` });
  await pick(page, 2);
  await page.keyboard.press('Enter');
  m = await waitForMenu(page, 'options');
  const master0 = (m.settings?.['volume'] as { master: number }).master;
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => ((await menu(page)).settings?.['volume'] as { master: number }).master).toBe(Math.round((master0 - 0.05) * 100) / 100);
  // Reduce flashing on.
  await pick(page, 5);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await menu(page)).settings?.['reduceFlashing']).toBe(true);
  await page.screenshot({ path: `${screenshotsDir}menu-options.png` });
  await page.keyboard.press('Escape');
  await waitForMenu(page, 'title');
  // Kept after a reload (settings are stored apart from the tapes).
  await page.reload();
  await waitForMenu(page, 'title');
  await pick(page, 2);
  await page.keyboard.press('Enter');
  m = await waitForMenu(page, 'options');
  expect((m.settings?.['volume'] as { master: number }).master).toBe(Math.round((master0 - 0.05) * 100) / 100);
  expect(m.settings?.['reduceFlashing']).toBe(true);
  expect(problems).toEqual([]);
});

test('the pause frame in the area: HOME ONLY, Esc resumes; the clock stands still while paused', async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto('/');
  await page.waitForFunction(() => window.__deadair?.scene() === 'area' && window.__deadair.ready(), null, { timeout: 30_000 });
  await page.keyboard.press('Escape');
  const m = await waitForMenu(page, 'pause');
  expect(m.items).toEqual(['resume', 'options', 'quit']);
  expect(m.status).toBe('TAPES: HOME ONLY');
  const clock = (await page.evaluate(() => window.__deadair?.run()))?.clockSec ?? 0;
  await page.waitForTimeout(1500);
  expect((await page.evaluate(() => window.__deadair?.run()))?.clockSec).toBe(clock);
  await page.screenshot({ path: `${screenshotsDir}menu-pause.png` });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__deadair?.scene() === 'area');
  await expect.poll(async () => (await page.evaluate(() => window.__deadair?.run()))?.clockSec ?? 0, { timeout: 5000 }).toBeGreaterThan(clock);
  expect(problems).toEqual([]);
});

test('a tape: AUTO at Dusk, record TAPE 1 at the shelf, play into the night, quit to title, Continue: the same Dusk', async ({ page }) => {
  test.setTimeout(120_000);
  const problems = watchConsole(page);
  await page.goto('/?scene=dusk');
  await page.waitForFunction(() => window.__deadair?.scene() === 'dusk' && window.__deadair.dusk() !== null, null, { timeout: 30_000 });
  // AUTO is recorded at every Dusk.
  await expect.poll(async () => page.evaluate(() => window.localStorage.getItem('deadair:save:auto') !== null)).toBe(true);
  // Buy a coffee, then record TAPE 1 at the shelf (T).
  for (let i = 0; i < 2; i++) {
    const before = (await dusk(page)).tab;
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await dusk(page)).tab).not.toBe(before);
  }
  expect((await dusk(page)).tab).toBe('shop');
  const coffee = (await dusk(page)).rows.findIndex((r) => r.id === 'coffee');
  for (let i = 0; i < coffee; i++) await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await dusk(page)).row).toBe(coffee);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await dusk(page)).inventory['coffee']).toBe(1);
  const saved = await dusk(page);
  await page.keyboard.press('t');
  let m = await waitForMenu(page, 'shelf');
  expect(m.selected).toBe(1);
  await expect.poll(async () => (await menu(page)).slots?.[0]?.night).toBe(1);
  await page.keyboard.press('r');
  await expect.poll(async () => (await menu(page)).status).toBe('RECORDED ON TAPE 1');
  await expect.poll(async () => (await menu(page)).slots?.[1]?.cash).toBe(Math.round(saved.cash / 100));
  await page.screenshot({ path: `${screenshotsDir}menu-shelf.png` });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__deadair?.scene() === 'dusk');
  // Into the night: drive (the pump, then the road event), the area.
  await page.keyboard.press('d');
  await page.waitForFunction(() => window.__deadair?.drive()?.mode === 'station', null, { timeout: 15_000 });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.drive()?.mode === 'card', null, { timeout: 15_000 });
  const ev = (await page.evaluate(() => window.__deadair?.drive()))?.event;
  const open = ev?.options.findIndex((o) => o.met) ?? 0;
  await page.keyboard.press(String(open + 1));
  await page.waitForFunction(() => window.__deadair?.drive()?.mode === 'result');
  await page.keyboard.press('Enter');
  // A road standoff or a stranding may come of it; the test only needs to be out of Dusk.
  await page.waitForFunction(() => ['area', 'drive', 'standoff', 'sale'].includes(window.__deadair?.scene() ?? ''), null, { timeout: 30_000 });
  // The pause frame (Esc) away from home: HOME ONLY; QUIT TO TITLE, confirmed.
  await page.waitForFunction(() => window.__deadair?.scene() === 'area', null, { timeout: 30_000 }).catch(() => undefined);
  await page.keyboard.press('Escape');
  m = await waitForMenu(page, 'pause');
  expect(m.status).toBe('TAPES: HOME ONLY');
  await pick(page, 2);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await menu(page)).status).toContain('PROGRESS SINCE THE LAST TAPE IS LOST');
  await page.keyboard.press('Enter');
  m = await waitForMenu(page, 'title');
  await expect.poll(async () => (await menu(page)).items[0]).toBe('continue');
  await pick(page, 0);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'dusk' && window.__deadair.dusk() !== null, null, { timeout: 30_000 });
  const back = await dusk(page);
  expect(back).toMatchObject({ phase: 'dusk', night: saved.night, cash: saved.cash, gas: saved.gas, upgrades: saved.upgrades, inventory: saved.inventory });
  expect(problems).toEqual([]);
});
