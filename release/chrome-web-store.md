# Chrome Web Store submission

## Listing

**Name** — Order PDF Saver

**Category** — Productivity

**Short description** — Save purchased PDFs in batches from your signed-in SendOwl customer account.

**Description**

Open your signed-in SendOwl customer account, then select **Download all PDFs** from Order PDF Saver. The extension scans the orders listed on that page for PDF links and hands each distinct link to Chrome. The progress tab shows how many downloads Chrome started and reports any order or download failures.

Keep the SendOwl account tab and the progress tab open until scanning finishes. Check Chrome Downloads for completed transfers. If your account lists orders on multiple pages, run it on each page you want to scan.

Order PDF Saver is an independent tool. It is not affiliated with or endorsed by SendOwl or The Pragmatic Bookshelf. Use it for digital files you are authorized to download.

**Store icon** — [128 × 128 PNG](../icons/icon128.png)

**Screenshot** — [Progress tab with synthetic orders](progress.png)

## Privacy practices

**Single purpose** — Start Chrome downloads for PDFs found on the SendOwl customer account page the user selects.

| Permission | Justification |
| --- | --- |
| `activeTab` | Temporarily access the active tab after the user invokes the extension. The popup checks that it is a SendOwl customer account page. |
| `scripting` | Read the selected account page and fetch its order pages in the same SendOwl tab using the existing browser session. |
| `downloads` | Start the requested downloads in Chrome and receive confirmation that Chrome accepted a download. |

The extension processes the selected SendOwl tab URL, the order-page content, and the associated download links as part of the requested batch. Chrome requests each file from its delivery host and maintains its own downloads history. Match the dashboard declarations to the [privacy policy](../privacy.html). The extension executes packaged scripts only.

**Privacy policy URL** — https://orderpdfsaver.mnyon.com/privacy

## Reviewer test instructions

Use a dedicated SendOwl buyer account with at least one authorized sample PDF order. Provide that account's sign-in details through the private **Test instructions** field if needed. Use a reviewer fixture account with no personal purchase history.

1. Sign in to the sample SendOwl account and open its customer account page listing orders.
2. Open the extension and select **Download all PDFs**.
3. Confirm the progress tab opens and reports a started download. Open Chrome Downloads and confirm the sample PDF completed and is readable.
4. Open the extension on a different website and select **Download all PDFs**. Confirm it asks for a SendOwl account page.

## Verification and submission

- The project owner reported downloading 45 PDFs from a live account before this release candidate.
- Run `node --test` to exercise the behavior specs. An isolated Chromium session verified the popup and bundled privacy link. A separate test copy with SendOwl fixture access completed three synthetic PDF transfers and produced the listing screenshot.
- Verify the public privacy URL before submitting. Provide a reviewer fixture account if needed for testing. Confirm the public listing, distribution settings, and any vendor approval separately.
