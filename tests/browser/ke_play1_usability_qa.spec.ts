import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * KE-PLAY1 — first-shift usability, navigation & world-consistency QA.
 *
 * This suite drives the genuine fresh-device path: new campaign -> objective ->
 * driving -> controls -> passenger pickup -> destination guidance -> wrong-stop
 * refusal -> correct drop-off -> earned fares -> next objective, then checks
 * desktop/mobile copy, minimap compactness and horizontal overflow.
 */

const SHOT_DIR = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-play1');

interface HararePoiHook {
  id: string;
  name: string;
  x: number;
  z: number;
  kind: string;
}

interface SnapshotHook {
  clock: { day: number };
  company: {
    name: string;
    campaignMode: string;
    finances: { cash: number };
  };
  fleet: Array<{ id: string; name: string; passengersOnBoard: number }>;
  onboardingGuide: {
    completedSteps: string[];
    skipped: boolean;
    minimized: boolean;
  };
}

interface DrivingPromptHook {
  kind: string;
  canExecute: boolean;
  label: string;
  poi: { id: string };
}

interface DrivingSummaryHook {
  nearbyPrompt: DrivingPromptHook | null;
  activePassengerTrip: { destinationName: string; passengerCount: number } | null;
  guidance: { headline: string; subline: string; offRoute: boolean };
}

interface DrivingSessionHook {
  physics: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    speedKmh: number;
    forwardSpeedMs: number;
  };
  activePassengerTrip: { destinationName: string; passengerCount: number } | null;
  getSummary: () => DrivingSummaryHook;
  getDrivingAssist: () => { assistMode: string; steeringSensitivity: number };
}

interface KombiAppHook {
  isReady: () => boolean;
  isCampaignLaunchOpen: () => boolean;
  engine: { getSnapshot: () => SnapshotHook };
  enterDrivingMode: (vehicleId?: string) => boolean;
  exitDrivingMode: () => void;
  isDrivingMode: () => boolean;
  getDrivingSession: () => DrivingSessionHook | null;
  getDrivingPoi: (id: string) => HararePoiHook | null;
  ensureDrivingOsmReady: () => Promise<{
    osmHydrated: boolean;
    loadedSegments: number;
    loadedSectors: number;
  }>;
  triggerDrivingInteract: () => { ok: boolean; message: string };
  setDrivingTestInput: (input: null | Record<string, number | boolean>) => void;
}

const FORBIDDEN_PLAYER_COPY = [
  'real harare osm',
  'tertiary',
  'local 3d',
  'off-screen',
  'sim tier',
  'schema v12',
  'zero pii',
  'closed beta',
  'no handouts',
  'classic sandbox',
  'route recon',
  'emergency honest work',
  'devresettoken',
  'devverificationtoken',
];

async function assertNoDeveloperCopy(page: Page, stage: string): Promise<void> {
  const text = ((await page.locator('body').textContent()) ?? '').toLowerCase();
  for (const term of FORBIDDEN_PLAYER_COPY) {
    expect(text, `${stage}: leaked player-facing copy "${term}"`).not.toContain(term);
  }
}

async function readSnapshot(page: Page): Promise<SnapshotHook> {
  return page.evaluate(() => {
    const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
    return app.engine.getSnapshot();
  });
}

async function getPoi(page: Page, id: string): Promise<HararePoiHook> {
  const poi = await page.evaluate(
    (poiId) => (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.getDrivingPoi(poiId),
    id
  );
  expect(poi, `Missing driving POI ${id}`).not.toBeNull();
  return poi as HararePoiHook;
}

async function placeKombiAt(page: Page, poi: HararePoiHook): Promise<void> {
  await page.evaluate(({ x, z }) => {
    const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
    const session = app.getDrivingSession();
    if (!session) throw new Error('No active driving session');
    session.physics.x = x;
    session.physics.z = z;
    session.physics.vx = 0;
    session.physics.vz = 0;
    session.physics.speedKmh = 0;
    session.physics.forwardSpeedMs = 0;
    app.setDrivingTestInput(null);
  }, { x: poi.x, z: poi.z });
}

async function waitForPromptKind(page: Page, kind: string, canExecute: boolean): Promise<void> {
  await page.waitForFunction(
    ([expectedKind, expectedCanExecute]) => {
      const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
      const prompt = app.getDrivingSession()?.getSummary().nearbyPrompt;
      return prompt?.kind === expectedKind && prompt.canExecute === expectedCanExecute;
    },
    [kind, canExecute] as [string, boolean],
    { timeout: 10_000 }
  );
}

test.describe('KE-PLAY1 Genuine First-Shift Passenger Journey & World-Consistency QA', () => {
  test('fresh campaign -> guided pickup -> GPS guidance -> wrong-stop refusal -> paid delivery -> mobile cues', async ({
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

    const isMobileProject = testInfo.project.name === 'mobile-viewport-chrome';
    const desktopViewport = { width: 1366, height: 820 };
    const mobileViewport = { width: 390, height: 844 };
    await page.setViewportSize(isMobileProject ? mobileViewport : desktopViewport);
    await page.goto('/play/', { waitUntil: 'domcontentloaded' });

    // 1. Genuine fresh device: no local save, no IndexedDB autosave, no inherited fleet.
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
        const app = (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__;
        return Boolean(app?.isReady() && app.isCampaignLaunchOpen());
      },
      { timeout: 45_000 }
    );

    await page.getByTestId('input-company-name').fill('First Shift QA');
    await page.getByTestId('origin-mechanic_protege').click();
    await page.getByTestId('cl-slot-slot-1').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.waitForFunction(
      () => !(window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.isCampaignLaunchOpen(),
      { timeout: 15_000 }
    );

    const day1 = await readSnapshot(page);
    expect(day1.company.name).toBe('First Shift QA');
    expect(day1.company.campaignMode).toBe('fresh_beta');
    expect(day1.clock.day).toBe(1);
    expect(day1.company.finances.cash).toBe(1250);
    expect(day1.fleet).toHaveLength(1);
    expect(day1.fleet[0]?.name).toBe('First Light');

    // 2. Management objective is visible and readable before the first shift.
    await expect(page.getByTestId('hud-onboarding-strip')).toBeVisible();
    await expect(page.getByTestId('onboarding-step-label')).toContainText('Step 1/5');
    await assertNoDeveloperCopy(page, 'fresh management');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_01_management_objective.png') });
    }

    // 3. Enter driving and confirm the real-Harare route is live.
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(
      () => (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.isDrivingMode(),
      { timeout: 20_000 }
    );
    const osm = await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.ensureDrivingOsmReady()
    );
    expect(osm.osmHydrated).toBe(true);
    expect(osm.loadedSegments).toBeGreaterThan(6000);
    await expect(page.getByTestId('drv-turn-guidance')).toBeVisible();
    await assertNoDeveloperCopy(page, 'initial driving');

    // 4. Controls & Driver Assist drawer: both modes and sensitivity are usable.
    await page.getByTestId('btn-drv-assist').click();
    await expect(page.getByTestId('input-drv-sensitivity')).toBeVisible();
    await page.locator('[data-assist-mode="standard"]').click();
    await page.waitForFunction(
      () =>
        (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
          .getDrivingSession()!
          .getDrivingAssist().assistMode === 'standard',
      { timeout: 5_000 }
    );
    await page.locator('[data-assist-mode="assisted"]').click();
    await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('[data-testid="input-drv-sensitivity"]');
      if (!input) throw new Error('Missing steering sensitivity control');
      input.value = '1.1';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForFunction(
      () =>
        (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
          .getDrivingSession()!
          .getDrivingAssist().steeringSensitivity === 1.1,
      { timeout: 5_000 }
    );
    await page.locator('[data-action="close-drawer"]').click();

    // 5. Minimap orientation is an explicit, persisted player choice.
    // KE-UI1: coarse viewports keep this control in the drawer, not the top strip.
    if (isMobileProject) await page.getByTestId('btn-drv-assist').click();
    const mapModeControl = isMobileProject
      ? page.locator('.drv-drawer [data-action="map-mode"]')
      : page.getByTestId('btn-drv-map-mode');
    await mapModeControl.click();
    await expect(page.getByTestId('btn-drv-map-mode')).toHaveText('NORTH UP');
    const minimapPreference = await page.evaluate(
      () => localStorage.getItem('kombi-empire:driving-preferences:v1') ?? ''
    );
    expect(minimapPreference).toContain('north_up');
    await mapModeControl.click();
    await expect(page.getByTestId('btn-drv-map-mode')).toHaveText('HDG UP');
    if (isMobileProject) await page.locator('[data-action="close-drawer"]').click();

    // 6. Board commuters at Harare Central Rank using the real HUD interaction.
    const pickup = await getPoi(page, 'poi_cbd_rank');
    await placeKombiAt(page, pickup);
    await waitForPromptKind(page, 'board_passengers', true);
    await expect(page.getByTestId('btn-drv-interact')).toBeEnabled();
    await expect(page.getByTestId('btn-drv-interact')).toHaveText(/board/i);
    await page.getByTestId('btn-drv-interact').click();

    await expect(page.getByTestId('drv-passenger-trip')).toBeVisible();
    await expect(page.getByTestId('drv-passenger-trip')).toContainText('Mbare Musika Terminus');
    await expect(page.getByTestId('drv-passenger-trip')).toContainText('on board');
    await expect(page.getByTestId('drv-stop-status')).not.toContainText('Wrong stop');
    await expect(page.getByTestId('drv-stop-status')).toContainText('Boarded at');
    await expect(page.getByTestId('drv-turn-guidance')).toBeVisible();
    await expect(page.getByTestId('drv-turn-guidance')).toContainText(/turn|continue|arriving|follow/i);
    await expect(page.getByTestId('drv-turn-guidance')).toContainText(/\d+(\.\d+)?\s*(m|km)/);
    await expect(page.getByTestId('drv-stop-status')).toContainText('headed to Mbare Musika Terminus');
    await page.waitForFunction(
      () =>
        (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__
          .engine.getSnapshot()
          .onboardingGuide.completedSteps.includes('board_passengers'),
      { timeout: 5_000 }
    );
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_02_driving_journey.png') });
    }

    // 7. Wrong stop is visibly refused: the button is disabled and no passengers leave.
    const wrongStop = await getPoi(page, 'poi_southerton_stop');
    await placeKombiAt(page, wrongStop);
    await waitForPromptKind(page, 'wrong_stop', false);
    await expect(page.getByTestId('drv-stop-status')).toContainText('Wrong stop');
    await expect(page.getByTestId('btn-drv-interact')).toBeDisabled();
    const beforeWrongStop = await readSnapshot(page);
    const refusal = await page.evaluate(() =>
      (window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.triggerDrivingInteract()
    );
    expect(refusal.ok).toBe(false);
    const afterWrongStop = await readSnapshot(page);
    expect(afterWrongStop.fleet[0]?.passengersOnBoard).toBe(
      beforeWrongStop.fleet[0]?.passengersOnBoard
    );
    expect(afterWrongStop.company.finances.cash).toBe(beforeWrongStop.company.finances.cash);

    // 8. Mobile: destination and next-turn cues stay visible with the compact minimap.
    await page.setViewportSize(mobileViewport);
    await page.waitForTimeout(400);
    await expect(page.getByTestId('drv-passenger-trip')).toBeVisible();
    await expect(page.getByTestId('drv-passenger-trip')).toContainText('Mbare Musika Terminus');
    await expect(page.getByTestId('drv-turn-guidance')).toBeVisible();
    await expect(page.getByTestId('drv-turn-guidance')).toContainText(/turn|continue|arriving|follow/i);
    const mobileLayout = await page.evaluate(() => {
      const trip = document
        .querySelector('[data-testid="drv-passenger-trip"]')!
        .getBoundingClientRect();
      const turn = document.querySelector('[data-testid="drv-turn-guidance"]')!.getBoundingClientRect();
      const map = document.querySelector('[data-drv="minimap"]')!.getBoundingClientRect();
      const interact = document
        .querySelector<HTMLElement>('[data-testid="btn-drv-interact"]')!
        .getBoundingClientRect();
      const alert = document.querySelector<HTMLElement>('[data-drv="alert"]')!;
      const alertRect = alert.getBoundingClientRect();
      return {
        overflowPx: document.documentElement.scrollWidth - window.innerWidth,
        tripVisible: trip.width > 0 && trip.height > 0,
        turnVisible: turn.width > 0 && turn.height > 0,
        minimapWidth: Math.round(map.width),
        interactHeight: Math.round(interact.height),
        interactVisible: interact.width > 0 && interact.height > 0,
        alertVisible:
          alertRect.width > 0 && alertRect.height > 0 && getComputedStyle(alert).display !== 'none',
        alertText: alert.textContent ?? '',
      };
    });
    expect(mobileLayout.overflowPx).toBeLessThanOrEqual(2);
    expect(mobileLayout.tripVisible).toBe(true);
    expect(mobileLayout.turnVisible).toBe(true);
    expect(mobileLayout.minimapWidth).toBeLessThanOrEqual(140);
    // KE-UI1: a wrong stop produces one edge warning, not an actionable prompt.
    expect(mobileLayout.interactVisible).toBe(false);
    expect(mobileLayout.alertVisible).toBe(true);
    expect(mobileLayout.alertText).toContain('Wrong stop');
    await assertNoDeveloperCopy(page, 'mobile driving');
    await page.screenshot({ path: path.join(SHOT_DIR, 'after_03_mobile_driving.png') });
    await page.setViewportSize(isMobileProject ? mobileViewport : desktopViewport);

    // 9. Correct drop-off collects fares and advances the first-shift objective.
    const destination = await getPoi(page, 'poi_mbare_stop');
    await placeKombiAt(page, destination);
    await waitForPromptKind(page, 'alight_passengers', true);
    await page.setViewportSize(mobileViewport);
    await page.waitForTimeout(180);
    await expect(page.getByTestId('btn-drv-interact')).toBeVisible();
    const interactBox = await page.getByTestId('btn-drv-interact').boundingBox();
    expect(interactBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    await expect(page.getByTestId('btn-drv-interact')).toBeEnabled();
    await expect(page.getByTestId('btn-drv-interact')).toHaveText(/drop off/i);
    await expect(page.getByTestId('drv-stop-status')).toHaveClass(/correct-stop/);
    const cashBeforeDelivery = (await readSnapshot(page)).company.finances.cash;
    await page.getByTestId('btn-drv-interact').click();

    await expect(page.getByTestId('drv-passenger-trip')).toBeHidden();
    const delivered = await readSnapshot(page);
    expect(delivered.company.finances.cash).toBeGreaterThan(cashBeforeDelivery);
    expect(delivered.onboardingGuide.completedSteps).toContain('deliver_passengers');
    expect(delivered.fleet[0]?.passengersOnBoard).toBe(0);
    await expect(page.getByTestId('drv-driving-onboarding')).toContainText('Return to Management');

    // 10. Leaving driving closes the guide and leaves clean management copy.
    await page.getByTestId('btn-exit-driving').click();
    await page.waitForFunction(
      () => !(window as unknown as { __KOMBI_APP__: KombiAppHook }).__KOMBI_APP__.isDrivingMode(),
      { timeout: 15_000 }
    );
    const completed = await readSnapshot(page);
    expect(completed.onboardingGuide.completedSteps).toContain('return_manage');
    await expect(page.getByTestId('hud-onboarding-strip')).toBeHidden();
    await assertNoDeveloperCopy(page, 'post-delivery management');
    if (testInfo.project.name === 'chromium') {
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_04_delivery_complete.png') });
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
