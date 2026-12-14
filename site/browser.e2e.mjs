import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';

const site = new URL(process.env.ORDER_PDF_SITE_URL || 'https://orderpdfsaver.mnyon.com/');

test('the public site loads and opens its privacy policy', async (t) => {
  const browser = await chromium.launch({ channel: 'chromium' });
  t.after(() => browser.close());

  for (const [name, width, height] of [['desktop', 1280, 800], ['mobile', 390, 844]]) {
    await t.test(name, async () => {
      const page = await browser.newPage({ viewport: { width, height } });
      try {
        const home = await page.goto(site.href, { timeout: 15000 });
        assert.equal(home.status(), 200);
        assert.doesNotMatch(await home.text(), /cloudflareinsights|data-cf-beacon/i);
        await page.getByRole('heading', { name: 'Save your purchased PDFs in one batch.' }).waitFor();

        const preview = page.getByRole('img', { name: /progress tab/i });
        assert.ok(await preview.evaluate((image) => image.complete && image.naturalWidth > 0));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const install = page.getByRole('link', { name: 'Install from GitHub' });
        assert.equal(await install.getAttribute('href'), 'https://github.com/blo-kado/orderpdfsaver#install-and-use');

        const policyResponse = page.waitForResponse((response) => (
          response.url() === new URL('/privacy', site).href && response.request().isNavigationRequest()
        ), { timeout: 15000 });
        await page.getByRole('link', { name: 'Read the privacy policy' }).click();
        const policy = await policyResponse;
        assert.equal(policy.status(), 200);
        await page.getByRole('heading', { name: 'Privacy policy' }).waitFor();
        assert.doesNotMatch(await policy.text(), /cloudflareinsights|data-cf-beacon/i);
        await page.getByText(/Chrome Web Store User Data Policy/, { exact: false }).waitFor();
      } finally {
        await page.close();
      }
    });
  }
});
