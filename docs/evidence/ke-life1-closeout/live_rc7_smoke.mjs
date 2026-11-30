import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const BASE = (process.env.LIVE_BASE_URL || 'https://timire.co.zw/kombi-empire').replace(/\/$/, '');
const SHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-life1-rc7-live');
const REPORT_PATH = path.resolve(
  process.cwd(),
  'docs/evidence/ke-life1-closeout/live_rc7_smoke.json'
);
fs.mkdirSync(SHOT_DIR, { recursive: true });

const report = {
  generatedAtIso: new Date().toISOString(),
  base: BASE,
  expectedVersion: '0.9.0-rc.7',
  checks: {},
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  responses: [],
  screenshots: [],
};

function attachDiagnostics(page, tag) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') report.consoleErrors.push({ tag, text: msg.text() });
  });
  page.on('pageerror', (err) => report.pageErrors.push({ tag, text: err.message }));
  page.on('requestfailed', (req) => {
    report.failedRequests.push({ tag, url: req.url(), failure: req.failure()?.errorText ?? 'unknown' });
  });
  page.on('response', (res) => {
    const url = res.url();
    if (
      url.includes('/assets/') ||
      url.includes('/data/') ||
      url.includes('.glb') ||
      /\.(png|jpg|jpeg|webp|svg|mp3|wav|ogg|json|js|css)(\?|$)/i.test(url)
    ) {
      report.responses.push({ tag, url, status: res.status() });
    }
  });
}

async function shot(page, file) {
  const full = path.join(SHOT_DIR, file);
  await page.screenshot({ path: full });
  report.screenshots.push(path.relative(process.cwd(), full).replaceAll('\\', '/'));
}

async function freshCampaign(page) {
  await page.goto(`${BASE}/play/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase('kombi-empire-db');
      request.onsuccess = request.onerror = request.onblocked = () => resolve();
    });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => {
      const app = window.__KOMBI_APP__;
      return Boolean(app?.isReady() && app.isCampaignLaunchOpen());
    },
    { timeout: 180_000 }
  );
  const name = page.getByTestId('input-company-name');
  if (await name.isVisible()) await name.fill('RC7 Live QA');
  await page.getByTestId('origin-mechanic_protege').click();
  await page.getByTestId('cl-slot-slot-1').click();
  await page.getByTestId('btn-start-fresh-campaign').click();
  await page.waitForFunction(() => !window.__KOMBI_APP__.isCampaignLaunchOpen(), { timeout: 20_000 });
}

async function enterDriving(page) {
  await page.getByTestId('btn-drive-top').click();
  await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), { timeout: 20_000 });
  const osm = await page.evaluate(() => window.__KOMBI_APP__.ensureDrivingOsmReady());
  assert.equal(osm.osmHydrated, true, 'live OSM hydration');
  assert.ok(osm.loadedSegments > 6000, `live loaded segments: ${osm.loadedSegments}`);
  return osm;
}

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  attachDiagnostics(page, 'desktop');

  // Anonymous welcome page.
  const welcome = await context.request.get(`${BASE}/`, { maxRedirects: 0 });
  report.checks.welcomeStatus = welcome.status();
  assert.equal(welcome.status(), 200);
  assert.match(await welcome.text(), /RUN HARARE'S/);
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  await page.waitForFunction(
    () => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0),
    { timeout: 45_000 }
  );
  await shot(page, '01_welcome_desktop.png');

  // Anonymous API + manifest.
  const health = await context.request.get(`${BASE}/api/health`);
  report.checks.healthStatus = health.status();
  report.checks.healthBody = await health.json();
  assert.equal(health.status(), 200);
  assert.equal(report.checks.healthBody.ok, true);
  const manifestResponse = await context.request.get(`${BASE}/build-manifest.json`);
  report.checks.manifestStatus = manifestResponse.status();
  const manifest = await manifestResponse.json();
  report.checks.manifest = manifest;
  assert.equal(manifest.version, report.expectedVersion);
  assert.equal(manifest.git.dirty, false);
  assert.equal(manifest.saveSchemaVersion, 12);

  // Welcome → game launch.
  await page.getByTestId('hero-play-beta').click();
  await page.waitForURL(/\/play\/?$/, { timeout: 20_000 });
  await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), { timeout: 180_000 });
  report.checks.launchUrl = page.url();

  await freshCampaign(page);
  const osm = await enterDriving(page);
  report.checks.osm = osm;
  await page.waitForTimeout(700);
  await shot(page, '02_normal_driving_desktop.png');

  // District activity + traffic + patrol diagnostics.
  const districts = ['cbd', 'mbare', 'southerton', 'highfield', 'glen_view', 'borrowdale'];
  report.checks.districts = {};
  for (const district of districts) {
    await page.evaluate(async (id) => {
      await window.__KOMBI_APP__.jumpToDrivingDistrict(id);
      window.__KOMBI_APP__.setDrivingTestInput(null);
    }, district);
    await page.waitForTimeout(450);
    const diag = await page.evaluate(() => window.__KOMBI_APP__.getKeLife1Diagnostics());
    report.checks.districts[district] = {
      active: diag.active,
      districtId: diag.activity?.districtId,
      trafficDistrictId: diag.trafficProfile?.districtId,
      targetAgents: diag.trafficProfile?.targetAgents,
      patrolCount: diag.patrolCount,
      rankNpcCount: diag.rankNpcCount,
      rankNpcRoleCounts: diag.rankNpcRoleCounts,
      decorVisible: diag.drivingDiagnostics?.keLife1Decor?.visiblePlacements,
      npcVisible: diag.drivingDiagnostics?.keLife1NpcVisible,
    };
    assert.equal(diag.activity?.districtId, district);
    assert.ok((diag.drivingDiagnostics?.keLife1Decor?.visiblePlacements ?? 0) > 0);
  }

  // High-speed attempt on Borrowdale arterial using real physics and test input.
  await page.evaluate(async () => {
    await window.__KOMBI_APP__.jumpToDrivingDistrict('borrowdale');
    window.__KOMBI_APP__.setDrivingTestInput({
      throttle: 1,
      brake: 0,
      steer: 0,
      handbrake: false,
    });
  });
  let highSpeed = { reachedKmh: 0, timedOut: false };
  try {
    await page.waitForFunction(() => window.__KOMBI_APP__.getDrivingSession().physics.speedKmh >= 60, {
      timeout: 25_000,
    });
    highSpeed.reachedKmh = await page.evaluate(
      () => window.__KOMBI_APP__.getDrivingSession().physics.speedKmh
    );
  } catch {
    highSpeed.timedOut = true;
    highSpeed.reachedKmh = await page.evaluate(
      () => window.__KOMBI_APP__.getDrivingSession().physics.speedKmh
    );
  }
  await page.evaluate(() => window.__KOMBI_APP__.setDrivingTestInput(null));
  report.checks.highSpeed = highSpeed;
  await shot(page, '03_high_speed_driving_desktop.png');
  assert.ok(highSpeed.reachedKmh >= 60, `live high-speed reached only ${highSpeed.reachedKmh} km/h`);

  // Passenger pickup at real CBD rank.
  await page.evaluate(async () => {
    await window.__KOMBI_APP__.jumpToDrivingDistrict('cbd');
    const app = window.__KOMBI_APP__;
    const rank = app.getDrivingPoi('poi_cbd_rank');
    const s = app.getDrivingSession();
    s.physics.x = rank.x;
    s.physics.z = rank.z;
    s.physics.vx = 0;
    s.physics.vz = 0;
    s.physics.speedKmh = 0;
    s.physics.forwardSpeedMs = 0;
    app.setDrivingTestInput(null);
  });
  await page.waitForFunction(
    () => {
      const prompt = window.__KOMBI_APP__.getDrivingSession().getSummary().nearbyPrompt;
      return prompt?.kind === 'board_passengers' && prompt.canExecute;
    },
    { timeout: 15_000 }
  );
  await shot(page, '04_contextual_interaction.png');
  await page.getByTestId('btn-drv-interact').click();
  await page.waitForFunction(
    () => window.__KOMBI_APP__.getDrivingSession().getSummary().onboardPassengers > 0,
    { timeout: 10_000 }
  );
  const passenger = await page.evaluate(() => ({
    trip: document.querySelector('[data-testid="drv-passenger-trip"]')?.textContent,
    stop: document.querySelector('[data-testid="drv-stop-status"]')?.textContent,
    guidance: document.querySelector('[data-testid="drv-turn-guidance"]')?.textContent,
  }));
  report.checks.passenger = passenger;
  await shot(page, '05_passenger_navigation.png');
  assert.ok(passenger.trip && passenger.trip.length > 0);

  // Enforcement warning via visible-patrol observation seam.
  await page.evaluate(() => {
    const app = window.__KOMBI_APP__;
    const s = app.getDrivingSession();
    s.physics.speedKmh = 95;
    s.physics.forwardSpeedMs = 95 / 3.6;
    s.physics.speedLimitKmh = 60;
    s.observeMobilePatrolSpeeding({
      sourceId: 'rc7_live_qa',
      activity: { enforcementPresence: 0.9 },
    });
  });
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="drv-enforcement-status"]')?.textContent?.includes('ZRP'),
    { timeout: 15_000 }
  );
  await shot(page, '06_enforcement_warning.png');

  // Mobile driving layout, then return to Management Mode.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const mobileLayout = await page.evaluate(() => {
    const el = (selector) => document.querySelector(selector).getBoundingClientRect();
    return {
      overflowPx: document.documentElement.scrollWidth - window.innerWidth,
      minimapWidth: el('[data-drv="minimap"]').width,
      interactHeight: el('[data-testid="btn-drv-interact"]').height,
    };
  });
  report.checks.mobileLayout = mobileLayout;
  assert.ok(mobileLayout.overflowPx <= 2);
  assert.ok(mobileLayout.minimapWidth <= 140);
  assert.ok(mobileLayout.interactHeight >= 44);
  await shot(page, '07_mobile_driving_390x844.png');
  await page.getByTestId('btn-exit-driving').click();
  await page.waitForFunction(() => !window.__KOMBI_APP__.isDrivingMode(), { timeout: 20_000 });
  await shot(page, '08_management_mode.png');

  // Fresh mobile context.
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileContext.newPage();
  attachDiagnostics(mobilePage, 'mobile');
  await freshCampaign(mobilePage);
  await enterDriving(mobilePage);
  await mobilePage.waitForTimeout(500);
  report.checks.mobileTouchControls = await mobilePage
    .getByTestId('driving-touch-controls')
    .isVisible();
  assert.equal(report.checks.mobileTouchControls, true);
  await shot(mobilePage, '09_fresh_mobile_driving.png');
  await mobileContext.close();

  const badResponses = report.responses.filter((r) => r.status >= 400);
  report.checks.badAssetResponses = badResponses;
  assert.deepEqual(badResponses, []);
  assert.deepEqual(report.failedRequests, []);
  assert.deepEqual(report.consoleErrors, []);
  assert.deepEqual(report.pageErrors, []);

  await context.close();
  report.checks.result = 'PASS';
} catch (error) {
  report.checks.result = 'FAIL';
  report.checks.error = String(error?.stack ?? error);
  process.exitCode = 1;
} finally {
  fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ result: report.checks.result, report: REPORT_PATH }, null, 2));
}
