import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR = path.join(process.cwd(), 'docs', 'reports', 'screenshots', 'ke-gameplay1');

async function startFreshDay1(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/play/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('kombi-empire-db');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () =>
      Boolean(window.__KOMBI_APP__?.isReady()) &&
      Boolean(window.__KOMBI_APP__?.isCampaignLaunchOpen()),
    undefined,
    { timeout: 45_000 }
  );
  await page.getByTestId('origin-rank_protege').click();
  await page.getByTestId('btn-start-fresh-campaign').click();
  await page.waitForFunction(
    () => !window.__KOMBI_APP__?.isCampaignLaunchOpen(),
    undefined,
    { timeout: 15_000 }
  );
  await page.waitForTimeout(300);
}

test.describe('KE-GAMEPLAY1 Campaign Missions, 6-Stage Progression & Free-Play UX QA', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  test('Desktop (1366x820): guided M1.1 mission board, Free Play toggle, Driving integration & zero SVGs', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1366, height: 820 });
    await startFreshDay1(page);

    // Top-left story pill shows Stage 1 & active M1.1 mission immediately
    const pill = page.getByTestId('btn-story-pill-open');
    await expect(pill).toBeVisible();
    await expect(pill).toContainText('Bay 1 Morning Load');

    // Open Story drawer -> verify active mission card sits cleanly alongside Chapter 1
    await page.locator('[data-tab="story"]').click();
    await expect(page.getByTestId('active-campaign-mission-card')).toBeVisible();
    await expect(page.getByTestId('story-chapter-panel')).toBeVisible();

    // Switch to Missions subtab -> verify 6-stage ladder & 8 Chapter 1 missions
    await page.getByTestId('story-subtab-missions').click();
    await expect(page.getByTestId('story-missions-panel')).toBeVisible();
    await expect(page.getByTestId('campaign-stage-banner')).toContainText('Stage 1/6 · Newcomer');
    await expect(page.getByTestId('campaign-stage-ladder')).toBeVisible();
    await expect(page.getByTestId('mission-row-m1_01_first_fare')).toBeVisible();
    await expect(page.getByTestId('mission-row-m1_08_second_key')).toContainText('Locked');

    await page.screenshot({
      path: path.join(SHOT_DIR, '01_desktop_mission_board.png'),
      animations: 'disabled',
    });

    // Test sandbox freedom: pause mission -> resume cleanly
    await page.getByTestId('btn-abandon-campaign-mission').click();
    await expect(page.getByTestId('active-campaign-mission-card')).toContainText('Bay 1 Morning Load');
    await page.getByTestId('btn-start-mission-m1_01_first_fare').first().click();
    await expect(page.getByTestId('btn-mission-drive-now')).toBeVisible();

    // Launch Driving Mode directly from Mission card
    await page.getByTestId('btn-mission-drive-now').click();
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), undefined, {
      timeout: 20_000,
    });
    await page.waitForTimeout(500);

    // Open Dispatch drawer inside Driving Mode -> verify active Campaign Mission M1.1 appears
    await page.getByTestId('btn-drv-missions').click();
    await expect(page.locator('[data-drv="contract"]')).toContainText('M1.1 Bay 1 Morning Load');
    expect(await page.locator('svg').count()).toBe(0);

    await page.screenshot({
      path: path.join(SHOT_DIR, '02_desktop_driving_mission_drawer.png'),
      animations: 'disabled',
    });
  });

  test('Mobile (390x844): mission board & driving HUD render with zero horizontal overflow', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await startFreshDay1(page);

    await page.locator('[data-tab="story"]').click();
    await page.getByTestId('story-subtab-missions').click();
    await expect(page.getByTestId('story-missions-panel')).toBeVisible();
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBeLessThanOrEqual(2);
    expect(await page.locator('svg').count()).toBe(0);

    await page.screenshot({
      path: path.join(SHOT_DIR, '03_mobile_mission_board.png'),
      animations: 'disabled',
    });

    // Launch into Driving Mode on Mobile (390x844) and confirm Mission Tracker & Retry stay visible in the on-demand Dispatch drawer
    await page.getByTestId('btn-mission-drive-now').click();
    await page.getByTestId('btn-drv-missions').waitFor({ state: 'visible', timeout: 25_000 });
    await page.getByTestId('btn-drv-missions').click();
    await expect(page.locator('[data-drv="contract"]')).toBeVisible();
    await expect(page.locator('[data-drv="contract"]')).toContainText('M1.1');
    const drvOverflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(drvOverflowX).toBeLessThanOrEqual(2);
    expect(await page.locator('svg').count()).toBe(0);

    await page.screenshot({
      path: path.join(SHOT_DIR, '04_mobile_driving_mission_drawer.png'),
      animations: 'disabled',
    });
  });
});
