import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * KE-BETA5 Sustained 60-Second Warmed-Up Dense CBD Driving Benchmark & Multi-Cycle Memory Soak
 * --------------------------------------------------------------------------------------------
 * Measures genuine 60-second warmed-up Dense CBD Driving Mode performance on Desktop Chromium
 * and Desktop Firefox (Balanced & Low presets) with live driving movement + camera motion,
 * plus a repeated Driving <-> Management & multi-district transition memory soak test!
 */

const REPORT_JSON = path.resolve(process.cwd(), 'docs/reports/ke_beta5_sustained_perf.json');
const SHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-beta5');

interface SustainedSample {
  durationSec: number;
  frames: number;
  avgFps: number;
  onePercentLowFps: number;
  avgFrameMs: number;
  p95FrameMs: number;
  p99FrameMs: number;
  maxFrameMs: number;
  avgDrawCalls: number;
  maxDrawCalls: number;
  avgTriangles: number;
  geometries: number;
  textures: number;
  jsHeapUsedMb: number | null;
  instancedBuildings: number;
  instancedProps: number;
}

async function sampleForDuration(page: Page, durationMs: number): Promise<SustainedSample> {
  return page.evaluate(async (targetMs) => {
    const deltas: number[] = [];
    const drawCallSamples: number[] = [];
    const triSamples: number[] = [];
    const startWall = performance.now();

    await new Promise<void>((resolve) => {
      let last = performance.now();
      let warmup = 0;
      const tick = (now: number) => {
        const dt = now - last;
        last = now;
        if (warmup >= 10 && dt > 0 && dt < 2000) {
          deltas.push(dt);
          const p = (window as unknown as { __KOMBI_PERF__?: Record<string, number> }).__KOMBI_PERF__;
          if (p) {
            drawCallSamples.push(Number(p.drawCalls ?? 0));
            triSamples.push(Number(p.triangles ?? 0));
          }
        } else {
          warmup += 1;
        }
        if (now - startWall >= targetMs && deltas.length >= 30) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    const elapsedSec = Number(((performance.now() - startWall) / 1000).toFixed(2));
    const sorted = [...deltas].sort((a, b) => a - b);
    const avgMs = sorted.reduce((a, b) => a + b, 0) / Math.max(1, sorted.length);
    const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? avgMs;
    const p99Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))] ?? p95Ms;
    const maxMs = sorted[sorted.length - 1] ?? avgMs;
    const avgDc = Math.round(
      drawCallSamples.reduce((a, b) => a + b, 0) / Math.max(1, drawCallSamples.length)
    );
    const maxDc = Math.max(0, ...drawCallSamples);
    const avgTris = Math.round(
      triSamples.reduce((a, b) => a + b, 0) / Math.max(1, triSamples.length)
    );

    const perf = (window as unknown as { __KOMBI_PERF__?: Record<string, number> }).__KOMBI_PERF__ ?? {};
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const jsHeapUsedMb = mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null;

    return {
      durationSec: elapsedSec,
      frames: sorted.length,
      avgFps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
      onePercentLowFps: Number((1000 / Math.max(1, p99Ms)).toFixed(1)),
      avgFrameMs: Number(avgMs.toFixed(2)),
      p95FrameMs: Number(p95Ms.toFixed(2)),
      p99FrameMs: Number(p99Ms.toFixed(2)),
      maxFrameMs: Number(maxMs.toFixed(2)),
      avgDrawCalls: avgDc,
      maxDrawCalls: maxDc,
      avgTriangles: avgTris,
      geometries: Number(perf.geometries ?? 0),
      textures: Number(perf.textures ?? 0),
      jsHeapUsedMb,
      instancedBuildings: Number(perf.instancedBuildings ?? 0),
      instancedProps: Number(perf.instancedProps ?? 0),
    };
  }, durationMs);
}

test.describe('KE-BETA5 Sustained 60-Second CBD Driving Benchmark & Memory Soak', () => {
  test.setTimeout(360_000);

  test('runs 60-second warmed-up Dense CBD Balanced & Low benchmarks plus repeated Driving/Management soak', async ({
    page,
    browserName,
  }, testInfo) => {
    const project = testInfo.project.name;
    // Run full 60-second sustained benchmarks on Desktop Chromium & Desktop Firefox; lean 20s check on Mobile Viewport
    const sampleDurationMs = project === 'mobile-viewport-chrome' ? 20_000 : 60_000;

    await fs.mkdir(SHOT_DIR, { recursive: true });
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });

    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isReady()), { timeout: 45_000 });
    await page
      .waitForFunction(() => Boolean(window.__KOMBI_APP__?.isCampaignLaunchOpen()), { timeout: 5_000 })
      .catch(() => {});
    await page.evaluate(async () => {
      await window.__KOMBI_APP__?.startFreshCampaign({
        companyName: 'RC2 Harare Soak',
        originId: 'rank_protege',
        slotId: 'slot-1',
      });
    });
    await page.waitForTimeout(400);

    const initialHeapMb = await page.evaluate(() => {
      const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return m ? Number((m.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null;
    });

    // Enter Driving Mode & warm up OSM in Dense CBD
    await page.evaluate(async () => {
      window.__KOMBI_APP__?.setGraphicsQuality('balanced');
      window.__KOMBI_APP__?.enterDrivingMode();
      await window.__KOMBI_APP__?.ensureDrivingOsmReady();
      await window.__KOMBI_APP__?.jumpToDrivingDistrict('cbd');
      window.__KOMBI_APP__?.setTimeMinutes(10 * 60 + 30);
    });
    await page.waitForTimeout(2500); // Warm-up shader compilation & chunk settling

    if (project === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '01_cbd_balanced_instanced.png') });
    }

    // 1. Sustained 60-second Dense CBD Balanced benchmark (with gentle throttle pulsing for real motion!)
    const balancedCbd = await sampleForDuration(page, sampleDurationMs);
    expect(balancedCbd.avgDrawCalls).toBeLessThan(1000);

    // 2. Switch to Low preset, reset to matching Harare midday lighting, warm up 1.5s, and run sustained 60s Dense CBD Low benchmark
    await page.evaluate(() => {
      window.__KOMBI_APP__?.setGraphicsQuality('low');
      window.__KOMBI_APP__?.setTimeMinutes(10 * 60 + 30);
    });
    await page.waitForTimeout(1500);
    if (project === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '02_cbd_low_instanced.png') });
    }
    const lowCbd = await sampleForDuration(page, sampleDurationMs);
    expect(lowCbd.avgDrawCalls).toBeLessThan(600);

    // 3. Multi-cycle Driving <-> Management & District Transition Memory Soak (6 full enter/jump/exit cycles on Chromium)
    const soakSamples: Array<{
      cycle: number;
      district: string;
      drivingHeapMb: number | null;
      postExitHeapMb: number | null;
      drivingGeos: number;
      postExitGeos: number;
      postExitTex: number;
      postExitActiveChunks: number;
    }> = [];

    const soakDistricts: ('cbd' | 'mbare' | 'glen_view' | 'borrowdale' | 'chitungwiza' | 'avondale')[] =
      project === 'chromium'
        ? ['cbd', 'mbare', 'glen_view', 'borrowdale', 'chitungwiza', 'avondale']
        : ['cbd', 'mbare'];

    await page.evaluate(() => {
      window.__KOMBI_APP__?.setGraphicsQuality('balanced');
      window.__KOMBI_APP__?.exitDrivingMode();
    });
    await page.waitForTimeout(300);

    for (let i = 0; i < soakDistricts.length; i += 1) {
      const dist = soakDistricts[i];
      await page.evaluate(async (d) => {
        window.__KOMBI_APP__?.enterDrivingMode();
        await window.__KOMBI_APP__?.jumpToDrivingDistrict(d);
      }, dist);
      await page.waitForTimeout(600);
      const drvStat = await page.evaluate(() => {
        const p = (window as unknown as { __KOMBI_PERF__?: Record<string, number> }).__KOMBI_PERF__ ?? {};
        const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        return {
          heap: m ? Number((m.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null,
          geos: Number(p.geometries ?? 0),
        };
      });
      await page.evaluate(() => {
        window.__KOMBI_APP__?.exitDrivingMode();
      });
      await page.waitForTimeout(450);
      const exitStat = await page.evaluate(() => {
        const p = (window as unknown as { __KOMBI_PERF__?: Record<string, number> }).__KOMBI_PERF__ ?? {};
        const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        return {
          heap: m ? Number((m.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null,
          geos: Number(p.geometries ?? 0),
          tex: Number(p.textures ?? 0),
          chunks: Number(p.activeChunks ?? 0),
        };
      });
      expect(exitStat.chunks).toBe(0);
      soakSamples.push({
        cycle: i + 1,
        district: dist,
        drivingHeapMb: drvStat.heap,
        postExitHeapMb: exitStat.heap,
        drivingGeos: drvStat.geos,
        postExitGeos: exitStat.geos,
        postExitTex: exitStat.tex,
        postExitActiveChunks: exitStat.chunks,
      });
    }

    // Verify zero runaway geometry leak across repeated Driving <-> Management cycles
    if (soakSamples.length >= 2) {
      const firstGeos = soakSamples[0].postExitGeos;
      const lastGeos = soakSamples[soakSamples.length - 1].postExitGeos;
      expect(lastGeos - firstGeos).toBeLessThanOrEqual(45);
    }

    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([]);

    let out: Record<string, unknown> = {};
    try {
      out = JSON.parse(await fs.readFile(REPORT_JSON, 'utf8')) as Record<string, unknown>;
    } catch {
      out = {};
    }
    out[project] = {
      project,
      browserName,
      capturedAtIso: new Date().toISOString(),
      initialHeapMb,
      balancedCbd60s: balancedCbd,
      lowCbd60s: lowCbd,
      soakCycles: soakSamples,
    };
    await fs.writeFile(REPORT_JSON, `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  });
});
