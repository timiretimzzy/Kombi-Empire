import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const SHOT_DIR = resolve(process.cwd(), 'docs/reports/screenshots/ke-geo4');

test.describe('KE-GEO4: Harare Flyovers, Elevated Bridges & Interchange Reconstruction QA', () => {
  test('captures multi-angle Mbare Flyover & Mbudzi Interchange views, F8 elevation telemetry & FPS', async ({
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

    // 1. Wide overview of Mbare Abdel Gamal Nasser / Simon Mazorodze Flyover (far_chase)
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          ensureDrivingOsmReady: () => Promise<unknown>;
          jumpToDrivingCoords?: (x: number, z: number, headingRad?: number) => Promise<void>;
          setDrivingCamera: (mode: string) => void;
          setGeoInspectorEnabled?: (v: boolean) => boolean;
        };
      }).__KOMBI_APP__;
      await app.ensureDrivingOsmReady();
      app.setGeoInspectorEnabled?.(false);
      app.setDrivingCamera('far_chase');
      await app.jumpToDrivingCoords?.(-840, 1735, 0.45);
    });
    await page.waitForTimeout(850);
    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '01_mbare_flyover_overview.png') });
    }

    // 2. Side / approach view showing vertical separation, deck thickness, piers & shadow
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          jumpToDrivingCoords?: (x: number, z: number, headingRad?: number) => Promise<void>;
          setDrivingCamera: (mode: string) => void;
        };
      }).__KOMBI_APP__;
      app.setDrivingCamera('chase');
      await app.jumpToDrivingCoords?.(-848, 1776, 1.48);
    });
    await page.waitForTimeout(650);
    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '02_mbare_flyover_side_separation.png') });
    }

    // 3. Driving underneath on the lower road (Lytton Road / Simon Mazorodze below Abdel Gamal Nasser)
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          jumpToDrivingCoords?: (x: number, z: number, headingRad?: number) => Promise<void>;
          setDrivingCamera: (mode: string) => void;
        };
      }).__KOMBI_APP__;
      app.setDrivingCamera('chase');
      await app.jumpToDrivingCoords?.(-872, 1690, 1.3);
    });
    await page.waitForTimeout(650);
    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '03_mbare_flyover_underneath_lower_road.png') });
    }

    // 4. Elevated deck view directly ON Abdel Gamal Nasser Flyover span `s_4151` with F8 Inspector
    //    proving `flyover_interchange` (`osm_mapped`, `+5.8 m` lift, `4.95 m` clear headroom)!
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          jumpToDrivingCoords?: (x: number, z: number, headingRad?: number) => Promise<void>;
          setDrivingCamera: (mode: string) => void;
          setGeoInspectorEnabled?: (v: boolean) => boolean;
        };
      }).__KOMBI_APP__;
      app.setDrivingCamera('chase');
      await app.jumpToDrivingCoords?.(-805, 1798, 0.35);
      app.setGeoInspectorEnabled?.(true);
    });
    await page.waitForTimeout(750);

    const flyoverSnap = await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          getGeoInspectorSnapshot?: () => {
            segment: { name: string; isBridge: boolean };
            elevated: { kind: string; provenance: string; deckLiftMeters: number; clearHeadroomMeters: number };
          };
        };
      }).__KOMBI_APP__;
      return app.getGeoInspectorSnapshot?.() ?? null;
    });
    expect(flyoverSnap).toBeTruthy();
    expect(flyoverSnap!.elevated.kind).toBe('flyover_interchange');
    expect(flyoverSnap!.elevated.provenance).toBe('osm_mapped');
    expect(flyoverSnap!.elevated.deckLiftMeters).toBeGreaterThanOrEqual(5.5);
    expect(flyoverSnap!.elevated.clearHeadroomMeters).toBeGreaterThanOrEqual(4.8);

    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '04_mbare_flyover_elevated_deck_f8.png') });
    }

    // Turn off F8 inspector and measure live FPS at the flyover complex
    await page.evaluate(() => {
      const app = (window as unknown as {
        __KOMBI_APP__: { setGeoInspectorEnabled?: (v: boolean) => boolean };
      }).__KOMBI_APP__;
      app.setGeoInspectorEnabled?.(false);
    });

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
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return {
        avgFrameMs: Number(avgMs.toFixed(2)),
        avgFps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
        p99FrameMs: Number(p99Ms.toFixed(2)),
        heapMb: mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null,
      };
    });
    expect(perf.avgFps).toBeGreaterThan(10);

    // 5. Mbudzi / Trabablas Interchange overview (Simon Mazorodze + High Glen trunk_link ramps)
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          jumpToDrivingCoords?: (x: number, z: number, headingRad?: number) => Promise<void>;
          setDrivingCamera: (mode: string) => void;
        };
      }).__KOMBI_APP__;
      app.setDrivingCamera('far_chase');
      await app.jumpToDrivingCoords?.(-6449, 9984, -2.35);
    });
    await page.waitForTimeout(800);
    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '05_mbudzi_trabablas_interchange_overview.png') });
    }

    // 6. Mobile 390x844 view at Mbare Flyover
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(async () => {
      const app = (window as unknown as {
        __KOMBI_APP__: {
          jumpToDrivingCoords?: (x: number, z: number, headingRad?: number) => Promise<void>;
          setDrivingCamera: (mode: string) => void;
        };
      }).__KOMBI_APP__;
      app.setDrivingCamera('chase');
      await app.jumpToDrivingCoords?.(-813, 1772, 0.35);
    });
    await page.waitForTimeout(550);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(2);
    if (browserName === 'chromium') {
      await page.screenshot({ path: resolve(SHOT_DIR, '06_mbare_flyover_mobile_390x844.png') });
      writeFileSync(
        resolve(SHOT_DIR, 'perf_metrics.json'),
        JSON.stringify({ browserName, perf, mobileOverflow, flyoverSnap, errors }, null, 2),
        'utf-8'
      );
    }

    expect(errors).toEqual([]);
  });
});
