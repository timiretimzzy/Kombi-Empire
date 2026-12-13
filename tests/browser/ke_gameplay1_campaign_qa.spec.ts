import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR = path.join(process.cwd(), 'docs', 'reports', 'screenshots', 'ke-gameplay1');
const FIRST_SHIFT_SHOT_DIR = path.join(process.cwd(), 'docs', 'reports', 'screenshots', 'ke-first-shift1');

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
    fs.mkdirSync(FIRST_SHIFT_SHOT_DIR, { recursive: true });
  });

  test('Desktop (1366x820): guided M1.1 mission board, Free Play toggle, Driving integration & zero SVGs', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1366, height: 820 });
    await startFreshDay1(page);

    // Top-left story pill shows Stage 1 & active M1.1 mission immediately
    const pill = page.getByTestId('btn-story-pill-open');
    await expect(pill).toBeVisible();
    await expect(pill).toContainText('Bay 1 Morning Load');
    await expect(page.getByTestId('hud-onboarding-strip')).toBeHidden();
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(FIRST_SHIFT_SHOT_DIR, '01_after_management_primary_objective_1366x820.png'), animations: 'disabled' });
    }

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
    await expect(page.locator('#hud-save-toast')).not.toHaveClass(/visible/);
    const toastDrawerGeometry = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector<HTMLElement>(selector)!.getBoundingClientRect();
      const intersects = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const toast = rect('#hud-save-toast');
      const drawer = rect('#hud-drawer');
      const close = rect('#hud-drawer [data-close-drawer]');
      const primaryAction = rect('#hud-drawer [data-testid="btn-start-mission-m1_01_first_fare"]');
      const toastEl = document.querySelector<HTMLElement>('#hud-save-toast')!;
      return {
        toastVisible: toastEl.classList.contains('visible') && Number(getComputedStyle(toastEl).opacity) > 0,
        intersectsDrawer: intersects(toast, drawer),
        intersectsClose: intersects(toast, close),
        intersectsPrimaryAction: intersects(toast, primaryAction),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(toastDrawerGeometry.toastVisible).toBe(false);
    expect(toastDrawerGeometry.toastVisible && toastDrawerGeometry.intersectsDrawer).toBe(false);
    expect(toastDrawerGeometry.toastVisible && toastDrawerGeometry.intersectsClose).toBe(false);
    expect(toastDrawerGeometry.toastVisible && toastDrawerGeometry.intersectsPrimaryAction).toBe(false);
    expect(toastDrawerGeometry.overflow).toBeLessThanOrEqual(2);
    await page.locator('#hud-drawer [data-close-drawer]').click();
    await expect(page.locator('#hud-save-toast')).toHaveClass(/visible/);
    await page.locator('[data-tab="story"]').click();
    await page.getByTestId('story-subtab-missions').click();
    await page.getByTestId('btn-start-mission-m1_01_first_fare').first().click();
    await expect(page.getByTestId('btn-mission-drive-now')).toBeVisible();

    // Launch Driving Mode directly from Mission card
    await page.getByTestId('btn-mission-drive-now').click();
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), undefined, {
      timeout: 20_000,
    });
    await page.waitForTimeout(500);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(FIRST_SHIFT_SHOT_DIR, '02_driving_primary_guide.png'), animations: 'disabled' });
    }
    await expect(page.getByTestId('drv-driving-onboarding')).toBeHidden();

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
  }, testInfo) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await startFreshDay1(page);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(FIRST_SHIFT_SHOT_DIR, '02_after_mobile_management_primary_objective_390x844.png'), animations: 'disabled' });
    }

    await page.locator('[data-tab="story"]').click();
    await page.getByTestId('story-subtab-missions').click();
    await expect(page.getByTestId('story-missions-panel')).toBeVisible();
    await page.waitForTimeout(100);
    const welcomeToastState = await page.evaluate(() => {
      const toast = document.querySelector<HTMLElement>('#hud-save-toast')!;
      const drawer = document.querySelector<HTMLElement>('#hud-drawer')!;
      const action = document.querySelector<HTMLElement>('#hud-drawer [data-close-drawer]')!;
      const intersects = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const toastRect = toast.getBoundingClientRect();
      return {
        visible: toast.classList.contains('visible') && Number(getComputedStyle(toast).opacity) > 0,
        drawer: intersects(toastRect, drawer.getBoundingClientRect()),
        close: intersects(toastRect, action.getBoundingClientRect()),
      };
    });
    expect(welcomeToastState.visible && welcomeToastState.drawer).toBe(false);
    expect(welcomeToastState.visible && welcomeToastState.close).toBe(false);
    const mobileDrawer = page.locator('#hud-drawer');
    const mobileScrollMetrics = await mobileDrawer.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    expect(mobileScrollMetrics.scrollHeight).toBeGreaterThan(mobileScrollMetrics.clientHeight);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(FIRST_SHIFT_SHOT_DIR, '06_mobile_campaign_drawer_390x844.png'), animations: 'disabled' });
    }
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowX).toBeLessThanOrEqual(2);
    expect(await page.locator('svg').count()).toBe(0);

    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(180);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(2);
    const drawerAt360 = await mobileDrawer.evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
    expect(drawerAt360.scrollHeight).toBeGreaterThan(drawerAt360.clientHeight);
    await mobileDrawer.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    expect(await mobileDrawer.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.getByTestId('btn-mission-drive-now').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('btn-mission-drive-now')).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });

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
