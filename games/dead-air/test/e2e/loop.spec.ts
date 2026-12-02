// Smoke test of the night loop (specs van-hq, highway, night-loop): Dusk on the van's dashboard (a call the build can't
// play is refused, parking, a buy, an upgrade and the one-per-dusk refusal, the gear screen with the van stash), the
// drive with one road event (the odds as in the data, a pick, the roll), arrival at the picked spot, a quick night (the
// van, the sale, dawn), then nights 2 and 3 the same way to the ending card. Keyboard and the read-only hook only.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { area, fleeFight, gameData, screenshotsDir, watchConsole, type DriveView, type DuskView } from './helpers.ts';

interface RoadOption {
  label: string;
  odds: number;
  requires?: string;
  success: unknown;
  fail?: unknown;
}
const events = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/events.json', import.meta.url)), 'utf8')) as { roadEvents: { id: string; options: RoadOption[] }[] };
const economy = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/economy.json', import.meta.url)), 'utf8')) as { shop: Record<string, number> };
const upgrades = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/upgrades.json', import.meta.url)), 'utf8')) as { upgrades: { id: string; price: number }[] };
const nights = (gameData as unknown as { nights: number }).nights;

const dusk = async (page: Page): Promise<DuskView> => {
  const d = await page.evaluate(() => window.__deadair?.dusk() ?? null);
  if (!d) throw new Error('no dusk reader');
  return d;
};
const drive = async (page: Page): Promise<DriveView> => {
  const d = await page.evaluate(() => window.__deadair?.drive() ?? null);
  if (!d) throw new Error('no drive reader');
  return d;
};
const phase = async (page: Page): Promise<string> => (await page.evaluate(() => window.__deadair?.run()))?.phase ?? '';

async function waitForDusk(page: Page, night: number): Promise<void> {
  await page.waitForFunction((n) => window.__deadair?.scene() === 'dusk' && window.__deadair.dusk()?.night === n, night, { timeout: 30_000 });
}

/** Moves to a tab (←/→) and a row (↑/↓) by id. */
async function goTo(page: Page, tab: string, rowId?: string): Promise<void> {
  // Each press is read on the scene's next frame: wait for it before the next one.
  for (let i = 0; i < 8 && (await dusk(page)).tab !== tab; i++) {
    const before = (await dusk(page)).tab;
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await dusk(page)).tab).not.toBe(before);
  }
  expect((await dusk(page)).tab).toBe(tab);
  if (rowId === undefined) return;
  const want = (await dusk(page)).rows.findIndex((r) => r.id === rowId);
  expect(want).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < 12 && (await dusk(page)).row !== want; i++) {
    const before = (await dusk(page)).row;
    await page.keyboard.press(before < want ? 'ArrowDown' : 'ArrowUp');
    await expect.poll(async () => (await dusk(page)).row).not.toBe(before);
  }
  expect((await dusk(page)).row).toBe(want);
}

/** The safest option a test can take: open, the highest odds, never a standoff or stranded either way. */
function safest(view: NonNullable<DriveView['event']>): number {
  const data = events.roadEvents.find((e) => e.id === view.id);
  let best = -1;
  view.options.forEach((o, i) => {
    const opt = data?.options[i];
    const risky = [opt?.success, opt?.fail].some((x) => typeof x === 'string');
    if (o.met && !risky && (best < 0 || o.odds > (view.options[best]?.odds ?? 0))) best = i;
  });
  if (best < 0) throw new Error(`no safe option on ${view.id}`);
  return best;
}

/** The gas station at the start of the drive: pump `gallons` (G), Enter pays and drives on. */
async function station(page: Page, gallons: number): Promise<void> {
  await page.waitForFunction(() => window.__deadair?.scene() === 'drive' && window.__deadair.drive()?.mode === 'station', null, { timeout: 15_000 });
  const gas0 = (await drive(page)).gas;
  for (let i = 0; i < gallons; i++) {
    await page.keyboard.press('g');
    await expect.poll(async () => (await drive(page)).pending).toBe(i + 1);
  }
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.drive()?.mode !== 'station');
  if (gallons > 0) expect((await drive(page)).gas).toBe(Math.round((gas0 + gallons) * 10) / 10);
}

/** The drive: the gas station, the card with the data's odds, the safest pick, the roll, drive on, arrive. */
async function theDrive(page: Page, spot: string, shot = false, gallons = 0): Promise<void> {
  await station(page, gallons);
  await page.waitForFunction(() => window.__deadair?.drive()?.mode === 'card', null, { timeout: 15_000 });
  let d = await drive(page);
  const ev = d.event;
  if (!ev) throw new Error('no road event on the card');
  const data = events.roadEvents.find((e) => e.id === ev.id);
  expect(ev.options.map((o) => o.odds)).toEqual(data?.options.map((o) => o.odds));
  expect(d.mothman).toBe(d.omen === 'mothman');
  expect(d.spot).toBe(spot);
  test.info().annotations.push({ type: 'road event', description: `${ev.id}${d.omen ? ` (omen ${d.omen})` : ''}` });
  if (d.mothman) await page.screenshot({ path: `${screenshotsDir}loop-drive-mothman.png` });
  if (shot) await page.screenshot({ path: `${screenshotsDir}loop-drive-card.png` });
  const pick = safest(ev);
  await page.keyboard.press(String(pick + 1));
  await page.waitForFunction(() => window.__deadair?.drive()?.mode === 'result');
  d = await drive(page);
  expect(d.result?.index).toBe(pick);
  expect(d.result?.odds).toBe(ev.options[pick]?.odds);
  expect(d.result?.success).toBe((d.result?.r ?? 100) < (d.result?.odds ?? 0));
  if (shot) await page.screenshot({ path: `${screenshotsDir}loop-drive-result.png` });
  await page.keyboard.press('Enter');
}

/** Arrived at the farmhouse: the Area scene at the porch. */
async function inTheArea(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__deadair?.scene() === 'area' && window.__deadair.ready(), null, { timeout: 30_000 });
  expect(await phase(page)).toBe('area');
  expect((await area(page)).room).toBe('porch');
}

/** D at the sale: the drive home (free), then the dawn card of `night`. */
async function homeToDawn(page: Page, night: number): Promise<void> {
  await page.keyboard.press('d');
  await page.waitForFunction(() => window.__deadair?.drive()?.mode === 'home', null, { timeout: 10_000 });
  await page.waitForFunction(() => window.__deadair?.sale()?.phase === 'dawn', null, { timeout: 15_000 });
  expect((await page.evaluate(() => window.__deadair?.sale()))?.report?.night).toBe(night);
}

/** A quick night: into the van (a visitor is fled), Enter ends the night, D to dawn. */
async function quickNight(page: Page, night: number): Promise<void> {
  await page.keyboard.press('Tab');
  await expect.poll(async () => phase(page)).toBe('van');
  const visit = await page
    .waitForFunction(() => window.__deadair?.scene() === 'fight', null, { timeout: 2_000 })
    .then(() => true)
    .catch(() => false);
  if (visit) await fleeFight(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'sale' && window.__deadair.sale()?.phase === 'sell');
  await homeToDawn(page, night);
}

/** Dusk of a later night: the answered calls are off the scanner; take the next one, park far, drive; the call is
 * empty (that area is not built yet): Enter goes back to the van and ends the night; D drives home to dawn. */
async function laterNight(page: Page, night: number, offered: string[]): Promise<void> {
  await waitForDusk(page, night);
  expect((await dusk(page)).rows.map((r) => r.id)).toEqual(offered);
  expect((await dusk(page)).call).toBe(offered[0]);
  await goTo(page, 'parking', 'far');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await dusk(page)).spot).toBe('far');
  await page.keyboard.press('d');
  await theDrive(page, 'far');
  await page.waitForFunction(() => window.__deadair?.drive()?.mode === 'empty', null, { timeout: 15_000 });
  if (night === 2) await page.screenshot({ path: `${screenshotsDir}loop-empty-call.png` });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'sale' && window.__deadair.sale()?.phase === 'sell');
  await homeToDawn(page, night);
}

test('the night loop: dusk choices, the drive and its event, three nights to the ending', async ({ page }) => {
  test.setTimeout(300_000);
  const problems = watchConsole(page);
  await page.goto('/?scene=dusk');
  await waitForDusk(page, 1);
  let d = await dusk(page);
  expect(d).toMatchObject({ phase: 'dusk', tab: 'calls', call: 'vance-farmhouse' });
  // The scanner hears every call; the ones without rooms are dimmed and refused.
  expect(d.rows.map((r) => [r.id, r.dim])).toEqual([
    ['vance-farmhouse', false],
    ['reyes-maze', true],
    ['pine-hollow', true],
  ]);
  await goTo(page, 'calls', 'reyes-maze');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await dusk(page)).status).toBe((gameData as unknown as { duskView: { labels: { notYet: string } } }).duskView.labels.notYet);
  expect((await dusk(page)).call).toBe('reyes-maze');
  await goTo(page, 'calls', 'vance-farmhouse');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await dusk(page)).call).toBe('vance-farmhouse');
  d = await dusk(page);
  await page.screenshot({ path: `${screenshotsDir}loop-dusk-calls.png` });
  // The mouse: a click on the first strip picks it, a second click takes the call.
  const board = (gameData as unknown as { duskView: { board: { x: number; y: number } } }).duskView.board;
  const fit = await page.evaluate(() => window.__deadair?.fit());
  const k = (fit?.cssWidth ?? 1280) / 1280;
  const at = { x: (fit?.cssLeft ?? 0) + (board.x + 20) * k, y: (fit?.cssTop ?? 0) + (board.y + 8) * k };
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await dusk(page)).row).toBe(0);
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await dusk(page)).status).toBe('');
  expect((await dusk(page)).call).toBe('vance-farmhouse');

  // Parking: the far spot.
  await goTo(page, 'parking', 'far');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await dusk(page)).spot).toBe('far');
  await page.screenshot({ path: `${screenshotsDir}loop-dusk-parking.png` });

  // The shop: one coffee at its price.
  const cash0 = (await dusk(page)).cash;
  await goTo(page, 'shop', 'coffee');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await dusk(page)).inventory['coffee']).toBe(1);
  expect((await dusk(page)).cash).toBe(cash0 - Math.round((economy.shop['coffee'] ?? 0) * 100));

  // Van works: the curtain, then a second upgrade is refused (one per dusk).
  const curtain = upgrades.upgrades.find((u) => u.id === 'curtain');
  const cash1 = (await dusk(page)).cash;
  await goTo(page, 'upgrades', 'curtain');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await dusk(page)).upgrades).toEqual(['curtain']);
  expect((await dusk(page)).cash).toBe(cash1 - (curtain?.price ?? 0) * 100);
  await goTo(page, 'upgrades', 'salt-bags');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await dusk(page)).status).toContain('upgrade');
  expect((await dusk(page)).upgrades).toEqual(['curtain']);
  await page.screenshot({ path: `${screenshotsDir}loop-dusk-upgrades.png` });

  // The gear: the bag screen with the van stash; Esc closes it.
  await page.keyboard.press('g');
  await expect.poll(async () => (await dusk(page)).bag).toMatchObject({ open: true, container: 'van' });
  await page.screenshot({ path: `${screenshotsDir}loop-dusk-gear.png` });
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await dusk(page)).bag?.open).toBe(false);
  expect((await dusk(page)).tab).toBe('upgrades');

  // D drives: the gas station (two gallons at the pump price), the road event, the roll, arrival at the far spot.
  await page.keyboard.press('d');
  await page.waitForFunction(() => window.__deadair?.drive()?.mode === 'station', null, { timeout: 15_000 });
  await page.screenshot({ path: `${screenshotsDir}loop-gas-station.png` });
  await theDrive(page, 'far', true, 2);
  await inTheArea(page);
  expect((await area(page)).log.some((e) => e.text.startsWith('walk in from the van'))).toBe(true);
  await quickNight(page, 1);

  // Nights 2 and 3: the answered farmhouse is off the scanner; the other calls are offered, one fewer each night
  // (both are empty calls in this build), then the ending card.
  const offered = [['reyes-maze', 'pine-hollow'], ['pine-hollow']];
  for (let night = 2; night <= nights; night++) {
    await page.keyboard.press('Enter');
    await laterNight(page, night, offered[night - 2] ?? []);
  }
  expect((await page.evaluate(() => window.__deadair?.sale()))?.report?.last).toBe(true);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.sale()?.phase === 'ended');
  expect((await page.evaluate(() => window.__deadair?.sale()))?.ending).not.toBeNull();
  await page.screenshot({ path: `${screenshotsDir}loop-ending.png` });
  // After the ending the tape rewinds to the VCR title.
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'title');
  expect(problems).toEqual([]);
});
