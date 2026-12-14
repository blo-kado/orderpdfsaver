const button = document.getElementById('startBtn');
const status = document.getElementById('status');

button.addEventListener('click', async () => {
  button.disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = tab?.url ? new URL(tab.url) : null;
    if (!Number.isInteger(tab?.id) || url?.origin !== 'https://transactions.sendowl.com'
        || !/^\/customer_accounts(?:\/|$)/.test(url.pathname)) {
      status.textContent = 'Open your SendOwl customer account page first.';
      return;
    }

    await chrome.tabs.create({
      url: chrome.runtime.getURL(`downloads.html?tab=${tab.id}`),
    });
    status.textContent = 'Follow the batch in the new tab.';
  } catch {
    status.textContent = 'Could not open the download tab. Try again.';
  } finally {
    button.disabled = false;
  }
});
