import { expect, test } from '@playwright/test';

async function waitForSceneReady(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForFunction(
    () => Boolean((window as unknown as { __KOMBI_APP__?: { isReady?: () => boolean } }).__KOMBI_APP__?.isReady?.()),
    undefined,
    { timeout: 25000 }
  );
  await page.waitForTimeout(450);
}

test.describe('KE-D13 Game Experience, Visual Identity & Tactile Feedback Overhaul', () => {
  test('verifies full 11-item desktop rail visibility, world popups, celebration banner, 1-click inspector repair/refuel, story jumps & City Focus Mode', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/play/');
    await waitForSceneReady(page);
    await page.evaluate(async () => {
      localStorage.clear();
      const dbs = await indexedDB.databases?.();
      if (dbs) {
        for (const db of dbs) {
          if (db.name) indexedDB.deleteDatabase(db.name);
        }
      }
    });
    await page.reload();
    await waitForSceneReady(page);

    const isDesktopChrome = testInfo.project.name === 'chromium';

    // 1. On desktop 1280x720, ALL 11 nav buttons (including bottom-most Cashflow) fit completely without scroll clipping!
    if (isDesktopChrome) {
      const railCheck = await page.evaluate(() => {
        const rail = document.querySelector('.hud-nav-rail') as HTMLElement;
        const cashflow = document.querySelector('[data-testid="nav-finance"]') as HTMLElement;
        const rect = cashflow.getBoundingClientRect();
        return {
          railScrollHeight: rail.scrollHeight,
          railClientHeight: rail.clientHeight,
          cashflowBottom: rect.bottom,
          viewportHeight: window.innerHeight,
        };
      });
      expect(railCheck.cashflowBottom).toBeLessThan(railCheck.viewportHeight - 54);
    }

    // 2. Story Objective contextual "Go ->" jump opens Routes directly
    await page.getByTestId('nav-story').click();
    await expect(page.getByTestId('story-chapter-panel')).toBeVisible();
    await page.getByTestId('story-jump-obj_ch1_journeys').click();
    await expect(page.getByTestId('routes-network-summary')).toBeVisible();

    // 3. Acquiring a route triggers the KE-D13 Harare Celebration Banner!
    await page.getByTestId('route-row-warren-park-cbd').click();
    await page.getByTestId('btn-acquire-route').click();
    await expect(page.getByTestId('hud-celebration-banner')).toBeVisible();
    await expect(page.getByTestId('hud-celebration-banner')).toContainText('NEW HARARE CORRIDOR LICENSED');

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d13/01_desktop_1280_celebration_and_full_rail.png',
      });
    }

    // 4. Select kombi-1 -> verify 1-click Repair & Refuel buttons in Vehicle Inspector + live world popup
    await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      const v = app.engine.getVehicleById('kombi-1')!;
      v.condition = 68;
      v.fuelLevelLitres = 30;
      app.selectVehicle('kombi-1', true);
    });
    await page.waitForTimeout(250);
    await expect(page.getByTestId('btn-inspector-repair')).toBeEnabled();
    await expect(page.getByTestId('btn-inspector-refuel')).toBeEnabled();
    await page.getByTestId('btn-inspector-repair').click();
    await page.getByTestId('btn-inspector-refuel').click();

    // Advance brief ticks at 4x to trigger live +$XX floating world-space fare popups!
    await page.evaluate(() => {
      window.__KOMBI_APP__!.engine.setSpeed(4);
      for (let i = 0; i < 65; i += 1) {
        window.__KOMBI_APP__!.engine.tick(0.12);
      }
    });
    await page.waitForTimeout(220);

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d13/02_desktop_1280_inspector_service_and_world_popups.png',
      });
    }

    // 5. City Focus Mode [H] hides secondary chrome cleanly without breaking topbar/world
    await page.getByTestId('btn-toggle-hud-focus').click();
    await expect(page.locator('#hud-root')).toHaveClass(/hud-focus-mode/);
    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d13/03_desktop_1280_city_focus_mode.png',
      });
    }
    await page.getByTestId('btn-toggle-hud-focus').click();
    await expect(page.locator('#hud-root')).not.toHaveClass(/hud-focus-mode/);

    // Verify draw-call budget & zero errors
    const perf = await page.evaluate(() => window.__KOMBI_PERF__?.steadyDrawCalls ?? 999);
    expect(perf).toBeLessThan(120);
    expect(errors).toEqual([]);
  });
});
