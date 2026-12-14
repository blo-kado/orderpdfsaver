# Order PDF Saver

A Chrome extension that starts PDF downloads from the orders listed on your signed-in SendOwl customer account page. It uses your existing browser session and processes only the account page you open.

Order PDF Saver is independent of SendOwl and The Pragmatic Bookshelf. See the [privacy policy](privacy.html) for details about how the extension uses your session and order links.

[Product website](https://orderpdfsaver.mnyon.com/) · [Public privacy policy](https://orderpdfsaver.mnyon.com/privacy)

## Install and use

1. Open `chrome://extensions` in Chrome 106 or later.
2. Enable **Developer mode**, select **Load unpacked**, and choose this folder (the one with `manifest.json`).
3. Sign in to your SendOwl customer account and open the page listing your orders.
4. Open the extension from the toolbar and select **Download all PDFs**.
5. Keep the account and progress tabs open during the scan. Use **Chrome Downloads** (`chrome://downloads`) to check which transfers completed.

Run the extension on each account page if your orders span multiple pages. Each run deduplicates identical order and PDF URLs, preserving signed query parameters. A new run scans the page again.

## Specs and tests

The [Given/When/Then specifications](specs/download-pdfs.feature) describe the workflow. The [automated behavior tests](tests/downloads.test.mjs) exercise the popup and batch scripts with controlled Chrome, DOM, and SendOwl responses. Run the suite with Node.js 22 or later. No dependencies or build step are required.

```shell
node --test
```

To smoke-test with a real account, use an account page containing a known PDF order. Verify the progress tab reports the started download, then open the saved PDF through **Chrome Downloads**.

### Public website smoke test

The [Playwright smoke test](site/browser.e2e.mjs) checks the deployed homepage on desktop and mobile, including image loading, the GitHub link, and the hosted privacy policy. It needs no SendOwl account. Set `ORDER_PDF_SITE_URL` to target a different deployment.

GitHub Actions runs the behavior suite and this smoke test on pull requests and pushes to `main`.

```shell
npm ci
npx playwright install chromium
npm run test:site
```

## Permissions

`activeTab` and `scripting` let the extension read the SendOwl account page after you invoke it and retrieve the order pages in that tab. `downloads` lets it hand the discovered URLs to Chrome. The extension stores no account data and includes no analytics.
