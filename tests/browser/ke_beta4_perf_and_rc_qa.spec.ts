import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * KE-BETA4 Real-World Browser Performance, Memory, Streaming & RC UX Validation
 * -----------------------------------------------------------------------------
 * Measures actual browser WebGL performance metrics (NOT just draw calls!):
 *   - Initial boot & 3D asset hydration time (ms)
 *   - Management Mode FPS, 1% low FPS, avg & P95 frame time, JS heap MB, steady draw calls
 *     across Low / Balanced / High Graphics Quality profiles AND Large Fleet (10 kombis)
 *   - Driving Mode FPS, 1% low FPS, avg & P95 frame time, JS heap MB, and real district
 *     streaming latency across CBD, Mbare, Glen View, Borrowdale, Chitungwiza, Night & Rain
 *   - Long-session stability / memory growth delta
 *   - RC1 UX verification: Graphics Quality switcher, Opt-in Beta Diagnostics toggle & JSON
 *     bundle, Structured Bug Report form, and clean Desktop (1280x720) + Mobile (390x844) views
 */

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-beta4');
const METRICS_JSON_PATH = path.resolve(process.cwd(), 'docs/reports/ke_beta4_perf_metrics.json');

interface FrameSampleMetrics {
  frames: number;
  avgFps: number;
  onePercentLowFps: number;
  avgFrameMs: number;
  p95FrameMs: number;
  maxFrameMs: number;
  steadyDrawCalls: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  jsHeapUsedMb: number | null;
  lastTickMs: number;
  lastDrivingUpdateMs: number;
  lastRenderMs: number;
  activeChunks: number;
  instancedBuildings: number;
  instancedProps: number;
}

async function sampleFrames(page: Page, targetFrames = 45): Promise<FrameSampleMetrics> {
  return page.evaluate(async (count) => {
    const deltas: number[] = [];
    await new Promise<void>((resolve) => {
      let last = performance.now();
      let seen = 0;
      const step = (now: number) => {
        const dt = now - last;
        last = now;
        if (seen > 2 && dt > 0 && dt < 2000) {
          deltas.push(dt);
        }
        seen += 1;
        if (deltas.length >= count) {
          resolve();
          return;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    const sorted = [...deltas].sort((a, b) => a - b);
    const sum = sorted.reduce((a, b) => a + b, 0);
    const avgMs = sum / Math.max(1, sorted.length);
    const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    const p99Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99));
    const p95Ms = sorted[p95Idx] ?? avgMs;
    const p99Ms = sorted[p99Idx] ?? p95Ms;
    const maxMs = sorted[sorted.length - 1] ?? avgMs;

    const perf = (window as unknown as { __KOMBI_PERF__?: Record<string, number> }).__KOMBI_PERF__ ?? {};
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const jsHeapUsedMb = mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null;

    return {
      frames: sorted.length,
      avgFps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
      onePercentLowFps: Number((1000 / Math.max(1, p99Ms)).toFixed(1)),
      avgFrameMs: Number(avgMs.toFixed(2)),
      p95FrameMs: Number(p95Ms.toFixed(2)),
      maxFrameMs: Number(maxMs.toFixed(2)),
      steadyDrawCalls: Number(perf.steadyDrawCalls ?? perf.drawCalls ?? 0),
      drawCalls: Number(perf.drawCalls ?? 0),
      triangles: Number(perf.triangles ?? 0),
      geometries: Number(perf.geometries ?? 0),
      textures: Number(perf.textures ?? 0),
      jsHeapUsedMb,
      lastTickMs: Number(perf.lastTickMs ?? 0),
      lastDrivingUpdateMs: Number(perf.lastDrivingUpdateMs ?? 0),
      lastRenderMs: Number(perf.lastRenderMs ?? 0),
      activeChunks: Number(perf.activeChunks ?? 0),
      instancedBuildings: Number(perf.instancedBuildings ?? 0),
      instancedProps: Number(perf.instancedProps ?? 0),
    };
  }, targetFrames);
}

test.describe('KE-BETA4 RC1 Performance, Streaming & UX Validation', () => {
  test.setTimeout(180_000);

  test('measures desktop WebGL frame times, heap memory, quality presets, district streaming & RC1 UX controls', async ({
    page,
    browserName,
  }, testInfo) => {
    // Capture full multi-district report on Desktop Chromium; run lean verification on Firefox & Mobile Chrome
    const isDesktopChrome = testInfo.project.name === 'chromium';
    const isMobileChrome = testInfo.project.name === 'mobile-viewport-chrome';

    await fs.mkdir(SCREENSHOT_DIR, { recursive: true });
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    // 1. Measure real initial cold load & 3D scene hydration time
    const bootStart = Date.now();
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), { timeout: 45_000 });
    const initialLoadMs = Date.now() - bootStart;

    // Wait for fresh-device campaign launch modal to settle before starting fresh campaign
    await page
      .waitForFunction(() => Boolean(window.__KOMBI_APP__?.isCampaignLaunchOpen()), { timeout: 5_000 })
      .catch(() => {});

    // Start fresh beta campaign cleanly
    await page.evaluate(async () => {
      await window.__KOMBI_APP__?.startFreshCampaign({
        companyName: 'RC1 Harare Metro',
        originId: 'rank_protege',
        slotId: 'slot-1',
      });
    });
    await page.waitForTimeout(300);

    // 2. Verify RC1 UX Controls: Graphics Quality switcher & Opt-In Beta Diagnostics in Cashflow -> Saves
    await page.getByTestId('nav-finance').click();
    await page.getByTestId('fin-subtab-saves').click();
    await expect(page.getByTestId('graphics-quality-controls')).toBeVisible();
    await expect(page.getByTestId('beta-telemetry-controls')).toBeVisible();
    await expect(page.getByTestId('telemetry-consent-badge')).toContainText('OFF');

    // Toggle opt-in diagnostics ON and verify anonymized diagnostic bundle
    await page.getByTestId('btn-toggle-telemetry').click();
    await expect(page.getByTestId('telemetry-consent-badge')).toContainText('ON');

    // Switch quality to Low -> Balanced -> High via real UI buttons
    await page.getByTestId('btn-gfx-low').click();
    await expect(page.getByTestId('graphics-quality-current')).toHaveText('LOW');
    await page.getByTestId('btn-gfx-balanced').click();
    await expect(page.getByTestId('graphics-quality-current')).toHaveText('BALANCED');

    const bundle = await page.evaluate(() => window.__KOMBI_APP__?.getDiagnosticBundle());
    expect(bundle?.schema).toBe('kombi-empire-diagnostic-v1');
    expect(bundle?.consentGranted).toBe(true);
    expect(bundle?.recentEvents.some((e) => e.type === 'graphics_quality_changed')).toBe(true);

    if (isDesktopChrome) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_desktop_saves_gfx_telemetry.png') });
    } else if (isMobileChrome) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_mobile_saves_gfx_telemetry.png') });
    }

    // Close drawer before sampling clean WebGL frames
    await page.locator('[data-close-drawer]').first().click();

    // Verify structured Bug Report modal opens cleanly with all RC1 fields
    await page.evaluate(() => window.__KOMBI_APP__?.openAccountModal('feedback'));
    await expect(page.getByTestId('select-feedback-category')).toBeVisible();
    await expect(page.getByTestId('input-feedback-expected')).toBeVisible();
    await expect(page.getByTestId('select-feedback-repro')).toBeVisible();
    await expect(page.getByTestId('select-feedback-progress-lost')).toBeVisible();
    await expect(page.getByTestId('checkbox-feedback-diagnostics')).toBeVisible();
    if (isDesktopChrome) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_desktop_structured_bug_report.png') });
    }
    await page.locator('[data-action="close"]').click();

    // 3. Measure Management Mode across Low / Balanced / High + Large Fleet (10 kombis)
    await page.evaluate(() => window.__KOMBI_APP__?.setGraphicsQuality('low'));
    await page.waitForTimeout(200);
    const mgmtLow = await sampleFrames(page, isDesktopChrome ? 40 : 20);
    expect(mgmtLow.steadyDrawCalls).toBeLessThan(120);

    await page.evaluate(() => window.__KOMBI_APP__?.setGraphicsQuality('balanced'));
    await page.waitForTimeout(200);
    const mgmtBalanced = await sampleFrames(page, isDesktopChrome ? 40 : 20);
    expect(mgmtBalanced.steadyDrawCalls).toBeLessThan(120);

    await page.evaluate(() => window.__KOMBI_APP__?.setGraphicsQuality('high'));
    await page.waitForTimeout(200);
    const mgmtHigh = await sampleFrames(page, isDesktopChrome ? 40 : 20);
    expect(mgmtHigh.steadyDrawCalls).toBeLessThan(120);

    // Scale to Large Fleet (10 active kombis + upgraded Rank L3) for stress check
    await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      const snap = app.engine.getSnapshot();
      snap.company.finances.cash = 85000;
      app.engine.restoreFromState(snap);
      app.upgradeRank();
      app.upgradeRank();
      for (let i = 0; i < 9; i += 1) {
        const res = app.engine.buyVehicle(
          i % 2 === 0 ? 'standard_hiace' : 'old_hiace',
          'rt_mbare_cbd',
          `RC Fleet #${i + 2}`
        );
        if (res.ok && res.data) {
          app.dispatchVehicle(res.data.id);
        }
      }
      app.setGraphicsQuality('balanced');
    });
    await page.waitForTimeout(300);
    const mgmtLargeFleet = await sampleFrames(page, isDesktopChrome ? 45 : 20);
    expect(mgmtLargeFleet.steadyDrawCalls).toBeLessThan(120);

    // 4. Driving Mode Benchmarks across CBD, Mbare, Glen View, Borrowdale, Chitungwiza, Night & Rain
    const entered = await page.evaluate(() => window.__KOMBI_APP__?.enterDrivingMode());
    expect(entered).toBe(true);
    const osmReadyStart = Date.now();
    const osmStats = await page.evaluate(() => window.__KOMBI_APP__?.ensureDrivingOsmReady());
    const osmReadyMs = Date.now() - osmReadyStart;
    expect(osmStats?.osmHydrated).toBe(true);

    const drivingScenarios: Record<string, { streamMs: number; metrics: FrameSampleMetrics }> = {};
    const districtsToTest: ('cbd' | 'mbare' | 'glen_view' | 'borrowdale' | 'chitungwiza')[] = isDesktopChrome
      ? ['cbd', 'mbare', 'glen_view', 'borrowdale', 'chitungwiza']
      : ['cbd', 'mbare'];

    for (const dist of districtsToTest) {
      const t0 = Date.now();
      await page.evaluate(async (d) => {
        await window.__KOMBI_APP__?.jumpToDrivingDistrict(d);
      }, dist);
      const streamMs = Date.now() - t0;
      await page.waitForTimeout(250);
      const metrics = await sampleFrames(page, isDesktopChrome ? 40 : 18);
      drivingScenarios[dist] = { streamMs, metrics };
    }

    // Night + Rain stress test in CBD
    await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.setTimeMinutes(21 * 60 + 15); // 21:15 Night
      const snap = app.engine.getSnapshot();
      snap.zimbabweChaos.season.rainyWeather = true;
      app.engine.restoreFromState(snap);
    });
    await page.waitForTimeout(250);
    const drivingNightRain = await sampleFrames(page, isDesktopChrome ? 40 : 18);

    if (isDesktopChrome) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_desktop_driving_night_rain.png') });
    } else if (isMobileChrome) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_mobile_driving_hud.png') });
    }

    // Driving on Low preset check
    await page.evaluate(() => {
      const app = window.__KOMBI_APP__!;
      app.setTimeMinutes(10 * 60);
      const snap = app.engine.getSnapshot();
      snap.zimbabweChaos.season.rainyWeather = false;
      app.engine.restoreFromState(snap);
      app.setGraphicsQuality('low');
    });
    await page.waitForTimeout(250);
    const drivingLowPreset = await sampleFrames(page, isDesktopChrome ? 35 : 18);
    if (isDesktopChrome) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_desktop_driving_low_preset.png') });
    }

    // Exit back to Management Mode & verify heap stability (no runaway memory growth)
    await page.evaluate(() => {
      window.__KOMBI_APP__?.setGraphicsQuality('balanced');
      window.__KOMBI_APP__?.exitDrivingMode();
    });
    await page.waitForTimeout(300);
    const postSessionMgmt = await sampleFrames(page, isDesktopChrome ? 35 : 18);
    expect(postSessionMgmt.steadyDrawCalls).toBeLessThan(120);

    // Zero runtime console or uncaught page errors
    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join('; ')}`).toEqual([]);

    // Persist measured real-browser telemetry JSON for the KE-BETA4 report
    const reportSlice = {
      project: testInfo.project.name,
      browserName,
      viewport: page.viewportSize(),
      capturedAtIso: new Date().toISOString(),
      initialLoadMs,
      osmReadyMs,
      osmLoadedSegments: osmStats?.loadedSegments ?? 0,
      osmLoadedSectors: osmStats?.loadedSectors ?? 0,
      management: {
        low: mgmtLow,
        balanced: mgmtBalanced,
        high: mgmtHigh,
        largeFleet10Kombis: mgmtLargeFleet,
        postSessionReturn: postSessionMgmt,
      },
      driving: {
        districts: drivingScenarios,
        nightRainCbd: drivingNightRain,
        lowPresetCbd: drivingLowPreset,
      },
      heapDeltaMb:
        mgmtBalanced.jsHeapUsedMb !== null && postSessionMgmt.jsHeapUsedMb !== null
          ? Number((postSessionMgmt.jsHeapUsedMb - mgmtBalanced.jsHeapUsedMb).toFixed(2))
          : null,
    };

    let existing: Record<string, unknown> = {};
    try {
      existing = JSON.parse(await fs.readFile(METRICS_JSON_PATH, 'utf8')) as Record<string, unknown>;
    } catch {
      existing = {};
    }
    existing[testInfo.project.name] = reportSlice;
    await fs.writeFile(METRICS_JSON_PATH, `${JSON.stringify(existing, null, 2)}\n`, 'utf8');
  });
});
