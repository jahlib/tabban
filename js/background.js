function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

async function toDataUrl(url) {
  if (url.startsWith('data:')) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return url;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/') || blob.size > 64 * 1024) return url;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return `data:${blob.type};base64,${btoa(binary)}`;
  } catch {
    return url;
  }
}

let hostIndex = null;

async function loadHostIndex() {
  const { groups } = await chrome.storage.local.get('groups');
  hostIndex = new Set();
  for (const group of Array.isArray(groups) ? groups : []) {
    for (const item of group.items || []) {
      const host = hostOf(item.url);
      if (host) hostIndex.add(host);
    }
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.groups) hostIndex = null;
});

const handled = new Map();

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (!tab?.url || !tab?.favIconUrl) return;
  if (!changeInfo.favIconUrl && changeInfo.status !== 'complete') return;
  if (!/^https?:/i.test(tab.url)) return;

  const tabHost = hostOf(tab.url);
  if (!tabHost) return;

  const key = `${tabHost}|${tab.favIconUrl}`;
  if (handled.get(tabId) === key) return;
  handled.set(tabId, key);

  if (!hostIndex) await loadHostIndex();
  if (!hostIndex.has(tabHost)) return;

  const { groups } = await chrome.storage.local.get('groups');
  if (!Array.isArray(groups)) return;

  const targets = [];
  for (const group of groups) {
    for (const item of group.items || []) {
      if (hostOf(item.url) !== tabHost) continue;
      if (!item.favicon || item.weak) targets.push(item);
    }
  }
  if (!targets.length) return;

  const dataUrl = await toDataUrl(tab.favIconUrl);
  for (const item of targets) {
    item.favicon = dataUrl;
    item.weak = false;
  }
  await chrome.storage.local.set({ groups });
});

chrome.tabs.onRemoved.addListener((tabId) => handled.delete(tabId));
