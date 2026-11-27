import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('docs/reports/screenshots/ke-play1');
fs.mkdirSync(OUT_DIR, { recursive: true });

const URL = process.env.KE_TEST_URL || 'http://127.0.0.1:4173/';
const PREFIX = process.env.KE_SHOT_PREFIX || 'before';

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
});

try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 820 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(URL, { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForSelector('[data-testid="btn-start-fresh-campaign"]', { timeout: 25000 });
  await page.click('[data-testid="btn-start-fresh-campaign"]');
  await page.waitForTimeout(1200);

  // 1. Management mode fresh start
  await page.screenshot({ path: path.join(OUT_DIR, `${PREFIX}_01_management_start.png`), animations: 'disabled' });

  // 2. Enter Driving Mode
  await page.click('[data-testid="btn-drive-top"]');
  await page.waitForSelector('#driving-hud:not(.hidden)', { timeout: 20000 });
  await page.waitForTimeout(3500); // allow OSM manifest + sectors + chunks to render
  await page.screenshot({ path: path.join(OUT_DIR, `${PREFIX}_02_driving_initial.png`), animations: 'disabled' });

  // 3. Drive forward briefly to inspect road markings + minimap while moving
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2200);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT_DIR, `${PREFIX}_03_driving_road_chase.png`), animations: 'disabled' });

  // 4. Switch to cockpit view to inspect road markings & sightline
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('KeyC');
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT_DIR, `${PREFIX}_04_driving_cockpit.png`), animations: 'disabled' });

  // Back to chase view
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(300);

  // Mobile viewport check
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mPage = await mobileCtx.newPage();
  await mPage.goto(URL, { waitUntil: 'networkidle', timeout: 45000 });
  await mPage.waitForSelector('[data-testid="btn-start-fresh-campaign"]', { timeout: 25000 });
  await mPage.click('[data-testid="btn-start-fresh-campaign"]');
  await mPage.waitForTimeout(1000);
  await mPage.click('[data-testid="btn-drive-top"]');
  await mPage.waitForSelector('#driving-hud:not(.hidden)', { timeout: 20000 });
  await mPage.waitForTimeout(3000);
  await mPage.screenshot({ path: path.join(OUT_DIR, `${PREFIX}_05_mobile_driving.png`), animations: 'disabled' });
  await mobileCtx.close();

  console.log(JSON.stringify({ ok: true, prefix: PREFIX, errors }, null, 2));
} finally {
  await browser.close();
}
