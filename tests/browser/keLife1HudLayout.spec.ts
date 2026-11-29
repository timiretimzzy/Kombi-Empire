import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * KE-LIFE1 Lane E — road-first driving HUD layout and contextual-control QA.
 *
 * The suite starts a genuine fresh campaign, enters Driving Mode and checks that
 * the 10 Playwright-referenced testids survive the declutter, the key-hint wall
 * is gone, speed/nav/passenger/enforcement information stays visible, and the
 * HUD fits both desktop resolutions and the 390 x 844 mobile viewport without
 * horizontal overflow.
 */

const SHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-life1/hud');

const PRESERVED_HUD_TESTIDS = [
  'drv-passenger-trip',
  'btn-drv-missions',
  'btn-drv-map-mode',
  'btn-drv-assist',
  'btn-exit-driving',
  'drv-turn-guidance',
  'drv-driving-onboarding',
  'btn-drv-interact',
  'driving-touch-controls',
  'input-drv-sensitivity',
];

interface HararePoiHook {
  id: string;
  name: string;
  x: number;
  z: number;
}

interface SummaryHook {
  speedingCautionsThisSession: number;
  speedingCitationsThisSession: number;
  nearbyPrompt: { kind: string; canExecute: boolean; label: string } | null;
  guidance: { offRoute: boolean };
}

interface DrivingSessionHook {
  physics: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    speedKmh: number;
    forwardSpeedMs: number;
    speedLimitKmh: number;
  };
  getSummary: () => SummaryHook;
  observeMobilePatrolSpeeding: (params: {
    sourceId: string;
    activity: { enforcementPresence: number };
  }) => { kind: string } | null;
}

interface KombiAppHook {
  isReady: () => boolean;
  isCampaignLaunchOpen: () => boolean;
  enterDrivingMode: (vehicleId?: string) => boolean;
  isDrivingMode: () => boolean;
  getDrivingSession: () => DrivingSessionHook | null;
  getDrivingPoi: (id: string) => HararePoiHook | null;
  ensureDrivingOsmReady: () => Promise<{ osmHydrated: boolean }>;
  setDrivingTestInput: (input: null) => void;
}

const FORBIDDEN_PLAYER_COPY = [
  'real harare osm',
  'tertiary',
  'off-screen',
  'sim tier',
  'schema v12',
  'devresettoken',
  'devverificationtoken',
];

async function assertNoDeveloperCopy(page: Page, stage: string): Promise<void> {
  const text = ((await page.locator('body').textContent()) ?? '').toLowerCase();
  for (const term of FORBIDDEN_PLAYER_COPY) {
    expect(text, `${stage}: leaked player-facing copy "${term}"`).not.toContain(term);
  }
}

async function readLayout(page: Page) {
  return page.evaluate(() => {
    const rect = (selector: string) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) throw new Error(`Missing layout element: ${selector}`);
      return element.getBoundingClientRect();
    };
    const nav = rect('.drv-nav-card');
    const actions = rect('.drv-top-actions');
    const turn = rect('[data-testid="drv-turn-guidance"]');
    const cluster = rect('.drv-cluster');
    const enforcement = document.querySelector<HTMLElement>('[data-testid="drv-enforcement-status"]')!;
    return {
      overflowPx: document.documentElement.scrollWidth - window.innerWidth,
      navRight: Math.round(nav.right),
      actionsRight: Math.round(actions.right),
      turnBottom: Math.round(turn.bottom),
      clusterBottom: Math.round(cluster.bottom),
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      enforcementFontPx: parseFloat(getComputedStyle(enforcement).fontSize),
    };
  });
}

function expectDesktopLayout(layout: Awaited<ReturnType<typeof readLayout>>): void {
  expect(layout.overflowPx).toBeLessThanOrEqual(2);
  expect(layout.navRight).toBeLessThanOrEqual(layout.innerWidth + 1);
  expect(layout.actionsRight).toBeLessThanOrEqual(layout.innerWidth + 1);
  expect(layout.turnBottom).toBeLessThanOrEqual(layout.innerHeight + 1);
  expect(layout.clusterBottom).toBeLessThanOrEqual(layout.innerHeight + 1);
  expect(layout.enforcementFontPx).toBeGreaterThanOrEqual(12);
}

test.describe('KE-LIFE1 Lane E — road-first driving HUD', () => {
  test('preserves essential cues, removes the key-hint wall, and fits desktop + mobile', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    await fs.mkdir(SHOT_DIR, { recursive: true });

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
        const app = (window as unknown as { __KOMBI_APP__?: KombiAppHook }).__KOMBI_APP__;
        return Boolean(app?.isReady() && app.isCampaignLaunchOpen());
      },
      { timeout: 45_000 }
    );
    await page.getByTestId('input-company-name').fill('Road First QA');
    await page.getByTestId('origin-mechanic_protege').click();
    await page.getByTestId('cl-slot-slot-1').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.waitForFunction(
      () => !(window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.isCampaignLaunchOpen(),
      { timeout: 15_000 }
    );

    const enteredDriving = await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      return app.enterDrivingMode();
    });
    expect(enteredDriving).toBe(true);
    await page.waitForFunction(
      () => (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.isDrivingMode(),
      { timeout: 20_000 }
    );
    const osm = await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.ensureDrivingOsmReady()
    );
    expect(osm.osmHydrated).toBe(true);

    // All 10 testids referenced by existing browser specs remain in the HUD DOM.
    for (const testid of PRESERVED_HUD_TESTIDS) {
      await expect(page.locator(`[data-testid="${testid}"]`), `missing HUD testid ${testid}`).toHaveCount(1);
    }
    await expect(page.locator('.drv-keyhints')).toHaveCount(0);
    await expect(page.locator('.drv-top-actions > .drv-btn')).toHaveCount(4);
    await expect(page.getByTestId('drv-turn-guidance')).toBeVisible();
    await expect(page.getByTestId('drv-enforcement-status')).toBeVisible();
    await expect(page.locator('[data-drv="minimap"]')).toBeVisible();
    await expect(page.locator('[data-drv="speed-val"]')).toBeVisible();
    await assertNoDeveloperCopy(page, 'road-first driving HUD');

    // A real rank prompt proves the contextual control replaces the old wall.
    const rank = await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.getDrivingPoi('poi_cbd_rank')
    );
    expect(rank).not.toBeNull();
    await page.evaluate(({ x, z }) => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const session = app.getDrivingSession()!;
      session.physics.x = x;
      session.physics.z = z;
      session.physics.vx = 0;
      session.physics.vz = 0;
      session.physics.speedKmh = 0;
      session.physics.forwardSpeedMs = 0;
      app.setDrivingTestInput(null);
    }, { x: rank!.x, z: rank!.z });
    await page.waitForFunction(
      () => {
        const prompt = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
          .getDrivingSession()!
          .getSummary().nearbyPrompt;
        return prompt?.kind === 'board_passengers' && prompt.canExecute;
      },
      { timeout: 10_000 }
    );
    await expect(page.getByTestId('drv-context-hint')).toBeVisible();
    await expect(page.getByTestId('drv-context-hint')).toContainText('E —');

    for (const viewport of [
      { width: 1366, height: 820, file: '01_desktop_1366x820.png' },
      { width: 1440, height: 900, file: '02_desktop_1440x900.png' },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.waitForTimeout(260);
      expectDesktopLayout(await readLayout(page));
      await page.screenshot({ path: path.join(SHOT_DIR, viewport.file) });
    }

    // Lane A's session-only caution is surfaced without inventing a fine.
    await page.evaluate(() => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const session = app.getDrivingSession()!;
      session.physics.speedKmh = 95;
      session.physics.forwardSpeedMs = 95 / 3.6;
      session.physics.speedLimitKmh = 60;
      session.observeMobilePatrolSpeeding({
        sourceId: 'lane_e_hud_qa',
        activity: { enforcementPresence: 0.9 },
      });
    });
    await expect(page.getByTestId('drv-enforcement-status')).toContainText('ZRP CAUTION');
    await expect(page.getByTestId('drv-enforcement-status')).toHaveClass(/caution/);
    const cautionCount = await page.evaluate(
      () =>
        (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
          .getDrivingSession()!
          .getSummary().speedingCautionsThisSession
    );
    expect(cautionCount).toBe(1);
    await page.screenshot({ path: path.join(SHOT_DIR, '03_enforcement_caution.png') });

    // Mobile: touch controls stay reachable and the HUD has no horizontal overflow.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(320);
    await expect(page.getByTestId('driving-touch-controls')).toBeVisible();
    await expect(page.getByTestId('btn-drv-interact')).toBeVisible();
    const mobileLayout = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector<HTMLElement>(selector)!.getBoundingClientRect();
      const minimap = rect('[data-drv="minimap"]');
      const interact = rect('[data-testid="btn-drv-interact"]');
      const actions = rect('.drv-top-actions');
      return {
        overflowPx: document.documentElement.scrollWidth - window.innerWidth,
        minimapWidth: Math.round(minimap.width),
        interactHeight: Math.round(interact.height),
        actionsRight: Math.round(actions.right),
        innerWidth: window.innerWidth,
      };
    });
    expect(mobileLayout.overflowPx).toBeLessThanOrEqual(2);
    expect(mobileLayout.minimapWidth).toBeLessThanOrEqual(140);
    expect(mobileLayout.interactHeight).toBeGreaterThanOrEqual(44);
    expect(mobileLayout.actionsRight).toBeLessThanOrEqual(mobileLayout.innerWidth + 1);
    await expect(page.getByTestId('drv-enforcement-status')).toContainText('ZRP CAUTION');
    await expect(page.getByTestId('drv-turn-guidance')).toBeVisible();
    await assertNoDeveloperCopy(page, 'mobile road-first HUD');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, '04_mobile_390x844.png') });
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
