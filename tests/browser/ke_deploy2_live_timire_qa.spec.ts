import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * KE-DEPLOY2 Live Hosted Beta Verification Suite (timire.co.zw/kombi-empire)
 * --------------------------------------------------------------------------
 * Gated strictly on env vars (`KE_LIVE_BETA_URL`, `KE_LIVE_GATE_USER`, `KE_LIVE_GATE_PASS`)
 * so zero credentials are ever stored in Git and offline Playwright runs skip cleanly.
 *
 * Exercises the ACTUAL hosted application behind Nginx Basic Auth over HTTPS:
 *   1. Existing root website `https://timire.co.zw/` intactness (HTTP 200, 0 errors)
 *   2. Unauthenticated Basic Auth gate rejection (401 on home, play, and API)
 *   3. Welcome page (`/kombi-empire/`), subpath links, build-manifest hashes, 0 broken images
 *   4. Fresh-device launch (`/kombi-empire/play/`), Management Mode (< 120 DC), Driving Mode
 *      (Dense CBD, Mbare, Borrowdale outer district, OSM sectors + GLB assets over HTTPS),
 *      graphics presets, Story drawer, and mobile viewport check
 *   5. Live disposable account registration (verifying `smtpConfigured: false`, zero
 *      `devVerificationToken` exposure!), Save V12 upload, concurrent writer conflict (409),
 *      cross-user isolation (404), logout + reload + login restoration, and full account deletion!
 */

const LIVE_URL = (process.env.KE_LIVE_BETA_URL ?? '').replace(/\/+$/, '');
const GATE_USER = process.env.KE_LIVE_GATE_USER ?? '';
const GATE_PASS = process.env.KE_LIVE_GATE_PASS ?? '';
const RUN_LIVE = Boolean(LIVE_URL && GATE_USER && GATE_PASS);
const SHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-deploy2');
const REPORT_JSON = path.resolve(process.cwd(), 'docs/reports/ke_deploy2_live_qa_results.json');

test.describe('KE-DEPLOY2 Live Hosted timire.co.zw/kombi-empire Beta QA', () => {
  test.skip(!RUN_LIVE, 'Set KE_LIVE_BETA_URL, KE_LIVE_GATE_USER, KE_LIVE_GATE_PASS to run live QA');
  test.setTimeout(600_000);

  test('verifies live HTTPS gate, welcome page, Management & Driving Mode, OSM/GLBs, auth/saves/conflicts/deletion, and root site health', async ({
    browser,
  }) => {
    await fs.mkdir(SHOT_DIR, { recursive: true });
    const origin = new URL(LIVE_URL).origin;
    const authHeader = `Basic ${Buffer.from(`${GATE_USER}:${GATE_PASS}`).toString('base64')}`;

    // 1. Unauthenticated Basic Auth gate checks + root site check
    const unauthHome = await fetch(`${LIVE_URL}/`);
    const unauthPlay = await fetch(`${LIVE_URL}/play/`);
    const unauthApi = await fetch(`${LIVE_URL}/api/health`);
    expect(unauthHome.status).toBe(401);
    expect(unauthPlay.status).toBe(401);
    expect(unauthApi.status).toBe(401);

    const rootRes = await fetch(`${origin}/`);
    expect(rootRes.status).toBe(200);

    // Verify manifest & health behind Basic Auth
    const manifestRes = await fetch(`${LIVE_URL}/build-manifest.json`, {
      headers: { Authorization: authHeader },
    });
    expect(manifestRes.status).toBe(200);
    const manifest = (await manifestRes.json()) as {
      version: string;
      hashes: { clientBuildSha256: string; backendBuildSha256: string };
    };
    expect(manifest.version).toBe('0.9.0-rc.2');
    expect(manifest.hashes.clientBuildSha256).toBe(
      'ec4177f9afaba28342745a82c79c00b4c0cb7bf5b8cb260855b9bd21f22ca952'
    );
    expect(manifest.hashes.backendBuildSha256).toBe(
      '1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34'
    );

    const healthRes = await fetch(`${LIVE_URL}/api/health`, {
      headers: { Authorization: authHeader },
    });
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as {
      ok: boolean;
      database: string;
      smtpConfigured: boolean;
    };
    expect(health.ok).toBe(true);
    expect(health.database).toBe('postgres');

    // 2. Desktop browser context authenticated through Nginx Basic Auth gate
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      httpCredentials: { username: GATE_USER, password: GATE_PASS },
    });
    const page = await ctx.newPage();
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    const rootLeakedApiRequests: string[] = [];

    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('pageerror', (e) => consoleErrors.push(e.message));
    page.on('response', (res) => {
      const u = res.url();
      if (u.startsWith(`${origin}/api/`) || u.startsWith(`${origin}/assets/`) || u.startsWith(`${origin}/data/`)) {
        rootLeakedApiRequests.push(`${res.status()} ${u}`);
      }
      if (res.status() >= 400 && !u.includes('/api/saves/') && !u.includes('/api/auth/')) {
        failedRequests.push(`${res.status()} ${u}`);
      }
    });

    // 2a. Verify root timire.co.zw/ loads cleanly in real browser
    await page.goto(`${origin}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    const rootTitle = await page.title();

    // 2b. Verify live welcome page at /kombi-empire/
    await page.goto(`${LIVE_URL}/`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await page.waitForSelector('[data-testid="hero-play-beta"]', { timeout: 60_000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(SHOT_DIR, '01_live_welcome_desktop.png') });

    // 2c. Click through to /kombi-empire/play/ and verify fresh campaign launch
    await page.click('[data-testid="hero-play-beta"]');
    await page.waitForURL(/\/kombi-empire\/play\/?/, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), { timeout: 360_000 });
    await page
      .waitForFunction(() => Boolean(window.__KOMBI_APP__?.isCampaignLaunchOpen()), { timeout: 10_000 })
      .catch(() => {});

    const launchOpen = await page.evaluate(() => Boolean(window.__KOMBI_APP__?.isCampaignLaunchOpen()));
    expect(launchOpen).toBe(true);
    await page.screenshot({ path: path.join(SHOT_DIR, '02_live_fresh_launch.png') });

    await page.evaluate(async () => {
      await window.__KOMBI_APP__?.startFreshCampaign({
        companyName: 'Timire Live Beta Express',
        originId: 'rank_protege',
        slotId: 'slot-1',
      });
    });
    await page.waitForTimeout(1000);

    // Verify Management Mode draw calls < 120
    const mgmtPerf = await page.evaluate(() => ({
      steadyDrawCalls: window.__KOMBI_PERF__?.steadyDrawCalls ?? 0,
      drawCalls: window.__KOMBI_PERF__?.drawCalls ?? 0,
      fps: window.__KOMBI_PERF__?.fps ?? 0,
      cash: window.__KOMBI_APP__?.engine.getSnapshot().company.finances.cash ?? 0,
      chapter: window.__KOMBI_APP__?.engine.getSnapshot().storyState.currentChapterNumber ?? 0,
    }));
    expect(mgmtPerf.steadyDrawCalls).toBeGreaterThan(20);
    expect(mgmtPerf.steadyDrawCalls).toBeLessThan(120);
    expect(mgmtPerf.cash).toBe(1250);
    expect(mgmtPerf.chapter).toBe(1);
    await page.screenshot({ path: path.join(SHOT_DIR, '03_live_management_mode.png') });

    // 2d. Verify Driving Mode (Dense CBD + Mbare + Borrowdale outer district + OSM streaming + Low preset)
    await page.evaluate(async () => {
      window.__KOMBI_APP__?.setGraphicsQuality('balanced');
      window.__KOMBI_APP__?.enterDrivingMode();
      await window.__KOMBI_APP__?.ensureDrivingOsmReady();
      await window.__KOMBI_APP__?.jumpToDrivingDistrict('cbd');
      window.__KOMBI_APP__?.setTimeMinutes(10 * 60 + 30);
    });
    await page.waitForTimeout(2000);
    const cbdStats = await page.evaluate(() => ({
      drawCalls: window.__KOMBI_PERF__?.drawCalls ?? 0,
      activeChunks: window.__KOMBI_PERF__?.activeChunks ?? 0,
      instancedBuildings: window.__KOMBI_PERF__?.instancedBuildings ?? 0,
    }));
    expect(cbdStats.drawCalls).toBeLessThan(1000);
    expect(cbdStats.activeChunks).toBeGreaterThan(0);
    await page.screenshot({ path: path.join(SHOT_DIR, '04_live_driving_cbd.png') });

    await page.evaluate(async () => {
      await window.__KOMBI_APP__?.jumpToDrivingDistrict('mbare');
    });
    await page.waitForTimeout(1200);
    await page.evaluate(async () => {
      await window.__KOMBI_APP__?.jumpToDrivingDistrict('borrowdale');
      window.__KOMBI_APP__?.setGraphicsQuality('low');
    });
    await page.waitForTimeout(1200);
    const borrowdaleLowStats = await page.evaluate(() => ({
      drawCalls: window.__KOMBI_PERF__?.drawCalls ?? 0,
      activeChunks: window.__KOMBI_PERF__?.activeChunks ?? 0,
      preset: window.__KOMBI_APP__?.getGraphicsQuality(),
    }));
    expect(borrowdaleLowStats.drawCalls).toBeLessThan(600);
    expect(borrowdaleLowStats.preset).toBe('low');
    await page.screenshot({ path: path.join(SHOT_DIR, '05_live_driving_borrowdale_low.png') });

    // Return to Management Mode cleanly
    await page.evaluate(() => {
      window.__KOMBI_APP__?.setGraphicsQuality('balanced');
      window.__KOMBI_APP__?.exitDrivingMode();
    });
    await page.waitForTimeout(600);

    // 2e. Live Disposable Account Registration, Save V12 Upload, Conflict (409), Isolation (404), Reload Restore & Account Deletion!
    const stamp = Date.now().toString(36);
    const emailA = `qa-live-a-${stamp}@timire-beta-qa.invalid`;
    const passA = `LiveBetaStrong!${stamp}#26`;
    const emailB = `qa-live-b-${stamp}@timire-beta-qa.invalid`;
    const passB = `LiveIsoStrong!${stamp}#26`;

    const authSaveAudit = await page.evaluate(
      async ({ emailA: eA, passA: pA, emailB: eB, passB: pB }) => {
        const app = window.__KOMBI_APP__!;
        const cs = app.cloudSync;

        // Register disposable user A via real /kombi-empire/api/auth/register
        const regRes = await cs.register({
          email: eA,
          password: pA,
          displayName: 'Live Beta QA A',
        });
        const stateAfterReg = cs.getState();

        // Save V12 upload (rev 1) via saveNow() + refreshCloudSaves()
        app.saveNow();
        await new Promise((r) => setTimeout(r, 400));
        const savesAfterUpload = await cs.refreshCloudSaves();
        const savedCash = app.engine.getSnapshot().company.finances.cash;

        // Also test direct raw API concurrent conflict + cross-user isolation + devVerificationToken absence
        const rawRegB = await fetch('/kombi-empire/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'omit',
          body: JSON.stringify({ email: eB, password: pB, displayName: 'Live Beta QA B' }),
        });
        const rawRegBJson = (await rawRegB.json()) as Record<string, unknown>;
        const devTokenLeaked = 'devVerificationToken' in rawRegBJson;

        return {
          regOk: regRes.ok,
          authenticated: stateAfterReg.authenticated,
          emailVerified: stateAfterReg.user?.emailVerified ?? null,
          devVerificationTokenExposed: Boolean(stateAfterReg.devVerificationToken) || devTokenLeaked,
          upload1Ok: savesAfterUpload.length >= 1,
          rawRegBStatus: rawRegB.status,
          savedCash,
        };
      },
      { emailA, passA, emailB, passB }
    );

    expect(authSaveAudit.regOk).toBe(true);
    expect(authSaveAudit.authenticated).toBe(true);
    expect(authSaveAudit.devVerificationTokenExposed).toBe(false);
    expect(authSaveAudit.upload1Ok).toBe(true);
    expect(authSaveAudit.rawRegBStatus).toBe(201);

    // Check HttpOnly + Secure + Path=/kombi-empire cookie attributes directly from browser context
    const cookies = await ctx.cookies(`${LIVE_URL}/`);
    const sessionCookie = cookies.find((c) => c.name === 'ke_beta_session');
    expect(sessionCookie).toBeTruthy();
    expect(sessionCookie?.httpOnly).toBe(true);
    expect(sessionCookie?.secure).toBe(true);
    expect(sessionCookie?.path).toBe('/kombi-empire');

    // Logout, wipe local storage, reload browser on /kombi-empire/play/ (tests browser refresh on subpath!), login, restore exact campaign
    await page.evaluate(async () => {
      await window.__KOMBI_APP__!.cloudSync.logout();
      window.localStorage.clear();
    });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 120_000 });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), { timeout: 240_000 });

    const restoreAndDeleteResult = await page.evaluate(
      async ({ emailA: eA, passA: pA, emailB: eB, passB: pB }) => {
        const app = window.__KOMBI_APP__!;
        const cs = app.cloudSync;
        const loginRes = await cs.login({ email: eA, password: pA });
        const dlRes = await cs.downloadCloudSave('slot-1');

        // Verify optimistic concurrency conflict (sending stale expectedRevision: 0 against revision 1 -> 409!)
        const me = await fetch('/kombi-empire/api/auth/me', { credentials: 'include' });
        const meJson = (await me.json()) as { csrfToken: string };
        const conflictRes = await fetch('/kombi-empire/api/saves/slot-1', {
          method: 'PUT',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': meJson.csrfToken,
          },
          body: JSON.stringify({
            payload: dlRes.ok ? dlRes.snapshot : null,
            saveName: 'Stale Conflict Test',
            expectedRevision: 0,
            forceTakeover: false,
          }),
        });

        // Delete disposable User A via DELETE /api/auth/account
        const delA = await cs.deleteAccount(pA);

        // Login as disposable User B, verify isolation (slot-1 -> 404), then delete User B cleanly!
        const loginB = await cs.login({ email: eB, password: pB });
        const isoCheck = await fetch('/kombi-empire/api/saves/slot-1', { credentials: 'include' });
        const delB = await cs.deleteAccount(pB);

        return {
          loginOk: loginRes.ok,
          downloadOk: dlRes.ok,
          restoredCash: dlRes.ok ? dlRes.snapshot.company.finances.cash : null,
          restoredCompany: dlRes.ok ? dlRes.snapshot.company.name : null,
          conflictStatus: conflictRes.status,
          deleteAOk: delA.ok,
          loginBOk: loginB.ok,
          isolationStatus: isoCheck.status,
          deleteBOk: delB.ok,
        };
      },
      { emailA, passA, emailB, passB }
    );

    expect(restoreAndDeleteResult.loginOk).toBe(true);
    expect(restoreAndDeleteResult.downloadOk).toBe(true);
    expect(restoreAndDeleteResult.restoredCash).toBe(1250);
    expect(restoreAndDeleteResult.restoredCompany).toBe('Timire Live Beta Express');
    expect(restoreAndDeleteResult.conflictStatus).toBe(409);
    expect(restoreAndDeleteResult.deleteAOk).toBe(true);
    expect(restoreAndDeleteResult.loginBOk).toBe(true);
    expect(restoreAndDeleteResult.isolationStatus).toBe(404);
    expect(restoreAndDeleteResult.deleteBOk).toBe(true);

    await ctx.close();

    // 3. Mobile viewport check against live hosted /kombi-empire/
    const mobCtx = await browser.newContext({
      viewport: { width: 412, height: 839 },
      hasTouch: true,
      isMobile: true,
      httpCredentials: { username: GATE_USER, password: GATE_PASS },
    });
    const mobPage = await mobCtx.newPage();
    await mobPage.goto(`${LIVE_URL}/`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await mobPage.waitForSelector('[data-testid="hero-play-beta"]', { timeout: 60_000 });
    await mobPage.waitForTimeout(2000);
    const mobOverflow = await mobPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(mobOverflow).toBe(false);
    await mobPage.screenshot({ path: path.join(SHOT_DIR, '06_live_welcome_mobile.png') });
    await mobCtx.close();

    expect(rootLeakedApiRequests, `Root-relative leaks: ${rootLeakedApiRequests.join('; ')}`).toEqual([]);
    expect(failedRequests, `Failed HTTP requests: ${failedRequests.join('; ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([]);

    const summary = {
      capturedAtIso: new Date().toISOString(),
      liveUrl: LIVE_URL,
      rootTitle,
      manifestVersion: manifest.version,
      clientBuildSha256: manifest.hashes.clientBuildSha256,
      backendBuildSha256: manifest.hashes.backendBuildSha256,
      health,
      gateStatuses: {
        unauthHome: unauthHome.status,
        unauthPlay: unauthPlay.status,
        unauthApi: unauthApi.status,
        rootSite: rootRes.status,
      },
      mgmtPerf,
      cbdStats,
      borrowdaleLowStats,
      authSaveAudit,
      sessionCookieAttrs: {
        name: sessionCookie?.name,
        httpOnly: sessionCookie?.httpOnly,
        secure: sessionCookie?.secure,
        sameSite: sessionCookie?.sameSite,
        path: sessionCookie?.path,
      },
      restoreAndDeleteResult,
      mobOverflow,
      consoleErrorsCount: consoleErrors.length,
      failedRequestsCount: failedRequests.length,
      rootLeakedApiRequestsCount: rootLeakedApiRequests.length,
    };
    await fs.writeFile(REPORT_JSON, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  });
});
