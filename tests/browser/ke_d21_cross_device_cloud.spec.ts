import path from 'node:path';
import { expect, test } from '@playwright/test';
import { createKombiServerApp, type KombiServerApp } from '../../server/src/app';
import { loadServerConfig } from '../../server/src/config';
import { InMemoryDatabaseStore } from '../../server/src/db/memoryStore';

test.describe('KE-D21 Cross-Device Account & Cloud Save Continuity (Phone <-> Desktop)', () => {
  let apiApp: KombiServerApp;
  let baseUrl = '';

  test.beforeAll(async () => {
    const store = new InMemoryDatabaseStore();
    const config = loadServerConfig({
      NODE_ENV: 'test',
      PORT: '0',
      HOST: '127.0.0.1',
      STATIC_DIST_DIR: path.resolve(process.cwd(), 'dist'),
    });
    apiApp = createKombiServerApp({ config, store });
    const started = await apiApp.start();
    baseUrl = started.baseUrl;
  });

  test.afterAll(async () => {
    if (apiApp) await apiApp.stop();
  });

  test('continues the same Harare empire across Phone -> Desktop and Desktop -> Phone with conflict safety', async ({
    browser,
    browserName,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'chromium',
      'Cross-device dual-context test runs once on Desktop Chromium (spawning mobile + desktop contexts).'
    );
    expect(browserName).toBe('chromium');

    // ─── DEVICE 1: MOBILE PHONE ──────────────────────────────────────────────
    const phoneContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
    });
    const phonePage = await phoneContext.newPage();
    await phonePage.goto(`${baseUrl}/play/`, { waitUntil: 'domcontentloaded' });
    await phonePage.waitForFunction(
      () => Boolean(window.__KOMBI_APP__?.isReady()) && (window.__KOMBI_PERF__?.frameCount ?? 0) >= 6,
      { timeout: 30_000 }
    );

    // Play locally as guest first: buy a kombi, acquire a route, advance sim to earn revenue
    const phoneStateBeforeRegister = await phonePage.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.engine.setPaused(true);
      const buyRes = app.engine.buyVehicle('old_hiace', 'mbare-cbd', 'Mbare Rocket');
      const acqRes = app.engine.acquireRoute('warren-park-cbd');
      app.engine.setPaused(false);
      for (let i = 0; i < 30; i += 1) app.engine.tick(1);
      app.engine.setPaused(true);
      const snap = app.engine.getSnapshot();
      return {
        buyOk: buyRes.ok,
        acqOk: acqRes.ok,
        fleetCount: snap.fleet.length,
        hasMbareRocket: snap.fleet.some((v) => v.name === 'Mbare Rocket'),
        ownsWarrenPark: snap.routeStates.some((r) => r.routeId === 'warren-park-cbd' && r.owned),
        cash: Math.round(snap.company.finances.cash),
      };
    });
    expect(phoneStateBeforeRegister.buyOk).toBe(true);
    expect(phoneStateBeforeRegister.acqOk).toBe(true);
    expect(phoneStateBeforeRegister.hasMbareRocket).toBe(true);

    // Open Account Modal & Register -> auto-migrates local guest empire to cloud!
    await phonePage.getByTestId('btn-open-account').click();
    await phonePage.getByTestId('auth-mode-register').click();
    await phonePage.getByTestId('input-reg-name').fill('Tendai Harare');
    await phonePage.getByTestId('input-reg-email').fill('tendai.beta@harare.co.zw');
    await phonePage.getByTestId('input-reg-password').fill('HarareKombi2026!');
    await phonePage.getByTestId('btn-submit-register').click();

    await expect(phonePage.getByTestId('account-sync-status')).toContainText('Cloud saved', {
      timeout: 10_000,
    });
    await phonePage.screenshot({
      path: 'docs/reports/screenshots/ke-d21/01_mobile_account_cloud_synced.png',
    });

    // Close phone browser
    await phoneContext.close();

    // ─── DEVICE 2: DESKTOP COMPUTER ──────────────────────────────────────────
    const desktopContext = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
    });
    const desktopPage = await desktopContext.newPage();
    await desktopPage.goto(`${baseUrl}/play/`, { waitUntil: 'domcontentloaded' });
    await desktopPage.waitForFunction(
      () => Boolean(window.__KOMBI_APP__?.isReady()) && (window.__KOMBI_PERF__?.frameCount ?? 0) >= 6,
      { timeout: 30_000 }
    );

    // Sign in on desktop -> cloud save restores automatically!
    await desktopPage.getByTestId('btn-open-account').click();
    await desktopPage.getByTestId('input-login-email').fill('tendai.beta@harare.co.zw');
    await desktopPage.getByTestId('input-login-password').fill('HarareKombi2026!');
    await desktopPage.getByTestId('btn-submit-login').click();
    await expect(desktopPage.getByTestId('account-banner')).toContainText('Welcome back', {
      timeout: 10_000,
    });

    const desktopRestored = await desktopPage.evaluate(() => {
      const snap = window.__KOMBI_APP__!.engine.getSnapshot();
      return {
        fleetCount: snap.fleet.length,
        hasMbareRocket: snap.fleet.some((v) => v.name === 'Mbare Rocket'),
        ownsWarrenPark: snap.routeStates.some((r) => r.routeId === 'warren-park-cbd' && r.owned),
        cash: Math.round(snap.company.finances.cash),
      };
    });
    expect(desktopRestored.fleetCount).toBe(phoneStateBeforeRegister.fleetCount);
    expect(desktopRestored.hasMbareRocket).toBe(true);
    expect(desktopRestored.ownsWarrenPark).toBe(true);
    expect(desktopRestored.cash).toBe(phoneStateBeforeRegister.cash);

    await desktopPage.screenshot({
      path: 'docs/reports/screenshots/ke-d21/02_desktop_cloud_restored.png',
    });

    // Reverse direction: Desktop makes new progress -> Take Over write lock & save Rev 2 -> Phone 2 logs in and receives Desktop progress!
    await desktopPage.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.engine.setPaused(true);
      app.engine.renameVehicle(app.engine.getFleet()[0].id, 'Harare Express Flagship');
    });
    await desktopPage.getByTestId('btn-cloud-sync-now').click();
    // Because Phone session is still active (logged in, not signed out), desktop gets safe writer_lock conflict card!
    await expect(desktopPage.getByTestId('cloud-conflict-card')).toBeVisible({ timeout: 8_000 });
    await desktopPage.getByTestId('btn-conflict-takeover').click();
    await expect(desktopPage.getByTestId('account-sync-status')).toContainText('Rev 2', {
      timeout: 8_000,
    });

    await desktopContext.close();

    // Verify reverse direction (Desktop -> Mobile)
    const phoneContext2 = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const phonePage2 = await phoneContext2.newPage();
    await phonePage2.goto(`${baseUrl}/play/`, { waitUntil: 'domcontentloaded' });
    await phonePage2.waitForFunction(
      () => Boolean(window.__KOMBI_APP__?.isReady()) && (window.__KOMBI_PERF__?.frameCount ?? 0) >= 6,
      { timeout: 30_000 }
    );
    await phonePage2.getByTestId('btn-open-account').click();
    await phonePage2.getByTestId('input-login-email').fill('tendai.beta@harare.co.zw');
    await phonePage2.getByTestId('input-login-password').fill('HarareKombi2026!');
    await phonePage2.getByTestId('btn-submit-login').click();
    await expect(phonePage2.getByTestId('account-banner')).toContainText('Welcome back', {
      timeout: 10_000,
    });
    const hasDesktopRename = await phonePage2.evaluate(() =>
      window.__KOMBI_APP__!.engine.getFleet().some((v) => v.name === 'Harare Express Flagship')
    );
    expect(hasDesktopRename).toBe(true);
    await phoneContext2.close();
  });
});
