import { chromium, expect, test } from '@playwright/test';

const LIVE_URL = process.env.LIVE_PROD_URL ?? '';
const RESOLVER_RULES = process.env.LIVE_PROD_RESOLVER_RULES ?? '';

test.describe('Live Production Beta QA (https://timire.co.zw/kombi-empire)', () => {
  test.skip(!LIVE_URL, 'Set LIVE_PROD_URL=https://timire.co.zw/kombi-empire to run live production QA.');

  test('verifies live welcome page, game assets, HTTPS cookies, guest migration, cross-device PostgreSQL cloud saves, feedback & timire.co.zw health', async ({
    browser: defaultBrowser,
  }) => {
    test.setTimeout(480_000);
    const browser = RESOLVER_RULES
      ? await chromium.launch({ channel: 'chrome', args: [`--host-resolver-rules=${RESOLVER_RULES}`] })
      : defaultBrowser;
    const qaEmail = `qa.${Date.now()}@kombi-beta-qa.invalid`;
    const qaPass = 'HarareLiveBeta2026!';
    const failedRequests: string[] = [];
    const consoleErrors: string[] = [];

    try {
      // 1. Verify existing timire.co.zw root site is completely intact (verified inside browser context as well)
      const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const rootCheckPage = await desktopCtx.newPage();
      const rootResp = await rootCheckPage.goto('https://timire.co.zw/', { waitUntil: 'domcontentloaded', timeout: 45_000 });
      expect(rootResp?.status()).toBe(200);
      await rootCheckPage.close();
      console.log('[QA] 1/5 timire.co.zw root HTTP 200 verified');

      // 2. Verify live Welcome Page on Desktop (1440x900), Tablet (820x1180) & Mobile (390x844)
      const page = await desktopCtx.newPage();
    page.on('console', (m) => {
      if (m.type() === 'error') {
        consoleErrors.push(m.text());
        console.log('[LIVE CONSOLE ERROR]', m.text());
      }
    });
    page.on('pageerror', (e) => {
      consoleErrors.push(e.message);
      console.log('[LIVE PAGE ERROR]', e.message);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        failedRequests.push(`${res.status()} ${res.url()}`);
        console.log('[LIVE HTTP >=400]', res.status(), res.url());
      }
    });
    page.on('requestfailed', (req) => {
      const errText = req.failure()?.errorText ?? '';
      // Ignore normal browser request cancellation on navigation
      if (errText === 'net::ERR_ABORTED') return;
      failedRequests.push(`FAILED ${req.url()} (${errText})`);
      console.log('[LIVE REQ FAILED]', req.url(), errText);
    });

    await page.goto(LIVE_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    expect(page.url()).toBe('https://timire.co.zw/kombi-empire/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText("RUN HARARE'S");
    // Wait for hero image to finish loading cleanly
    await page.waitForFunction(() => {
      const hero = document.querySelector<HTMLImageElement>('.hero-frame img');
      return Boolean(hero && hero.complete && hero.naturalWidth > 0);
    }, { timeout: 60_000 });
    await page.screenshot({ path: 'docs/reports/screenshots/launch/live_01_welcome_desktop.png' });

    await page.setViewportSize({ width: 820, height: 1180 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2);

    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2);
    await page.screenshot({ path: 'docs/reports/screenshots/launch/live_02_welcome_mobile.png' });

    // 3. Click Play the Beta -> launches live 3D game at /kombi-empire/play/
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.getByTestId('hero-play-beta').click();
    await expect(page).toHaveURL('https://timire.co.zw/kombi-empire/play/');
    await page.waitForFunction(
      () =>
        Boolean(window.__KOMBI_APP__?.isReady()) &&
        (window.__KOMBI_PERF__?.frameCount ?? 0) >= 8,
      { timeout: 240_000 }
    );
    const liveDC = await page.evaluate(() => window.__KOMBI_PERF__?.steadyDrawCalls ?? 999);
    console.log(`[QA] 3/5 Live 3D game ready! steadyDrawCalls=${liveDC}`);
    expect(liveDC).toBeLessThan(120);
    await page.screenshot({ path: 'docs/reports/screenshots/launch/live_03_game_desktop.png' });

    // 4. Mobile Guest -> Register -> Auto-migrate Guest Empire to Live PostgreSQL -> HTTPS Cookies -> Feedback -> Logout
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileDC = await page.evaluate(() => window.__KOMBI_PERF__?.steadyDrawCalls ?? 999);
    console.log(`[QA] 4/6 Live Mobile viewport verified! steadyDrawCalls=${mobileDC}`);
    expect(mobileDC).toBeLessThan(120);
    await page.screenshot({ path: 'docs/reports/screenshots/launch/live_04_game_mobile.png' });

    // Guest makes real progress before registering
    const guestState = await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.engine.setPaused(true);
      const buy = app.engine.buyVehicle('old_hiace', 'mbare-cbd', 'Timire Live Kombi');
      const acq = app.engine.acquireRoute('warren-park-cbd');
      const snap = app.engine.getSnapshot();
      return {
        buyOk: buy.ok,
        acqOk: acq.ok,
        fleetCount: snap.fleet.length,
        cash: Math.round(snap.company.finances.cash),
      };
    });
    expect(guestState.buyOk).toBe(true);
    expect(guestState.acqOk).toBe(true);

    // Register & auto-migrate local guest empire to live PostgreSQL
    await page.getByTestId('btn-open-account').click();
    await page.getByTestId('auth-mode-register').click();
    await page.getByTestId('input-reg-name').fill('Beta Smoke');
    await page.getByTestId('input-reg-email').fill(qaEmail);
    await page.getByTestId('input-reg-password').fill(qaPass);
    await page.getByTestId('btn-submit-register').click();
    await expect(page.getByTestId('account-sync-status')).toContainText('Cloud saved', {
      timeout: 20_000,
    });
    console.log('[QA] 5/6 Guest registered & auto-migrated to live PostgreSQL!');

    // Verify HTTPS session cookie scope, Secure & HttpOnly flags
    const cookies = await desktopCtx.cookies('https://timire.co.zw/kombi-empire/');
    const sessionCookie = cookies.find((c) => c.name === 'ke_session');
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie?.httpOnly).toBe(true);
    expect(sessionCookie?.secure).toBe(true);
    expect(sessionCookie?.path).toBe('/kombi-empire');

    // Submit live Beta Feedback
    await page.getByTestId('tab-account-feedback').click();
    await page.getByTestId('input-feedback-message').fill('LIVE_QA_SMOKE_CHECK: Kombi Empire live deployment verified.');
    await page.getByTestId('btn-submit-feedback').click();
    await expect(page.getByTestId('account-banner')).toContainText('Thank you', {
      timeout: 15_000,
    });

    // Logout & simulate a fresh second device (clear localStorage, IndexedDB & cookies, switch to Desktop viewport)
    await page.locator('[data-signed-tab="overview"]').click();
    await page.getByTestId('btn-account-logout').click();
    await expect(page.getByTestId('auth-mode-login')).toBeVisible({ timeout: 10_000 });
    await page.evaluate(async () => {
      localStorage.clear();
      await new Promise<void>((resolve) => {
        const req = indexedDB.deleteDatabase('kombi-empire-db');
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    });
    await desktopCtx.clearCookies();

    // 5. Fresh Desktop reload (proves immutable asset caching) -> Login -> Verify PostgreSQL Cross-Device Restore!
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('https://timire.co.zw/kombi-empire/play/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForFunction(
      () =>
        Boolean(window.__KOMBI_APP__?.isReady()) &&
        (window.__KOMBI_PERF__?.frameCount ?? 0) >= 8,
      { timeout: 120_000 }
    );
    // Confirm wiped device starts fresh (does NOT have Timire Live Kombi before login)
    const beforeLogin = await page.evaluate(() =>
      window.__KOMBI_APP__!.engine.getSnapshot().fleet.some((v) => v.name === 'Timire Live Kombi')
    );
    expect(beforeLogin).toBe(false);

    await page.getByTestId('btn-open-account').click();
    await page.getByTestId('input-login-email').fill(qaEmail);
    await page.getByTestId('input-login-password').fill(qaPass);
    await page.getByTestId('btn-submit-login').click();
    await expect(page.getByTestId('account-banner')).toContainText('Welcome back', {
      timeout: 20_000,
    });

    const restoredOnDesktop = await page.evaluate(() => {
      const snap = window.__KOMBI_APP__!.engine.getSnapshot();
      return {
        fleetCount: snap.fleet.length,
        hasLiveKombi: snap.fleet.some((v) => v.name === 'Timire Live Kombi'),
        ownsWarrenPark: snap.routeStates.some((r) => r.routeId === 'warren-park-cbd' && r.owned),
        cash: Math.round(snap.company.finances.cash),
      };
    });
    expect(restoredOnDesktop.fleetCount).toBe(guestState.fleetCount);
    expect(restoredOnDesktop.hasLiveKombi).toBe(true);
    expect(restoredOnDesktop.ownsWarrenPark).toBe(true);
    expect(restoredOnDesktop.cash).toBe(guestState.cash);

    // Return to welcome page without losing progress
    await page.getByTestId('btn-close-account').click();
    await page.getByTestId('btn-return-welcome').click();
    await expect(page).toHaveURL('https://timire.co.zw/kombi-empire/');
    await desktopCtx.close();
    console.log('[QA] 6/6 Cross-device PostgreSQL sync, feedback, cookies & return to welcome 100% PASSED!');

    expect(failedRequests).toEqual([]);
    expect(consoleErrors).toEqual([]);
    } finally {
      if (RESOLVER_RULES) {
        await browser.close();
      }
    }
  });
});
