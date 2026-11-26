import { expect, test } from '@playwright/test';

test.describe('KE-D22–D26 Beta Release Candidate Gameplay & Mobile QA', () => {
  test('verifies VID/ZRP Compliance, 5 Rival Operators & Competition Actions, Harare Ops (Season/Fuel/USD-ZiG), Save V11 reload & mobile fit', async ({
    page,
  }, testInfo) => {
    const isDesktopChrome = testInfo.project.name === 'chromium';
    if (isDesktopChrome) {
      await page.setViewportSize({ width: 1280, height: 720 });
    }

    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () =>
        Boolean(window.__KOMBI_APP__?.isReady()) &&
        (window.__KOMBI_PERF__?.frameCount ?? 0) >= 6,
      { timeout: 30_000 }
    );

    // Pause during UI clicks so tick redraws never race Firefox clicks
    await page.evaluate(() => window.__KOMBI_APP__!.engine.setPaused(true));

    // 1. KE-D22: Market -> VID/ZRP Compliance & ZINARA renewal
    await page.getByTestId('nav-market').click();
    await page.getByTestId('mkt-subtab-compliance').click();
    await expect(page.getByTestId('compliance-overview-card')).toBeVisible();
    await expect(page.getByTestId('fleet-compliance-list')).toBeVisible();

    const firstVehId = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getFleet()[0].id
    );
    const zinaraBefore = await page.evaluate(
      (vid) => window.__KOMBI_APP__!.engine.getSnapshot().compliance.vehicles[vid].zinaraExpiryDay,
      firstVehId
    );
    await page.getByTestId(`btn-renew-zinara-${firstVehId}`).click();
    const zinaraAfter = await page.evaluate(
      (vid) => window.__KOMBI_APP__!.engine.getSnapshot().compliance.vehicles[vid].zinaraExpiryDay,
      firstVehId
    );
    expect(zinaraAfter).toBeGreaterThan(zinaraBefore);

    // Select first vehicle & verify Compliance Strip in Vehicle Inspector
    await page.evaluate((vid) => window.__KOMBI_APP__!.selectVehicle(vid, false), firstVehId);
    await expect(page.getByTestId('vehicle-compliance-box')).toBeVisible();
    await expect(page.getByTestId('vehicle-compliance-box')).toContainText('VID/ZRP');

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d26/01_vid_zrp_compliance.png',
      });
    }

    // Close vehicle inspector so mobile bottom-sheet drawer is unobstructed
    await page.evaluate(() => window.__KOMBI_APP__!.clearSelection());

    // 2. KE-D23: Market -> Rivals (5 operators + Service Push competitive action)
    await page.getByTestId('mkt-subtab-rivals').click();
    const rivalCardsCount = await page.locator('[data-testid^="competitor-card-"]').count();
    expect(rivalCardsCount).toBeGreaterThanOrEqual(5);

    await page.getByTestId('btn-comp-service-mbare-cbd').click();
    const hasServiceBoost = await page.evaluate(
      () =>
        (window.__KOMBI_APP__!.engine.getSnapshot().competitorState.corridorBoosts['mbare-cbd']
          ?.serviceBlitzUntilDay ?? 0) >= 2
    );
    expect(hasServiceBoost).toBe(true);

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d26/02_rival_route_competition.png',
      });
    }

    // 3. KE-D24: Market -> Harare Ops (Seasonality, USD/ZiG Change Float, Fuel & Roads)
    await page.getByTestId('mkt-subtab-ops').click();
    await expect(page.getByTestId('harare-season-card')).toContainText('School Opening Rush');
    await page.getByTestId('btn-restock-change-float').click();
    const floatAfter = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getSnapshot().zimbabweChaos.currency.changeFloatRemaining
    );
    expect(floatAfter).toBe(100);
    await page.getByTestId('btn-fuel-express').click();
    await expect(page.getByTestId('harare-roads-report')).toBeVisible();

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d26/03_harare_ops_season_fuel_currency.png',
      });
    }

    // 4. KE-D25: Account & Beta Feedback modal opens cleanly & zero horizontal overflow
    await page.getByTestId('btn-open-account').click();
    await expect(page.getByTestId('account-modal')).toBeVisible();
    await page.getByTestId('tab-account-feedback').click();
    await expect(page.getByTestId('input-feedback-message')).toBeVisible();
    await page.getByTestId('btn-close-account').click();

    const overflowPx = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflowPx).toBeLessThanOrEqual(2);

    // 5. Save Schema V11 local persistence round-trip across reload
    await page.evaluate(async () => {
      await window.__KOMBI_APP__!.saveNow();
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), {
      timeout: 30_000,
    });
    const persisted = await page.evaluate((vid) => {
      const snap = window.__KOMBI_APP__!.engine.getSnapshot();
      return {
        zinaraExpiryDay: snap.compliance.vehicles[vid]?.zinaraExpiryDay ?? 0,
        floatRemaining: snap.zimbabweChaos.currency.changeFloatRemaining,
        fuelSource: snap.zimbabweChaos.fuelMarket.selectedSource,
        boostUntil:
          snap.competitorState.corridorBoosts['mbare-cbd']?.serviceBlitzUntilDay ?? 0,
      };
    }, firstVehId);
    expect(persisted.zinaraExpiryDay).toBe(zinaraAfter);
    expect(persisted.floatRemaining).toBe(100);
    expect(persisted.fuelSource).toBe('express_vendor');
    expect(persisted.boostUntil).toBeGreaterThanOrEqual(2);
  });
});
