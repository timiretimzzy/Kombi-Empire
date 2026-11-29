import { expect, test } from '@playwright/test';

interface KombiAppHandle {
  isReady: () => boolean;
  isCampaignLaunchOpen: () => boolean;
  openGarage: (vehicleId?: string, mode?: 'inspect' | 'dealership') => void;
  closeGarage: () => void;
  selectVehicle: (id: string, focusCamera?: boolean) => void;
  clearSelection: () => void;
  setTimeMinutes: (minuteOfDay: number) => void;
  engine: {
    setPaused: (p: boolean) => void;
    getFleet: () => Array<{ id: string }>;
  };
}

interface KombiPerfHandle {
  frameCount: number;
}

const STAGE =
  (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.KE_VD1_STAGE === 'before'
    ? 'before'
    : 'after';

test.describe(`KE-VD1 Visual Identity & UI QA (${STAGE})`, () => {
  test('captures desktop & mobile UI regression screenshots and verifies KE-VD1 typography/layout gates', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium',
      'KE-VD1 visual QA suite runs on Desktop Chrome (with explicit desktop + mobile viewports)'
    );

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const outDir = `docs/reports/screenshots/ke-vd1/${STAGE}`;

    // --- DESKTOP 1280x720 ---
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });

    // The real /play route opens the campaign launcher for a fresh device.
    // Complete Day 1 before exercising management UI; do not force app state.
    await page.evaluate(async () => {
      localStorage.clear();
      sessionStorage.clear();
      await new Promise<void>((resolve) => {
        const request = indexedDB.deleteDatabase('kombi-empire-db');
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
        request.onblocked = () => resolve();
      });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => {
        const app = (window as unknown as { __KOMBI_APP__?: KombiAppHandle }).__KOMBI_APP__;
        return Boolean(app?.isReady() && app.isCampaignLaunchOpen());
      },
      { timeout: 45_000 }
    );
    await page.getByTestId('input-company-name').fill('VD1 Visual QA');
    await page.getByTestId('origin-mechanic_protege').click();
    await page.getByTestId('cl-slot-slot-1').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.waitForFunction(
      () =>
        !(window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__.isCampaignLaunchOpen(),
      { timeout: 15_000 }
    );

    await page.waitForFunction(
      () => {
        const w = window as unknown as {
          __KOMBI_APP__?: KombiAppHandle;
          __KOMBI_PERF__?: KombiPerfHandle;
        };
        return Boolean(w.__KOMBI_APP__?.isReady()) && (w.__KOMBI_PERF__?.frameCount ?? 0) >= 8;
      },
      { timeout: 30_000 }
    );
    const firstVehicleId = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      return app.engine.getFleet()[0]?.id ?? '';
    });
    expect(firstVehicleId, 'fresh campaign must own a starter kombi').not.toBe('');

    await page.evaluate(async () => {
      await document.fonts.ready;
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.engine.setPaused(true);
      app.setTimeMinutes(10 * 60 + 30);
    });
    await page.waitForTimeout(250);

    // 1. Desktop Main HUD + Harare City
    await page.screenshot({ path: `${outDir}/01_desktop_hud_city.png` });

    // 2. Desktop Selected Vehicle Inspector
    await page.evaluate((vehicleId) => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.selectVehicle(vehicleId, true);
    }, firstVehicleId);
    await expect(page.getByTestId('hud-inspector')).toBeVisible();
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${outDir}/02_desktop_vehicle_inspector.png` });

    // 3. Desktop Garage Inspect & Customize
    await page.evaluate((vehicleId) => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.openGarage(vehicleId, 'inspect');
    }, firstVehicleId);
    await expect(page.getByTestId('vehicle-inspector-canvas')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${outDir}/03_desktop_garage_inspect.png` });

    // 4. Desktop Garage Dealership
    await page.getByTestId('garage-tab-dealership').click();
    await expect(page.getByTestId('dealer-card-standard_hiace')).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${outDir}/04_desktop_garage_dealership.png` });

    // Close Garage
    await page.getByTestId('garage-close').click();
    await page.waitForTimeout(160);

    // 5. Desktop Construction Drawer + Central Rank Inspector
    await page.getByTestId('nav-rank').click();
    await page.waitForTimeout(160);
    await page.getByTestId('nav-build').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${outDir}/05_desktop_build_and_rank.png` });

    // 6. Desktop Finance / Cashflow Ledger
    await page.getByTestId('nav-finance').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${outDir}/06_desktop_finance_ledger.png` });

    // Automated KE-VD1 Typography, Self-Hosted Fonts & Overflow Gates (enforced on 'after')
    if (STAGE === 'after') {
      const audit = await page.evaluate(async () => {
        await document.fonts.ready;
        const loadedFamilies = Array.from(document.fonts)
          .filter((f) => f.status === 'loaded')
          .map((f) => f.family.replace(/['"]/g, ''));
        const cashSize = parseFloat(
          getComputedStyle(document.querySelector('#hud-cash-val')!).fontSize
        );
        const panelHeading = document.querySelector('.panel-header h3');
        const panelHeadingSize = panelHeading
          ? parseFloat(getComputedStyle(panelHeading).fontSize)
          : 0;
        const kpiLabelSize = parseFloat(
          getComputedStyle(document.querySelector('.kpi-label')!).fontSize
        );
        const navLabelSize = parseFloat(
          getComputedStyle(document.querySelector('.nav-label')!).fontSize
        );
        const bodySize = parseFloat(getComputedStyle(document.body).fontSize);
        const topbarRect = document.querySelector('.hud-topbar')!.getBoundingClientRect();
        return {
          loadedFamilies: Array.from(new Set(loadedFamilies)),
          cashSize,
          panelHeadingSize,
          kpiLabelSize,
          navLabelSize,
          bodySize,
          topbarOverflowsRight: topbarRect.right > window.innerWidth + 1,
        };
      });

      console.log('[KE_VD1_TYPOGRAPHY_AUDIT]', JSON.stringify(audit));
      expect(audit.loadedFamilies).toEqual(
        expect.arrayContaining(['Barlow Condensed', 'Inter', 'IBM Plex Mono'])
      );
      expect(audit.cashSize).toBeGreaterThanOrEqual(20);
      expect(audit.panelHeadingSize).toBeGreaterThanOrEqual(19);
      expect(audit.kpiLabelSize).toBeGreaterThanOrEqual(12);
      expect(audit.navLabelSize).toBeGreaterThanOrEqual(12);
      expect(audit.bodySize).toBeGreaterThanOrEqual(14);
      expect(audit.topbarOverflowsRight).toBe(false);
    }

    // --- MOBILE 390x844 ---
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.clearSelection();
    });
    await page.setViewportSize({ width: 390, height: 844 });
    // Close any open drawer via City nav
    await page.locator('.nav-btn[data-tab="city"]').click();
    await page.waitForTimeout(260);

    // 7. Mobile Main HUD + City
    await page.screenshot({ path: `${outDir}/07_mobile_hud_city.png` });

    // 8. Mobile Selected Vehicle Inspector
    await page.evaluate((vehicleId) => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.selectVehicle(vehicleId, true);
    }, firstVehicleId);
    await expect(page.getByTestId('hud-inspector')).toBeVisible();
    await page.waitForTimeout(240);
    await page.screenshot({ path: `${outDir}/08_mobile_vehicle_inspector.png` });

    // 9. Mobile Garage
    await page.evaluate((vehicleId) => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHandle }).__KOMBI_APP__;
      app.openGarage(vehicleId, 'inspect');
    }, firstVehicleId);
    await expect(page.getByTestId('vehicle-inspector-canvas')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${outDir}/09_mobile_garage.png` });

    if (STAGE === 'after') {
      const mobileOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth + 1;
      });
      expect(mobileOverflow).toBe(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
