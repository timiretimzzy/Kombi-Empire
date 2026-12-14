import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const SHOT_DIR = resolve(process.cwd(), 'docs/reports/screenshots/ke-geo3');

test.describe('KE-GEO3: Clean Sidewalks, Functional 3-Lens Signals & LHT Chevron Nav Line QA', () => {
  test('verifies Rezende, Mbare, Mufakose, Vainona, Mount Pleasant, Warren Park, signals & mobile HUD', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    mkdirSync(SHOT_DIR, { recursive: true });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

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
        __KOMBI_APP__: {
          ensureDrivingOsmReady: () => Promise<unknown>;
          setGeoInspectorEnabled?: (v: boolean) => boolean;
          reseedTraffic?: (seed: number) => unknown;
        };
      }).__KOMBI_APP__;
      await app.ensureDrivingOsmReady();
      app.reseedTraffic?.(20261214);
      app.setGeoInspectorEnabled?.(true);
    });
    await page.waitForTimeout(900);

    const rezendeInfo = await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          getGeoInspectorSnapshot?: () => {
            districtId: string;
            lane: { status: string; laneCount: number };
            aheadSignal: { aspect: string; controlSource: string };
            traffic: { activeAgents: number; fullLodCount: number };
          };
        };
      }).__KOMBI_APP__;
      return app.getGeoInspectorSnapshot?.() ?? null;
    });
    expect(rezendeInfo).toBeTruthy();
    expect(rezendeInfo!.traffic.activeAgents).toBeGreaterThan(8);
    expect(rezendeInfo!.traffic.fullLodCount).toBeGreaterThan(0);

    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '01_rezende_julius_nyerere_nav_chevrons.png') });
    }

    await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: { setGeoInspectorEnabled?: (v: boolean) => boolean };
      }).__KOMBI_APP__;
      app.setGeoInspectorEnabled?.(false);
    });

    // Measure live FPS with KE-GEO3 3-aspect signals + clean sidewalks + animated chevron nav line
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
          getTrafficDiagnostics?: () => { activeAgents: number; fullLodCount: number; reducedLodCount: number; queuedAtSignalCount: number };
        };
      }).__KOMBI_APP__;
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return {
        avgFrameMs: Number(avgMs.toFixed(2)),
        avgFps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
        p99FrameMs: Number(p99Ms.toFixed(2)),
        traffic: app.getTrafficDiagnostics?.() ?? null,
        heapMb: mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null,
      };
    });
    expect(perf.avgFps).toBeGreaterThan(10);

    const stops: Array<{ id: string; shot?: string }> = [
      { id: 'mbare', shot: '02_mbare_intersection_clean_sidewalks_signals.png' },
      { id: 'mufakose', shot: '03_mufakose_corridor.png' },
      { id: 'vainona', shot: '04_vainona_corridor.png' },
      { id: 'mount_pleasant', shot: '05_mount_pleasant_corridor.png' },
      { id: 'warren_park' },
    ];
    for (const s of stops) {
      await page.evaluate(async (districtId) => {
        const app = (window as unknown as {
          __KOMBI_APP__: { jumpToDrivingDistrict: (id: string) => Promise<void> };
        }).__KOMBI_APP__;
        await app.jumpToDrivingDistrict(districtId);
      }, s.id);
      await page.waitForTimeout(650);
      if (browserName === 'chromium' && s.shot) {
        await page.screenshot({ path: resolve(SHOT_DIR, s.shot) });
      }
    }

    // Also verify mobile 390x844 overflow at Mbare WITH the active signal pill visible!
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: { jumpToDrivingDistrict: (id: string) => Promise<void> };
      }).__KOMBI_APP__;
      await app.jumpToDrivingDistrict('mbare');
    });
    await page.waitForTimeout(450);
    const mobileSignalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileSignalOverflow).toBeLessThanOrEqual(2);

    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: { jumpToDrivingDistrict: (id: string) => Promise<void> };
      }).__KOMBI_APP__;
      await app.jumpToDrivingDistrict('warren_park');
    });
    await page.waitForTimeout(450);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(2);
    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '06_warren_park_mobile_390x844.png') });
      writeFileSync(
        resolve(SHOT_DIR, 'perf_metrics.json'),
        JSON.stringify({ browserName, perf, mobileOverflow, mobileSignalOverflow, errors }, null, 2),
        'utf-8'
      );
    }
    expect(errors).toEqual([]);
  });
});
