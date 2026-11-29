import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';

/**
 * KE-LIFE1 Stage 4 — integrated living-world seam QA.
 *
 * Verifies the real browser runtime is using the deterministic activity profile,
 * police patrol simulation, rank NPC simulation, OSM-derived infrastructure and
 * quality-gated decor/NPC presentation, then captures district visual evidence.
 */

const SHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-life1/stage4');
const EVIDENCE_DIR = path.resolve(process.cwd(), 'docs/evidence/ke-life1-integration/logs');

/** Keep each browser project's captures and summary separate so cross-project QA never overwrites Chromium evidence. */
function evidencePaths(testInfo: TestInfo): { shotDir: string; summaryPath: string } {
  const project = testInfo.project.name;
  return {
    shotDir: project === 'chromium' ? SHOT_DIR : path.join(SHOT_DIR, project),
    summaryPath:
      project === 'chromium'
        ? path.join(EVIDENCE_DIR, 'stage4-browser-summary.json')
        : path.join(EVIDENCE_DIR, `stage4-browser-summary-${project}.json`),
  };
}

interface KeLife1DecorStats {
  graphicsPreset: string;
  geographyHydrated: boolean;
  placementCount: number;
  placementCap: number;
  visiblePlacements: number;
  drawnPoolLayers: number;
  maxIncrementalDrawCalls: number;
}

interface KeLife1Diagnostics {
  active: boolean;
  activity: {
    districtId: string;
    hourBucket: string;
    weather: string;
    congestion: string;
    rankActivity: number;
    streetActivity: number;
    enforcementPresence: number;
  } | null;
  trafficProfile: {
    districtId: string;
    hourBucket: string;
    weather: string;
    congestion: string;
    maxAgents: number;
    targetAgents: number;
    speedFactor: number;
  } | null;
  patrolCount: number;
  patrolSources: Array<{ id: string; name: string; kind: string }>;
  rankNpcCount: number;
  rankNpcRoleCounts: Record<string, number>;
  infrastructureSummary: Record<string, number>;
  drivingDiagnostics: {
    activeChunks: number;
    instancedBuildings: number;
    instancedProps: number;
    instancedPoolDraws: number;
    keLife1Decor: KeLife1DecorStats | null;
    keLife1NpcVisible: number;
    keLife1NpcDrawCalls: number;
    keLife1StaticCommutersGated: boolean;
  } | null;
}

interface PerfHook {
  drawCalls: number;
  steadyDrawCalls: number;
  shadowPassDrawCalls: number;
  lastFrameRanShadowPass: boolean;
  fps: number;
}

interface KombiAppHook {
  isReady: () => boolean;
  isCampaignLaunchOpen: () => boolean;
  enterDrivingMode: (vehicleId?: string) => boolean;
  isDrivingMode: () => boolean;
  getDrivingSession: () => { physics: { x: number; z: number; speedKmh: number } } | null;
  getDrivingPoi: (id: string) => { id: string; x: number; z: number } | null;
  ensureDrivingOsmReady: () => Promise<{ osmHydrated: boolean }>;
  jumpToDrivingDistrict: (districtId: string) => Promise<void>;
  setTimeMinutes: (minuteOfDay: number) => void;
  setDrivingTestInput: (input: null) => void;
  getKeLife1Diagnostics: () => KeLife1Diagnostics;
}

const FORBIDDEN_PLAYER_COPY = [
  'real harare osm',
  'schema v12',
  'devresettoken',
  'devverificationtoken',
  'traffic profile',
  'rank npc',
];

async function diagnostics(page: Page): Promise<KeLife1Diagnostics> {
  return page.evaluate(() =>
    (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.getKeLife1Diagnostics()
  );
}

async function samplePerf(page: Page): Promise<{ minDrawCalls: number; last: PerfHook }> {
  let minDrawCalls = Number.POSITIVE_INFINITY;
  let last: PerfHook | null = null;
  for (let i = 0; i < 10; i += 1) {
    await page.waitForTimeout(120);
    const sample = await page.evaluate(
      () => (window as unknown as { __KOMBI_PERF__: PerfHook }).__KOMBI_PERF__
    );
    if (!sample) continue;
    last = sample;
    if (!sample.lastFrameRanShadowPass && sample.drawCalls > 0) {
      minDrawCalls = Math.min(minDrawCalls, sample.drawCalls);
    }
  }
  if (!last) throw new Error('No WebGL performance telemetry observed');
  return { minDrawCalls, last };
}

async function assertNoDeveloperCopy(page: Page, stage: string): Promise<void> {
  const text = ((await page.locator('body').textContent()) ?? '').toLowerCase();
  for (const term of FORBIDDEN_PLAYER_COPY) {
    expect(text, `${stage}: leaked player-facing copy "${term}"`).not.toContain(term);
  }
}

async function captureDistrict(
  page: Page,
  districtId: string,
  file: string,
  summary: Record<string, unknown>,
  shotDir: string
): Promise<void> {
  await page.evaluate(async (id) => {
    const api = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
    await api.jumpToDrivingDistrict(id);
    api.setDrivingTestInput(null);
  }, districtId);
  await page.waitForTimeout(1100);
  const diag = await diagnostics(page);
  expect(diag.active, `${districtId}: driving mode stayed active`).toBe(true);
  expect(diag.activity?.districtId, `${districtId}: activity district`).toBe(districtId);
  expect(diag.trafficProfile?.districtId, `${districtId}: traffic profile district`).toBe(districtId);
  expect(diag.drivingDiagnostics?.keLife1Decor, `${districtId}: decor stats present`).not.toBeNull();
  expect(
    diag.drivingDiagnostics!.keLife1Decor!.visiblePlacements,
    `${districtId}: visible decor placements`
  ).toBeGreaterThan(0);
  const perf = await samplePerf(page);
  expect(perf.minDrawCalls, `${districtId}: steady draw calls < 120`).toBeLessThan(120);
  summary[districtId] = {
    activity: diag.activity,
    trafficProfile: diag.trafficProfile,
    patrolCount: diag.patrolCount,
    rankNpcCount: diag.rankNpcCount,
    decor: diag.drivingDiagnostics?.keLife1Decor,
    npcVisible: diag.drivingDiagnostics?.keLife1NpcVisible,
    npcDrawCalls: diag.drivingDiagnostics?.keLife1NpcDrawCalls,
    minDrawCalls: perf.minDrawCalls,
    lastDrawCalls: perf.last.drawCalls,
    steadyDrawCalls: perf.last.steadyDrawCalls,
  };
  await page.screenshot({ path: path.join(shotDir, file) });
  await assertNoDeveloperCopy(page, districtId);
}

test.describe('KE-LIFE1 Stage 4 — integrated living Harare', () => {
  test('wires deterministic activity, patrols, rank NPCs, infrastructure and quality-gated decor', async ({
    page,
  }, testInfo: TestInfo) => {
    test.setTimeout(300_000);
    const { shotDir, summaryPath } = evidencePaths(testInfo);
    await fs.mkdir(shotDir, { recursive: true });
    await fs.mkdir(EVIDENCE_DIR, { recursive: true });

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.setViewportSize({ width: 1366, height: 820 });
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      localStorage.clear();
      sessionStorage.clear();
      await new Promise<void>((resolve) => {
        const request = indexedDB.deleteDatabase('kombi-empire-db');
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
        request.onblocked = () => resolve();
      });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => {
        const api = (window as unknown as { __KOMBI_APP__?: KombiAppHook }).__KOMBI_APP__;
        return Boolean(api?.isReady() && api.isCampaignLaunchOpen());
      },
      { timeout: 45_000 }
    );
    await page.getByTestId('input-company-name').fill('Living Harare QA');
    await page.getByTestId('origin-mechanic_protege').click();
    await page.getByTestId('cl-slot-slot-1').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.waitForFunction(
      () => !(window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.isCampaignLaunchOpen(),
      { timeout: 15_000 }
    );

    const entered = await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.enterDrivingMode()
    );
    expect(entered).toBe(true);
    const osm = await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.ensureDrivingOsmReady()
    );
    expect(osm.osmHydrated).toBe(true);

    // Morning peak gives deterministic enforcement presence and rank activity.
    await page.evaluate(() => {
      const api = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      api.setTimeMinutes(480);
    });
    await page.waitForFunction(
      () => {
        const diag = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.getKeLife1Diagnostics();
        return (
          diag.active &&
          diag.activity !== null &&
          diag.trafficProfile !== null &&
          diag.infrastructureSummary.crossings > 0 &&
          diag.patrolCount > 0 &&
          (diag.drivingDiagnostics?.keLife1Decor?.visiblePlacements ?? 0) > 0
        );
      },
      { timeout: 30_000 }
    );

    const initial = await diagnostics(page);
    expect(initial.activity?.hourBucket).toBe('morning_peak');
    expect(initial.trafficProfile?.hourBucket).toBe('morning_peak');
    expect(initial.trafficProfile!.maxAgents).toBeGreaterThanOrEqual(8);
    expect(initial.trafficProfile!.targetAgents).toBeLessThanOrEqual(
      initial.trafficProfile!.maxAgents
    );
    expect(initial.patrolSources.every((source) => source.kind === 'mobile_patrol')).toBe(true);
    expect(initial.infrastructureSummary.crossings).toBeGreaterThan(0);
    expect(initial.infrastructureSummary.trafficSignals).toBeGreaterThan(0);
    expect(initial.drivingDiagnostics!.keLife1StaticCommutersGated).toBe(true);
    // Lane D honestly reports osmHydrated=false because footprints/landUse need a full PBF pass;
    // derived crossings/signals/restrictions are still hydrated and must drive decor placement.
    expect(initial.drivingDiagnostics!.keLife1Decor!.placementCount).toBeGreaterThan(0);
    expect(initial.drivingDiagnostics!.keLife1Decor!.drawnPoolLayers).toBeLessThanOrEqual(32);

    // Move directly onto the real CBD rank anchor to prove deterministic rank NPCs activate.
    await page.evaluate(() => {
      const api = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const rank = api.getDrivingPoi('poi_cbd_rank');
      if (!rank) throw new Error('Missing poi_cbd_rank');
      const session = api.getDrivingSession()!;
      session.physics.x = rank.x;
      session.physics.z = rank.z;
      session.physics.speedKmh = 0;
      api.setDrivingTestInput(null);
    });
    await page.waitForFunction(
      () =>
        (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.getKeLife1Diagnostics()
          .rankNpcCount > 0,
      { timeout: 20_000 }
    );
    const rankDiag = await diagnostics(page);
    expect(
      Object.values(rankDiag.rankNpcRoleCounts).reduce((sum, count) => sum + count, 0)
    ).toBe(rankDiag.rankNpcCount);
    expect(rankDiag.drivingDiagnostics!.keLife1NpcVisible).toBeGreaterThan(0);
    expect(rankDiag.drivingDiagnostics!.keLife1NpcDrawCalls).toBeLessThanOrEqual(2);
    const summary: Record<string, unknown> = {
      initial: {
        activity: initial.activity,
        trafficProfile: initial.trafficProfile,
        patrolCount: initial.patrolCount,
        infrastructureSummary: initial.infrastructureSummary,
        decor: initial.drivingDiagnostics?.keLife1Decor,
      },
      rank: {
        npcCount: rankDiag.rankNpcCount,
        roles: rankDiag.rankNpcRoleCounts,
        npcVisible: rankDiag.drivingDiagnostics?.keLife1NpcVisible,
      },
    };

    await captureDistrict(page, 'cbd', '01_cbd_rank.png', summary, shotDir);
    await page.screenshot({ path: path.join(shotDir, '02_cbd_rank_wide.png') });

    for (const district of [
      { id: 'mbare', file: '03_mbare.png' },
      { id: 'southerton', file: '04_southerton.png' },
      { id: 'highfield', file: '05_highfield.png' },
      { id: 'glen_view', file: '06_glen_view_residential.png' },
      { id: 'borrowdale', file: '07_borrowdale_high_speed_road.png' },
    ]) {
      await captureDistrict(page, district.id, district.file, summary, shotDir);
    }

    await fs.writeFile(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
