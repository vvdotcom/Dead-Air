// UI test helpers: console watcher, the window.__playtest bridge, and screenshots with layout checks.
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';

export const screenshotsDir = fileURLToPath(new URL('../screenshots/', import.meta.url));

/** Minimal view of window.__playtest for the tests (the page's own type lives in shell/dev-api.ts). */
export interface Api {
  ready: boolean;
  errors(): { file: string; pointer: string; message: string }[];
  getState(): Record<string, unknown> | null;
  getLog(): { seq: number; kind: string; text: string; numbers: Record<string, unknown> }[];
  getInputs(): { type: string }[];
  dispatch(cmd: Record<string, unknown>): { accepted: boolean; reason: string | null };
  restart(seed: number): void;
}

declare global {
  interface Window {
    __playtest?: Api;
  }
}

/** Collects console errors and warnings and uncaught page errors (Req 15.3). */
export function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

export async function openPlaytest(page: Page, query = ''): Promise<void> {
  await page.goto(`/playtest/${query}`);
  await page.waitForFunction(() => window.__playtest?.ready === true);
}

export async function state<T = Record<string, unknown>>(page: Page): Promise<T> {
  return (await page.evaluate(() => window.__playtest?.getState() ?? null)) as T;
}

export async function send(page: Page, cmd: Record<string, unknown>): Promise<{ accepted: boolean; reason: string | null }> {
  const result = await page.evaluate((c) => window.__playtest?.dispatch(c) ?? { accepted: false, reason: 'no api' }, cmd);
  expect(result.reason, `${String(cmd['type'])} should be accepted`).toBeNull();
  return result;
}

export async function phase(page: Page): Promise<string> {
  return (await state<{ phase: string }>(page)).phase;
}

/** Checks the layout at 1280x720 (no page scroll, no overlap of the phase region and the debug panel), then saves a screenshot. */
export async function shot(page: Page, name: string): Promise<void> {
  const layout = await page.evaluate(() => {
    const doc = document.documentElement;
    const a = document.querySelector('#phase-wrap')?.getBoundingClientRect();
    const b = document.querySelector('#debug')?.getBoundingClientRect();
    const overlap = a && b ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : -1;
    return {
      scrollW: doc.scrollWidth,
      scrollH: doc.scrollHeight,
      w: window.innerWidth,
      h: window.innerHeight,
      overlap,
      debugVisible: !!b && b.width > 0 && b.height > 0,
    };
  });
  expect(layout.w).toBe(1280);
  expect(layout.h).toBe(720);
  expect(layout.scrollW, 'page must not scroll sideways').toBeLessThanOrEqual(layout.w);
  expect(layout.scrollH, 'page must not scroll').toBeLessThanOrEqual(layout.h);
  expect(layout.overlap, 'phase region and debug panel must not overlap').toBe(0);
  expect(layout.debugVisible, 'debug panel visible').toBe(true);
  await page.screenshot({ path: `${screenshotsDir}${name}.png` });
}

interface LoopState {
  phase: string;
  night: number;
  areas: Record<string, string>;
  drive: { eventIds: string[]; resolved: Record<string, unknown> } | null;
  pendingStandoff: unknown;
}

/** Resolves every open road card by dispatch: the first option that is accepted; closes any standoff. */
export async function resolveRoad(page: Page): Promise<void> {
  for (let guard = 0; guard < 20; guard++) {
    const s = await state<LoopState>(page);
    if (s.pendingStandoff) {
      await send(page, { type: 'standoffOutcome', outcome: 'gone' });
      continue;
    }
    if (s.phase !== 'drive' || !s.drive) return;
    const open = s.drive.eventIds.find((id) => !(id in s.drive!.resolved));
    if (!open) return;
    let done = false;
    for (let index = 0; index < 6 && !done; index++) {
      const r = await page.evaluate((c) => window.__playtest?.dispatch(c), { type: 'chooseOption', eventId: open, index });
      done = r?.accepted === true;
    }
    expect(done, `no option of ${open} could be chosen`).toBe(true);
  }
}

/** Plays the current night to the next Dusk (or the ending) by dispatch, whatever the road brings. */
export async function finishNight(page: Page): Promise<void> {
  const start = (await state<LoopState>(page)).night;
  for (let guard = 0; guard < 30; guard++) {
    const s = await state<LoopState>(page);
    if (s.phase === 'ended' || (s.phase === 'dusk' && s.night > start)) return;
    if (s.pendingStandoff) {
      await send(page, { type: 'standoffOutcome', outcome: 'gone' });
      continue;
    }
    switch (s.phase) {
      case 'dusk': {
        const areaId = Object.keys(s.areas).find((id) => s.areas[id] === 'open');
        await send(page, areaId ? { type: 'pickCall', areaId } : { type: 'skipNight' });
        break;
      }
      case 'drive':
        await resolveRoad(page);
        if ((await phase(page)) === 'drive') await send(page, { type: 'arrive' });
        break;
      case 'park':
        await send(page, { type: 'park', spotId: 'near' });
        break;
      case 'area':
        await send(page, { type: 'walkToVan' });
        break;
      case 'van':
        await send(page, { type: 'endNight' });
        break;
      case 'sell':
        await send(page, { type: 'goToDawn' });
        break;
      case 'dawn':
        await send(page, { type: 'nextNight' });
        break;
    }
  }
  throw new Error('the night did not finish');
}

/** Resolves the road cards by clicking the first enabled option of each open card; closes standoffs with "gone". */
export async function clickRoad(page: Page): Promise<void> {
  for (let guard = 0; guard < 20; guard++) {
    if (await page.locator('#overlay:not([hidden]) [data-testid="standoff-gone"]').isVisible()) {
      await page.locator('[data-testid="standoff-gone"]').click();
      continue;
    }
    if ((await phase(page)) !== 'drive') return;
    const option = page.locator('[data-event]:not([data-resolved]) button:not([disabled])').first();
    if ((await option.count()) === 0) return;
    await option.click();
  }
  throw new Error('the road did not clear');
}
