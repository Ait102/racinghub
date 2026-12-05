import { env } from 'node:process';
import { expect, test } from '@playwright/test';

import { mockApi } from './fixtures';

// Opt-in: `npm run test:visual` (see playwright.visual.config.ts).

const ROUTES = [
  './',
  './#/fe/2026-27',
  './#/fe/2025-26',
  './#/fe/2025-26/calendar',
  './#/fe/2025-26/teams',
  './#/fe/2025-26/chart',
  './#/fe/2025-26/race/9',
  './#/fe/2014-15/about',
  './#/fe/2025-26/drivers',
  './#/fe/2025-26/entries',
  './#/imsa/2026',
  './#/imsa/2026/race/1',
  './#/imsa/2026/standings',
  './#/dtm/2026',
  './#/dtm/2026/calendar',
  './#/dtm/2026/standings',
  './#/dtm/2026/driver/Thomas%20Preining',
  './#/imsa/2026/teams',
  './#/fe/2025-26/driver/Pascal%20Wehrlein',
  './#/fe/2025-26/eprix/Monaco%20ePrix',
  './#/fe/2025-26/compare?a=Pascal+Wehrlein&b=Mitch+Evans',
  './#/wec/2026',
  './#/wec/2026/calendar',
  './#/wec/2026/race/3',
  './#/wec/2026/standings',
  './#/2026',
  './#/2026/calendar',
  './#/2026/race/1',
  './#/2026/drivers',
  './#/2026/constructors',
  './#/2026/chart',
  './#/2026/driver/russell',
  './#/2026/constructor/mercedes',
  './#/2026/circuit/c1',
  './#/about',
  './#/2026/compare?a=russell&b=max_verstappen',
  './#/wec/2026/drivers',
  './#/wec/2026/teams',
  './#/wec/2026/driver/S%C3%A9bastien%20Buemi',
  './#/wec/2026/team/Toyota%20Racing%20GmbH',
  './#/wec/2026/circuit/6%20Hours%20of%20Spa-Francorchamps?circuit=Circuit%20de%20Spa-Francorchamps',
  './#/wec/2026/compare?a=S%C3%A9bastien+Buemi&b=Kamui+Kobayashi',
  './#/wec/2026/about',
];

const DOC_SHOTS: Record<string, string> = {
  './': 'choose',
  './#/fe/2025-26': 'fe-home',
  './#/fe/2025-26/calendar': 'fe-calendar',
  './#/fe/2025-26/chart': 'fe-standings',
  './#/fe/2025-26/race/9': 'fe-race',
  './#/2026': 'home',
  './#/2026/calendar': 'calendar',
  './#/2026/chart': 'chart',
  './#/2026/race/1': 'f1-race',
  './#/wec/2026': 'wec-home',
  './#/imsa/2026/standings': 'imsa-standings',
  './#/dtm/2026': 'dtm-home',
  './#/wec/2026/calendar': 'wec-calendar',
  './#/wec/2026/standings': 'wec-chart',
  './#/wec/2026/circuit/6%20Hours%20of%20Spa-Francorchamps?circuit=Circuit%20de%20Spa-Francorchamps':
    'wec-circuit',
};

const onlyRoutes = env.VISUAL_ROUTES?.split(',');
const unknown = onlyRoutes?.filter((route) => !ROUTES.includes(route));
if (unknown?.length) throw new Error(`VISUAL_ROUTES: unknown ${unknown.join(', ')}`);

// One test per page and width, so Playwright shoots them in parallel workers.
for (const width of [1280, 375]) {
  for (const route of ROUTES.filter((route) => !onlyRoutes || onlyRoutes.includes(route))) {
    test(`w${width} ${route}`, async ({ page }) => {
      test.setTimeout(90_000);
      // The site drops its entrance animations for reduced motion: screenshots stay stable.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await mockApi(page, undefined, { localFlags: true });
      await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
      await page.goto(route);
      await page.locator('main h1').waitFor();
      await page.waitForLoadState('networkidle');
      // skeletons are replaced by content; wait for them to go away before shooting
      await page
        .locator('.skeleton')
        .first()
        .waitFor({ state: 'detached' })
        .catch(() => {});
      // Photos arrive after the page itself: wait until each one is shown (or gone).
      await page.waitForFunction(() => !document.querySelector('figure.photo:not(.is-loaded)'));
      // Fonts, flags and team logos must be in place before the shot.
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images].map((img) => {
            img.loading = 'eager'; // lazy images below the fold would never load otherwise
            if (img.complete) return null;
            return new Promise((r) => {
              img.addEventListener('load', r, { once: true });
              img.addEventListener('error', r, { once: true });
            });
          }),
        );
      });
      expect(
        await page
          .locator('img.flag')
          .evaluateAll((flags) =>
            flags.every((flag) => flag instanceof HTMLImageElement && flag.complete && flag.naturalWidth > 0),
          ),
      ).toBe(true);
      // A moment for layout and text after the last image (animations are off for reduced motion).
      await page.waitForTimeout(500);
      if (env.CAPTURE_DOCS === '1') {
        const name = DOC_SHOTS[route];
        if (name && (width === 1280 || name === 'wec-home')) {
          const target =
            name === 'wec-chart' || name === 'imsa-standings' || name === 'fe-standings'
              ? page.locator('.chart-card').filter({ has: page.locator('.points-chart') })
              : name === 'wec-circuit'
                ? page.locator('.wec-circuit-panel')
                : page;
          await target.screenshot({
            path: `docs/screenshots/${name}${width === 375 ? '-mobile' : ''}.png`,
            animations: 'disabled',
          });
          await page.evaluate(() => window.scrollTo(0, 0));
        }
      }
      await expect(page).toHaveScreenshot(`w${width}${route.replace(/[^a-z0-9]+/gi, '-')}.png`, {
        // Long career tables exceed reliable full-page capture on Windows Chromium.
        // Their rows are covered by parser/E2E checks; capture the profile's first screen.
        fullPage:
          !/\/(wec|dtm|imsa)\/[^/]+\/(driver|team|circuit)\//.test(route) &&
          // Long IMSA pages (all crews; race with every session) stall full-page capture: first screen.
          !/\/imsa\/[^/]+\/(teams$|race\/)/.test(route) &&
          !(width === 1280 && route === './#/fe/2025-26/chart'),
        animations: 'disabled',
        // Native <select> text is anti-aliased differently on each run; the chosen values are checked by E2E.
        mask: [page.locator('main select')],
        // Long lists (WEC drivers: ~6500 px) need two stable full-page captures; 20 s was not enough.
        timeout: 60_000,
        // Chromium sometimes lays out the narrow pages 1–2 px apart (sub-pixel rounding), which
        // shifts a few thin lines by ~50 pixels in total; a real layout change differs by far more.
        // The long WEC race table also varies at inline text/badge edges on Windows (measured: 1,755 px).
        maxDiffPixels: /\/wec\/[^/]+\/race\//.test(route) ? 2000 : 100,
      });
      // Full-page FE standings capture stalls in Windows Chromium; cover its chart separately.
      if (width === 1280 && route === './#/fe/2025-26/chart') {
        await expect(
          page.locator('.chart-card').filter({ has: page.locator('.points-chart') }),
        ).toHaveScreenshot('w1280-fe-points-chart.png', {
          animations: 'disabled',
          maxDiffPixels: 100,
        });
      }
    });
  }
}
