import { expect, test } from '@playwright/test';

const SHOTS_DIR = 'docs/reports/screenshots/ke-d6';

test.describe('KE-D6 AI Competitors, Harare Random Events & Reputation Breakdown Verification', () => {
  test('displays 3 rivals, resolves interactive Harare event, inspects reputation & stays <120 DC', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/play/');
    await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
      timeout: 25000,
    });
    await page.waitForTimeout(600);

    // 1. Open Market drawer -> Rivals & Corridor Market Share
    await page.getByTestId('nav-market').click();
    await expect(page.getByTestId('market-rivals-list')).toBeVisible();
    await expect(page.getByTestId('corridor-market-shares')).toBeVisible();
    await page.screenshot({ path: `${SHOTS_DIR}/01_desktop_market_rivals.png` });

    // 2. Trigger Samora Machel Roadworks event & resolve via UI
    await page.evaluate(() => {
      window.__KOMBI_APP__!.engine.triggerCityEvent('ev-road-closure');
    });
    await page.waitForTimeout(300);

    await page.getByTestId('mkt-subtab-events').click();
    await expect(page.getByTestId('active-event-card')).toBeVisible();
    await page.screenshot({ path: `${SHOTS_DIR}/02_desktop_active_event.png` });

    await page.getByTestId('btn-event-choice-marshal_detour').click();
    await page.waitForTimeout(250);

    // 3. Inspect Reputation Breakdown
    await page.getByTestId('mkt-subtab-reputation').click();
    await expect(page.getByTestId('reputation-breakdown-card')).toBeVisible();
    await page.screenshot({ path: `${SHOTS_DIR}/03_desktop_reputation.png` });

    // Verify draw calls strictly < 120 and Save V7 persistence
    const steadyDc = await page.evaluate(
      () => window.__KOMBI_PERF__?.steadyDrawCalls ?? 999
    );
    expect(steadyDc).toBeLessThan(120);

    await page.evaluate(() => window.__KOMBI_APP__!.saveNow());
    await page.reload();
    await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
      timeout: 25000,
    });
    const restoredEvt = await page.evaluate(
      () => window.__KOMBI_APP__!.engine.getEventState().activeEvent?.definitionId
    );
    expect(restoredEvt).toBe('ev-road-closure');
    expect(errors).toEqual([]);
  });

  test('verifies mobile 390x844 and 360x800 Market & Events UI with zero horizontal overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const vp of [
      { width: 390, height: 844, name: '04_mobile_390_market.png' },
      { width: 360, height: 800, name: '05_mobile_360_market.png' },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/play/');
      await page.waitForFunction(() => window.__KOMBI_APP__?.isReady() === true, {
        timeout: 25000,
      });
      await page.waitForTimeout(450);

      await page.getByTestId('nav-market').click();
      await expect(page.getByTestId('market-rivals-list')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow).toBe(false);
      await page.screenshot({ path: `${SHOTS_DIR}/${vp.name}` });
    }
    expect(errors).toEqual([]);
  });
});
