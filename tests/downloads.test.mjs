import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import vm from 'node:vm';

const origin = 'https://transactions.sendowl.com';
const account = `${origin}/customer_accounts/library`;
const order = (id) => `${origin}/orders/${id}`;
const file = (name) => `${origin}/books/${name}.pdf`;
const link = (href, textContent) => ({ getAttribute: () => href, textContent });
const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

async function openPopup(url) {
  const status = {};
  const opened = [];
  let click;
  const button = { addEventListener: (_, listener) => { click = listener; } };
  vm.runInNewContext(await read('popup.js'), {
    URL,
    document: { getElementById: (id) => id === 'startBtn' ? button : status },
    chrome: {
      tabs: {
        query: async () => url ? [{ id: 17, url }] : [],
        create: async (options) => opened.push(options.url),
      },
      runtime: { getURL: (path) => `chrome-extension://fixture/${path}` },
    },
  });
  await click();
  return { opened, status, button };
}

async function openBatch({ orders, pages = new Map(), rejected, lostAfter, sourceUrl = account }) {
  const fetched = [];
  const downloads = [];
  const messages = [];
  const popupConfig = JSON.parse(await read('manifest.json'));
  const batchPage = await read('downloads.html');
  assert.equal(popupConfig.manifest_version, 3);
  assert.ok(popupConfig.permissions.includes('downloads'));
  assert.match(batchPage, /<script src="downloads.js"><\/script>/);
  const status = { set textContent(message) { messages.push(message); } };
  let injections = 0;
  const browser = {
    scripting: {
      async executeScript({ target, func, args }) {
        assert.equal(target.tabId, 17);
        if (injections > 0) assert.equal(target.documentIds[0], 'original-document');
        if (injections++ === lostAfter) throw new Error('Document no longer exists');
        // Chrome serializes the injected function. Recreate that boundary in tests.
        const result = await vm.runInNewContext(`(${func.toString()})(...args)`, {
          args,
          URL,
          AbortSignal,
          location: new URL(sourceUrl),
          document: {
            baseURI: sourceUrl,
            querySelector: () => null,
            querySelectorAll(selector) {
              assert.equal(selector, 'table a');
              return orders;
            },
          },
          async fetch(url, options) {
            assert.equal(options.credentials, 'same-origin');
            assert.equal(options.mode, 'same-origin');
            fetched.push(url);
            const page = pages.get(url);
            return {
              ok: Boolean(page),
              url: page?.url ?? url,
              text: async () => '',
            };
          },
          // Supply the anchors a browser DOMParser would produce for each response.
          DOMParser: class {
            parseFromString() {
              const page = pages.get(fetched.at(-1));
              return {
                querySelector: () => page.login ? {} : null,
                querySelectorAll: () => page.links,
              };
            }
          },
        });
        return [{ documentId: 'original-document', result }];
      },
    },
    downloads: {
      async download({ url }) {
        downloads.push(url);
        if (url === rejected) throw new Error('Chrome rejected the download');
        return downloads.length;
      },
    },
  };
  await vm.runInNewContext(await read('downloads.js'), {
    URL, URLSearchParams,
    location: { search: '?tab=17' },
    document: { getElementById: () => status },
    chrome: browser,
    setTimeout: (callback) => queueMicrotask(callback),
  });
  return { fetched, downloads, messages, status: messages.at(-1) };
}

describe('Download purchased PDFs from SendOwl', () => {
  it('explains session use and exposes the bundled privacy policy before downloading', async () => {
    const popup = await read('popup.html');
    assert.match(popup, /uses your current SendOwl session/i);
    assert.match(popup, /href="privacy\.html"[^>]*>Privacy policy<\/a>/);
    assert.match(await read('privacy.html'), /<h1>Privacy policy<\/h1>/);
  });

  it('opens a progress tab for the active SendOwl account', async () => {
    const result = await openPopup(account);
    assert.deepEqual(result.opened, ['chrome-extension://fixture/downloads.html?tab=17']);
  });

  for (const url of [undefined, 'https://example.com/?q=transactions.sendowl.com/customer_accounts',
    `${origin}/customer_accounts_fake`, account.replace('https:', 'http:')]) {
    it(`asks for a SendOwl account page when the active URL is ${url}`, async () => {
      const result = await openPopup(url);
      assert.deepEqual(result.opened, []);
      assert.match(result.status.textContent, /Open your SendOwl customer account/);
    });
  }

  it('fetches distinct first-party orders and starts distinct HTTPS PDFs', async () => {
    const result = await openBatch({
      orders: [
        link('/orders/1', ' Download '), link('/orders/1#duplicate', 'DOWNLOAD'),
        link(order(2), 'Download'), link('https://example.com/order', 'Download'),
        link(order(3), 'Details'),
      ],
      pages: new Map([
        [order(1), { url: `${origin}/delivery/1/`, links: [
          link('book.PDF?token=one', 'Get eBook'), link('https://cdn.example.com/item', 'Download PDF'),
          link('/book.epub', 'EPUB'), link('/download?next=book.pdf', 'Other'),
          link('javascript:void(0)', 'PDF'), link(null, 'PDF'),
        ] }],
        [order(2), { links: [
          link('https://cdn.example.com/item#duplicate', 'PDF'), link(file('other'), 'Download'),
        ] }],
      ]),
    });
    assert.deepEqual(result.fetched, [order(1), order(2)]);
    assert.deepEqual(result.downloads, [
      `${origin}/delivery/1/book.PDF?token=one`, 'https://cdn.example.com/item', file('other'),
    ]);
    assert.ok(result.messages.some((message) => message.includes('Scanning order 1 of 2')));
    assert.match(result.status, /Started 3 PDF downloads/);
  });

  it('reports an account with no order links', async () => {
    const result = await openBatch({ orders: [] });
    assert.deepEqual(result.fetched, []);
    assert.match(result.status, /No downloadable orders found/);
  });

  it('reports order pages with no PDFs', async () => {
    const result = await openBatch({
      orders: [link(order(1), 'Download')],
      pages: new Map([[order(1), { links: [link('/book.mobi', 'MOBI')] }]]),
    });
    assert.deepEqual(result.downloads, []);
    assert.match(result.status, /No PDF links found/);
  });

  it('continues after an HTTP error, a sign-in page, and a Chrome download rejection', async () => {
    const result = await openBatch({
      orders: [1, 2, 3].map((id) => link(order(id), 'Download')),
      rejected: file('rejected'),
      pages: new Map([
        [order(2), { login: true, links: [link(file('unexpected'), 'PDF')] }],
        [order(3), { links: [link(file('rejected'), 'PDF'), link(file('saved'), 'PDF')] }],
      ]),
    });
    assert.deepEqual(result.downloads, [file('rejected'), file('saved')]);
    assert.match(result.status, /Started 1 PDF download\b/);
    assert.match(result.status, /2 order failures/);
    assert.match(result.status, /1 download failure\b/);
  });

  it('stops with the number already started when the source document disappears', async () => {
    const result = await openBatch({
      orders: [1, 2, 3].map((id) => link(order(id), 'Download')),
      pages: new Map([[order(1), { links: [link(file('saved'), 'PDF')] }]]),
      lostAfter: 2,
    });
    assert.deepEqual(result.fetched, [order(1)]);
    assert.match(result.status, /account page is no longer available/);
    assert.match(result.status, /Started 1 PDF download\b/);
  });

  it('stops without scanning if the tab navigated before the first injection', async () => {
    const result = await openBatch({ sourceUrl: `${origin}/other` });
    assert.deepEqual(result.fetched, []);
    assert.match(result.status, /account page is no longer available/);
  });
});
