import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR = path.join(process.cwd(), 'docs', 'reports', 'screenshots', 'ke-ux1');

async function openFreshOnboarding(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/play/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('kombi-empire-db');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () =>
      Boolean(window.__KOMBI_APP__?.isReady()) &&
      Boolean(window.__KOMBI_APP__?.isCampaignLaunchOpen()),
    { timeout: 45_000 }
  );
  await page.waitForTimeout(250);
}

test.describe('KE-UX1 Text Hell Elimination & 30-Second Game-First Onboarding QA', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  });

  test('Desktop (1366x820): zero-novel visual onboarding, <30s start, collapsible lore, clean driving HUD', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1366, height: 820 });
    await openFreshOnboarding(page);

    const card = page.getByTestId('campaign-launch-card');
    await expect(card).toBeVisible();

    // Verify visual compact onboarding: zero narrative paragraphs, low word count, no card overflow
    const metrics = await card.evaluate((el) => {
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      const words = text.split(' ').filter(Boolean).length;
      const paragraphs = el.querySelectorAll('p').length;
      const mediaThumbs = el.querySelectorAll('.cl-origin-media').length;
      return {
        words,
        paragraphs,
        mediaThumbs,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      };
    });

    expect(metrics.paragraphs).toBe(0);
    expect(metrics.mediaThumbs).toBe(3);
    expect(metrics.words).toBeLessThanOrEqual(70);
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 2);
    expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.clientHeight + 2);

    await page.screenshot({
      path: path.join(SHOT_DIR, 'desktop_onboarding.png'),
      animations: 'disabled',
    });

    // Measure player onboarding interaction time (pick background -> START SHIFT -> active gameplay)
    const tStart = Date.now();
    await page.getByTestId('origin-mechanic_protege').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.waitForFunction(() => !window.__KOMBI_APP__?.isCampaignLaunchOpen(), {
      timeout: 15_000,
    });
    const interactionMs = Date.now() - tStart;
    expect(interactionMs).toBeLessThan(10_000);

    // Verify Story drawer keeps long chapter brief collapsed in Story Journal by default
    await page.locator('[data-tab="story"]').click();
    const loreToggle = page.getByTestId('story-lore-toggle');
    await expect(loreToggle).toBeVisible();
    const isLoreOpenByDefault = await loreToggle.evaluate((el) => (el as HTMLDetailsElement).open);
    expect(isLoreOpenByDefault).toBe(false);
    await expect(page.getByTestId('story-decision-card')).toBeVisible();
    await expect(page.getByTestId('story-objectives-list')).toBeVisible();

    await page.screenshot({
      path: path.join(SHOT_DIR, 'desktop_story_drawer.png'),
      animations: 'disabled',
    });

    // Enter Driving Mode and confirm clean HUD
    await page.getByTestId('btn-drive-top').click();
    await page.waitForFunction(() => Boolean(window.__KOMBI_APP__?.isDrivingMode()), {
      timeout: 20_000,
    });
    await page.waitForTimeout(800);
    await page.screenshot({
      path: path.join(SHOT_DIR, 'desktop_driving.png'),
      animations: 'disabled',
    });
  });

  test('Mobile (390x844): compact visual onboarding fits cleanly with zero horizontal overflow', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await openFreshOnboarding(page);

    const card = page.getByTestId('campaign-launch-card');
    await expect(card).toBeVisible();

    const mobileMetrics = await page.evaluate(() => {
      const cardEl = document.querySelector<HTMLElement>('[data-testid="campaign-launch-card"]');
      const ctaEl = document.querySelector<HTMLElement>('[data-testid="btn-start-fresh-campaign"]');
      const ctaRect = ctaEl?.getBoundingClientRect();
      return {
        docOverflowX: document.documentElement.scrollWidth - window.innerWidth,
        cardScrollH: cardEl?.scrollHeight ?? 0,
        cardClientH: cardEl?.clientHeight ?? 0,
        ctaBottom: ctaRect?.bottom ?? 9999,
        viewportH: window.innerHeight,
      };
    });

    expect(mobileMetrics.docOverflowX).toBeLessThanOrEqual(2);
    expect(mobileMetrics.ctaBottom).toBeLessThanOrEqual(mobileMetrics.viewportH);

    await page.screenshot({
      path: path.join(SHOT_DIR, 'mobile_onboarding.png'),
      animations: 'disabled',
    });

    await page.getByTestId('origin-savings_hustler').click();
    await page.getByTestId('btn-start-fresh-campaign').click();
    await page.waitForFunction(() => !window.__KOMBI_APP__?.isCampaignLaunchOpen(), {
      timeout: 15_000,
    });
  });
});
