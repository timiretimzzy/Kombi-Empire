import { expect, test } from '@playwright/test';

test.describe('Public Welcome Page & Game Launch Flow', () => {
  test('renders welcome page cleanly across desktop/tablet/mobile, launches /play/, and safely returns home', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Visual capture runs once on Chromium across 3 viewports.');
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    // 1. Desktop 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText("RUN HARARE'S");
    await expect(page.getByTestId('hero-play-beta')).toBeVisible();
    // Scroll through lazy images so every showcase image triggers & finishes loading cleanly
    await page.evaluate(async () => {
      for (const img of Array.from(document.images)) {
        img.scrollIntoView({ behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 80));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForFunction(
      () => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0),
      { timeout: 10_000 }
    );
    const brokenImages = await page.evaluate(() =>
      Array.from(document.images)
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.src)
    );
    expect(brokenImages).toEqual([]);
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(desktopOverflow).toBeLessThanOrEqual(2);
    await page.screenshot({
      path: 'docs/reports/screenshots/launch/01_welcome_desktop_hero.png',
    });
    await page.screenshot({
      path: 'docs/reports/screenshots/launch/02_welcome_desktop_full.png',
      fullPage: true,
    });

    // 2. Tablet 820x1180
    await page.setViewportSize({ width: 820, height: 1180 });
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(tabletOverflow).toBeLessThanOrEqual(2);
    await page.screenshot({
      path: 'docs/reports/screenshots/launch/03_welcome_tablet.png',
    });

    // 3. Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(2);
    await page.screenshot({
      path: 'docs/reports/screenshots/launch/04_welcome_mobile.png',
    });

    // 4. Launch into /play/ via Play the Beta button
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.getByTestId('hero-play-beta').click();
    await expect(page).toHaveURL(/\/play\/?$/);
    await page.waitForFunction(
      () =>
        Boolean(window.__KOMBI_APP__?.isReady()) &&
        (window.__KOMBI_PERF__?.frameCount ?? 0) >= 6,
      { timeout: 30_000 }
    );
    // Complete genuine fresh-device first launch so player enters Day 1 cleanly
    const startFreshBtn = page.getByTestId('btn-start-fresh-campaign');
    if (await startFreshBtn.isVisible()) {
      await startFreshBtn.click();
      await page.waitForFunction(
        () => !(window as unknown as { __KOMBI_APP__?: { isCampaignLaunchOpen?: () => boolean } }).__KOMBI_APP__?.isCampaignLaunchOpen?.(),
        { timeout: 20_000 }
      );
    }

    // Return to welcome page via header brand button (autosaves first!)
    await page.getByTestId('btn-return-welcome').click();
    await expect(page).not.toHaveURL(/\/play/, { timeout: 20_000 });
    await expect(page.getByTestId('hero-play-beta')).toContainText('CONTINUE YOUR EMPIRE', {
      timeout: 8_000,
    });
    expect(consoleErrors).toEqual([]);
  });
});
