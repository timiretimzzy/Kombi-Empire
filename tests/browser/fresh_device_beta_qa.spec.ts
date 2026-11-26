import { expect, test } from '@playwright/test';

const SHOT_DIR = 'docs/reports/screenshots/ke-beta1/game';

test.describe('KE-BETA1 Genuine Fresh-Device First-Launch, Save Slot Protection & From-Zero Gameplay QA', () => {
  test('delivers a clean fresh-device opening, starts from zero, protects existing saves, persists across reload & works cleanly on mobile', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    // 1. Simulate a GENUINE BRAND-NEW DEVICE (zero localStorage, zero IndexedDB)
    await page.setViewportSize({ width: 1440, height: 900 });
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
      { timeout: 35_000 }
    );
    await page.waitForTimeout(300);

    // Capture 01: Brand-new device First-Launch Opening Experience!
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/01_fresh_device_opening_desktop.png` });
    }

    // 2. Name company, pick Tee's Workshop Apprentice origin, select Slot 1 & start Day 1!
    await page.getByTestId('input-company-name').fill('Dziva Express');
    await page.getByTestId('origin-mechanic_protege').click();
    await page.getByTestId('cl-slot-slot-1').click();
    await page.getByTestId('btn-start-fresh-campaign').click();

    await page.waitForFunction(() => !window.__KOMBI_APP__?.isCampaignLaunchOpen(), {
      timeout: 10_000,
    });
    await page.waitForTimeout(350);

    // Verify genuine From-Zero state (NOT inherited $11,200 / 3-kombi dev state!)
    const day1 = await page.evaluate(() => {
      const snap = window.__KOMBI_APP__!.engine.getSnapshot();
      return {
        companyName: snap.company.name,
        campaignMode: snap.company.campaignMode,
        cash: snap.company.finances.cash,
        fleetCount: snap.fleet.length,
        firstKombiName: snap.fleet[0]?.name,
        ownedRoutes: snap.routeStates.filter((r) => r.owned).length,
        tierTitle: snap.company.tierTitle,
      };
    });
    expect(day1.companyName).toBe('Dziva Express');
    expect(day1.campaignMode).toBe('fresh_beta');
    expect(day1.cash).toBe(1250);
    expect(day1.fleetCount).toBe(1);
    expect(day1.firstKombiName).toBe('First Light');
    expect(day1.ownedRoutes).toBe(1);
    expect(day1.tierTitle).toBe('Hustler');

    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/02_day1_from_zero_management.png` });
    }

    // 3. Open Cashflow -> Saves & Audio Mix Controls
    await page.locator('[data-tab="finance"]').click();
    await page.locator('[data-fin-subtab="saves"]').click();
    await expect(page.getByTestId('btn-open-new-campaign')).toBeVisible();
    await expect(page.getByTestId('audio-mix-controls')).toBeVisible();
    await page.waitForTimeout(250);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/03_saves_and_audio_mix.png` });
    }

    // 4. Verify New Campaign Overwrite Confirmation Guard protects Slot 1!
    await page.getByTestId('btn-open-new-campaign').click();
    await expect(page.getByTestId('campaign-launch-card')).toBeVisible();
    await page.getByTestId('cl-slot-slot-1').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await expect(page.getByTestId('cl-overwrite-warning')).toBeVisible();
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/04_overwrite_confirmation_guard.png` });
    }
    // Cancel without overwriting!
    await page.locator('[data-cl-action="close"]').click();
    await expect(page.getByTestId('campaign-launch-card')).toBeHidden();

    // 5. Enter Driving Mode in "First Light" & open Harare Dispatch + Mastery + Contracts drawer
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), {
      timeout: 15_000,
    });
    await page.evaluate(() => window.__KOMBI_APP__!.ensureDrivingOsmReady());
    await page.waitForTimeout(450);
    await page.getByTestId('btn-drv-missions').click();
    await page.waitForTimeout(250);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/05_driving_mastery_and_contracts.png` });
    }
    await page.locator('[data-action="close-drawer"]').click();
    await page.getByTestId('btn-exit-driving').click();

    // 6. Reload browser -> verify Returning Player skips First-Launch and auto-continues "Dziva Express"!
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () =>
        Boolean(window.__KOMBI_APP__?.isReady()) &&
        (window.__KOMBI_PERF__?.frameCount ?? 0) >= 6,
      { timeout: 35_000 }
    );
    const afterReload = await page.evaluate(() => ({
      launchOpen: window.__KOMBI_APP__!.isCampaignLaunchOpen(),
      companyName: window.__KOMBI_APP__!.engine.getSnapshot().company.name,
      fleetCount: window.__KOMBI_APP__!.engine.getSnapshot().fleet.length,
    }));
    expect(afterReload.launchOpen).toBe(false);
    expect(afterReload.companyName).toBe('Dziva Express');
    expect(afterReload.fleetCount).toBe(1);

    // 7. Mobile Fresh-Device Opening Viewport Check (390x844, zero horizontal overflow!)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.__KOMBI_APP__!.openNewCampaignModal());
    await expect(page.getByTestId('campaign-launch-card')).toBeVisible();
    await page.waitForTimeout(250);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(2);
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: `${SHOT_DIR}/06_fresh_device_opening_mobile.png` });
    }

    expect(errors).toEqual([]);
  });
});
