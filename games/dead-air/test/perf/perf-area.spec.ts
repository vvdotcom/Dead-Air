// Frame time in the Area scene (exploration Req 14.5): 60 s of walking and running, recording, the camera light, the
// stairs and the attic, both views, with Chrome's CPU throttled 4x through CDP (performance.md). Prints the numbers and
// the textures resident after the area load; asserts only that it ran. The full scripted-night test:perf is row 15b.
import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { area, openArea, screenshotsDir, walkTo } from '../e2e/helpers.ts';

declare global {
  interface Window {
    __frames?: number[];
  }
}

const SECONDS = 60;

test('Area frame time, 60 s, CPU throttled 4x', async ({ page }) => {
  test.setTimeout(240_000);
  await openArea(page);
  const loaded = await page.evaluate(() => window.__deadair?.textures());
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => {
    const frames: number[] = [];
    window.__frames = frames;
    let last = performance.now();
    const tick = (now: number): void => {
      frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const start = Date.now();
  const left = (): number => SECONDS * 1000 - (Date.now() - start);
  const hold = async (key: string, ms: number, record = false): Promise<void> => {
    if (record) await page.keyboard.down('r');
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
    if (record) await page.keyboard.up('r');
  };
  await page.keyboard.press('f');
  while (left() > 0) {
    // Living room and stairs, recording with the light on.
    await walkTo(page, 1000);
    await page.keyboard.press('w');
    await expect.poll(async () => (await area(page)).room).toBe('hall');
    await walkTo(page, 570, false);
    await page.keyboard.press('w');
    await expect.poll(async () => (await area(page)).screen).toBe('attic');
    await hold('d', 1500, true);
    await page.keyboard.press('t');
    await hold('a', 1500, true);
    await page.keyboard.press('t');
    await walkTo(page, 470, false);
    await page.keyboard.press('s');
    await expect.poll(async () => (await area(page)).screen).toBe('main');
    await walkTo(page, 875);
    await page.keyboard.press('s');
    await expect.poll(async () => (await area(page)).room).toBe('living');
    await hold('d', 1500, true);
    if (left() <= 0) break;
  }

  const frames = (await page.evaluate(() => window.__frames?.slice(5) ?? [])).sort((a, b) => a - b);
  const pick = (q: number): number => frames[Math.min(frames.length - 1, Math.floor(q * frames.length))] ?? Number.NaN;
  const textures = await page.evaluate(() => window.__deadair?.textures());
  const heap = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? -1);
  const seconds = (Date.now() - start) / 1000;
  const report = {
    seconds,
    cpuThrottle: 4,
    frames: frames.length,
    meanFps: frames.length / seconds,
    p50Ms: pick(0.5),
    p95Ms: pick(0.95),
    p99Ms: pick(0.99),
    maxMs: frames[frames.length - 1] ?? Number.NaN,
    texturesAfterLoad: loaded?.count ?? -1,
    textureMBAfterLoad: (loaded?.bytes ?? 0) / (1024 * 1024),
    textures: textures?.count ?? -1,
    textureMB: (textures?.bytes ?? 0) / (1024 * 1024),
    heapMB: heap / (1024 * 1024),
  };
  console.log(`PERF ${JSON.stringify(report)}`);
  writeFileSync(`${screenshotsDir}perf-area.json`, `${JSON.stringify(report, null, 2)}\n`);
  expect(frames.length).toBeGreaterThan(0);
});
