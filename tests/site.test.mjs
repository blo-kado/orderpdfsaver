import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createSite } from '../site/worker.mjs';

const privacy = await readFile(new URL('../privacy.html', import.meta.url), 'utf8');
const site = createSite({
  '/': ['text/html; charset=utf-8', '<a href="/privacy">Privacy policy</a>'],
  '/privacy': ['text/html; charset=utf-8', privacy],
  '/icon.png': ['image/png', new Uint8Array([137, 80, 78, 71])],
});
const request = (path, method = 'GET') => new Request(`https://orderpdfsaver.mnyon.com${path}`, { method });

test('the public homepage links to the same privacy policy bundled in the extension', async () => {
  const home = site.fetch(request('/'));
  assert.equal(home.status, 200);
  assert.match(await home.text(), /href="\/privacy"/);
  const policy = site.fetch(request('/privacy'));
  assert.equal(policy.status, 200);
  assert.equal(policy.headers.get('Cache-Control'), 'public, no-transform');
  assert.equal(await policy.text(), privacy);
});

test('the public site serves images with their type and exposes only known paths', async () => {
  const icon = site.fetch(request('/icon.png', 'HEAD'));
  assert.equal(icon.status, 200);
  assert.equal(icon.headers.get('Content-Type'), 'image/png');
  assert.equal(await icon.text(), '');
  assert.equal(site.fetch(request('/.git/config')).status, 404);
  assert.equal(site.fetch(request('/privacy', 'POST')).status, 405);
});
