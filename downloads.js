const status = document.getElementById('status');
const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

// Chrome serializes injected functions, so they must be self-contained.
function collectOrders() {
  if (location.origin !== 'https://transactions.sendowl.com'
      || !/^\/customer_accounts(?:\/|$)/.test(location.pathname)) {
    return null;
  }
  if (document.querySelector('input[type="password"]')) {
    return null;
  }

  const urls = new Set();
  for (const anchor of document.querySelectorAll('table a')) {
    const href = anchor.getAttribute('href')?.trim();
    if (!href || href.startsWith('#') || anchor.textContent.trim().toLowerCase() !== 'download') {
      continue;
    }
    let url;
    try {
      url = new URL(href, document.baseURI);
    } catch {
      continue;
    }
    if (url.origin === location.origin && !url.username && !url.password) {
      url.hash = '';
      urls.add(url.href);
    }
  }
  return [...urls];
}

async function collectPDFs(orderUrl) {
  try {
    const response = await fetch(orderUrl, {
      credentials: 'same-origin',
      mode: 'same-origin',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return null;

    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (page.querySelector('input[type="password"]')) return null;

    const urls = [];
    for (const anchor of page.querySelectorAll('a[href]')) {
      const href = anchor.getAttribute('href')?.trim();
      if (!href || href.startsWith('#')) continue;
      let url;
      try {
        url = new URL(href, response.url);
      } catch {
        continue;
      }
      if (url.protocol === 'https:' && !url.username && !url.password
          && (/\bPDF\b/i.test(anchor.textContent) || /\.pdf$/i.test(url.pathname))) {
        url.hash = '';
        urls.push(url.href);
      }
    }
    return urls;
  } catch {
    return null;
  }
}

async function startBatch() {
  const tab = new URLSearchParams(location.search).get('tab');
  const unavailable = 'The SendOwl account page is no longer available. Reopen the extension from your signed-in account page.';
  let started = 0;
  let orderFailures = 0;
  let downloadFailures = 0;
  const seen = new Set();
  const summary = () => {
    const orders = `${orderFailures} order failure${orderFailures === 1 ? '' : 's'}`;
    const downloads = `${downloadFailures} download failure${downloadFailures === 1 ? '' : 's'}`;
    return `Started ${started} PDF download${started === 1 ? '' : 's'}. ${orders}, ${downloads}.`;
  };

  if (!tab || !/^\d+$/.test(tab) || !Number.isSafeInteger(Number(tab))) {
    status.textContent = unavailable;
    return;
  }
  const tabId = Number(tab);

  try {
    const [account] = await chrome.scripting.executeScript({
      target: { tabId }, func: collectOrders, args: [],
    });
    if (!account?.result || !account.documentId) {
      status.textContent = unavailable;
      return;
    }
    const orders = account.result;
    if (orders.length === 0) {
      status.textContent = 'No downloadable orders found on this account page.';
      return;
    }

    for (const [index, orderUrl] of orders.entries()) {
      if (index > 0) await pause(1000);
      status.textContent = `Scanning order ${index + 1} of ${orders.length}. ${summary()}`;
      const [order] = await chrome.scripting.executeScript({
        target: { tabId, documentIds: [account.documentId] }, func: collectPDFs, args: [orderUrl],
      });
      if (order?.result === undefined) {
        status.textContent = `${unavailable} ${summary()}`;
        return;
      }
      if (order.result === null) {
        orderFailures++;
        continue;
      }

      for (const url of order.result) {
        if (seen.has(url)) continue;
        if (seen.size > 0) await pause(2500);
        seen.add(url);
        try {
          await chrome.downloads.download({ url, conflictAction: 'uniquify' });
          started++;
        } catch {
          downloadFailures++;
        }
        status.textContent = `Order ${index + 1} of ${orders.length}. ${summary()}`;
      }
    }
    status.textContent = seen.size === 0 && orderFailures === 0
      ? 'No PDF links found in the orders on this account page.'
      : summary();
  } catch {
    status.textContent = `${unavailable} ${summary()}`;
  }
}

startBatch();
