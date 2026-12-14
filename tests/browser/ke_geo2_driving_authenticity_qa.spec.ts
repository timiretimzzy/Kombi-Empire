import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect } from '@playwright/test';

const SHOT_DIR = resolve(process.cwd(), 'docs/reports/screenshots/ke-geo2');

test.describe('KE-GEO2: Harare Driving Authenticity, Traffic, F8 Inspector & Perf QA', () => {
  test('verifies live Rezende/Mbare/Mufakose/Vainona/Mt Pleasant traffic, F8 inspector, grounding & FPS', async ({
    page,
    browserName,
  }) => {
    mkdirSync(SHOT_DIR, { recursive: true });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1366, height: 820 });
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      localStorage.clear();
      sessionStorage.clear();
      await new Promise<void>((res) => {
        const req = indexedDB.deleteDatabase('kombi-empire-db');
        req.onsuccess = req.onerror = req.onblocked = () => res();
      });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () =>
        Boolean((window as unknown as { __KOMBI_APP__?: { isReady?: () => boolean } }).__KOMBI_APP__?.isReady?.()) &&
        Boolean((window as unknown as { __KOMBI_APP__?: { isCampaignLaunchOpen?: () => boolean } }).__KOMBI_APP__?.isCampaignLaunchOpen?.()),
      undefined,
      { timeout: 90_000 }
    );

    await page.getByTestId('origin-rank_protege').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(
      () => Boolean((window as unknown as { __KOMBI_APP__?: { isDrivingMode?: () => boolean } }).__KOMBI_APP__?.isDrivingMode?.()),
      undefined,
      { timeout: 45_000 }
    );
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: { ensureDrivingOsmReady: () => Promise<unknown> };
      }).__KOMBI_APP__;
      await app.ensureDrivingOsmReady();
    });

    // Enable F8 KE-GEO2 Traffic & Geo Inspector and let traffic run briefly
    await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          setGeoInspectorEnabled?: (enabled: boolean) => boolean;
          reseedTraffic?: (seed: number) => unknown;
          setDrivingTestInput: (input: Record<string, unknown> | null) => void;
        };
      }).__KOMBI_APP__;
      app.reseedTraffic?.(20261214);
      app.setGeoInspectorEnabled?.(true);
      app.setDrivingTestInput({ throttle: 0.45, steer: 0, brake: 0 });
    });
    await page.waitForTimeout(1400);
    await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: { setDrivingTestInput: (input: Record<string, unknown> | null) => void };
      }).__KOMBI_APP__;
      app.setDrivingTestInput(null);
    });

    const rezendeSnap = await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          getGeoInspectorSnapshot?: () => {
            districtId: string;
            lane: { laneCount: number; status: string; laneSource: string };
            aheadSignal: { aspect: string; controlSource: string };
            traffic: { activeAgents: number; fullLodCount: number; reducedLodCount: number; seed: number; paused: boolean };
          };
          setTrafficPaused?: (p: boolean) => boolean;
          stepTrafficOnce?: (dt?: number) => { simTimeSeconds: number };
        };
      }).__KOMBI_APP__;
      const snap = app.getGeoInspectorSnapshot?.();
      const paused = app.setTrafficPaused?.(true);
      const stepped = app.stepTrafficOnce?.(0.05);
      app.setTrafficPaused?.(false);
      return { snap, paused, stepped };
    });

    expect(rezendeSnap.snap).toBeTruthy();
    expect(rezendeSnap.snap!.traffic.activeAgents).toBeGreaterThan(8);
    expect(rezendeSnap.snap!.lane.laneCount).toBeGreaterThanOrEqual(1);
    expect(rezendeSnap.paused).toBe(true);
    expect(rezendeSnap.stepped!.simTimeSeconds).toBeGreaterThan(0);

    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '01_rezende_cbd_traffic_inspector.png') });
    }

    // Turn off F8 inspector so clean city captures & perf measurement run with 0 debug draw calls
    await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: { setGeoInspectorEnabled?: (enabled: boolean) => boolean };
      }).__KOMBI_APP__;
      app.setGeoInspectorEnabled?.(false);
    });

    // Measure live FPS & frame-time over ~1.5s of active Harare traffic simulation
    const perf = await page.evaluate(async () => {
      const frameTimes: number[] = [];
      let last = performance.now();
      await new Promise<void>((done) => {
        let count = 0;
        const tick = (now: number) => {
          frameTimes.push(now - last);
          last = now;
          count += 1;
          if (count >= 45) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const sorted = [...frameTimes].sort((a, b) => a - b);
      const avgMs = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
      const p99Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
      const app = (window as unknown as {
        __KOMBI_APP__: {
          getTrafficDiagnostics?: () => { activeAgents: number; fullLodCount: number; reducedLodCount: number };
          getKeLife1Diagnostics?: () => { rankNpcCount: number; drivingDiagnostics?: Record<string, unknown> };
        };
      }).__KOMBI_APP__;
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return {
        avgFrameMs: Number(avgMs.toFixed(2)),
        avgFps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
        p99FrameMs: Number(p99Ms.toFixed(2)),
        traffic: app.getTrafficDiagnostics?.() ?? null,
        rankNpcCount: app.getKeLife1Diagnostics?.().rankNpcCount ?? 0,
        heapMb: mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null,
      };
    });

    expect(perf.avgFps).toBeGreaterThan(10);

    // Traverse Mbare, Mufakose, Vainona, Mount Pleasant & Warren Park corridors
    const districtsToVisit: Array<{ id: string; shot?: string }> = [
      { id: 'mbare', shot: '02_mbare_arterial_traffic.png' },
      { id: 'mufakose', shot: '03_mufakose_corridor.png' },
      { id: 'vainona', shot: '04_vainona_plateau.png' },
      { id: 'mount_pleasant', shot: '05_mount_pleasant_corridor.png' },
      { id: 'warren_park' },
    ];

    for (const d of districtsToVisit) {
      await page.evaluate(async (districtId) => {
        const app = (window as unknown as {
          __KOMBI_APP__: {
            jumpToDrivingDistrict: (id: string) => Promise<void>;
            reseedTraffic?: (seed: number) => unknown;
          };
        }).__KOMBI_APP__;
        await app.jumpToDrivingDistrict(districtId);
        app.reseedTraffic?.(20261214);
      }, d.id);
      await page.waitForTimeout(700);
      const activeCount = await page.evaluate(() => {
        const app = (window as unknown as {
          __KOMBI_APP__: { getTrafficDiagnostics?: () => { activeAgents: number } };
        }).__KOMBI_APP__;
        return app.getTrafficDiagnostics?.().activeAgents ?? 0;
      });
      expect(activeCount).toBeGreaterThan(4);
      if (browserName === 'chromium' && d.shot) {
        await page.screenshot({ path: resolve(SHOT_DIR, d.shot) });
      }
    }

    // Mobile 390x844 driving HUD check (zero horizontal overflow)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(2);
    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '06_mobile_390x844_driving.png') });
      writeFileSync(
        resolve(SHOT_DIR, 'perf_metrics.json'),
        JSON.stringify({ browserName, perf, mobileOverflow, errors }, null, 2),
        'utf-8'
      );
    }

    expect(errors).toEqual([]);
  });
});
