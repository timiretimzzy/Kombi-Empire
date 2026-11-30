import { expect, test } from '@playwright/test';

async function waitForSceneReady(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForFunction(
    () => Boolean((window as unknown as { __KOMBI_APP__?: { isReady?: () => boolean } }).__KOMBI_APP__?.isReady?.()),
    undefined,
    { timeout: 25000 }
  );
  await page.waitForTimeout(350);
}

test.describe('KE-D15 Kombi Dealership Showroom, Custom Fleet Naming & Ownership Ledger', () => {
  test('verifies Ownership Ledger, inline Kombi Rename, Dealership spec bars & custom-named purchase', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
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

    // 1. Open Garage -> verify Ownership Ledger + inline Rename Kombi
    await page.getByTestId('btn-garage-top').click();
    await expect(page.getByTestId('garage-modal')).toBeVisible();
    await expect(page.getByTestId('garage-ownership-ledger')).toBeVisible();

    await page.getByTestId('garage-rename-input').fill('Mbare Thunder');
    await page.getByTestId('btn-garage-rename').click();
    await expect(page.getByTestId('garage-vehicle-kombi-1')).toContainText('Mbare Thunder');

    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d15/01_garage_workshop_ownership_ledger.png',
      });
    }

    // 2. Switch to Kombi Dealership -> inspect upgraded spec-bar showroom & buy custom-named kombi
    await page.getByTestId('garage-tab-dealership').click();
    await expect(page.getByTestId('dealer-card-old_hiace')).toBeVisible();
    await expect(page.getByTestId('dealer-card-newer_hiace')).toBeVisible();

    await page.getByTestId('dealer-name-old_hiace').fill('Kopje Bullet');
    if (isDesktopChrome) {
      await page.screenshot({
        path: 'docs/reports/screenshots/ke-d15/02_kombi_dealership_showroom.png',
      });
    }

    await page.getByTestId('buy-arch-old_hiace').click();
    await expect(page.getByTestId('garage-modal')).toContainText('Kopje Bullet');

    const fleetCheck = await page.evaluate(() => ({
      count: window.__KOMBI_APP__!.engine.getFleet().length,
      hasKopje: window.__KOMBI_APP__!.engine.getFleet().some((v) => v.name === 'Kopje Bullet'),
      hasThunder: window.__KOMBI_APP__!.engine.getFleet().some((v) => v.name === 'Mbare Thunder'),
    }));
    expect(fleetCheck.count).toBe(4);
    expect(fleetCheck.hasKopje).toBe(true);
    expect(fleetCheck.hasThunder).toBe(true);
    expect(errors).toEqual([]);
  });
});
