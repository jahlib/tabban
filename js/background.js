function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

/* Exact match or one host being a proper sub/domain of the other (reg.ru ~ a.b.reg.ru) */
function hostsMatch(a, b) {
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);
}

const SKIP_SCHEMES = /^(chrome|chrome-extension|about|edge|brave|opera|file|view-source)/i;

/* Fetch + validate + inline a tab favicon; returns null when unusable */
async function toDataUrl(url) {
  if (!url || SKIP_SCHEMES.test(url)) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/') || blob.size < 100 || blob.size > 64 * 1024) return null;
    try {
      const bitmap = await createImageBitmap(blob);
      const ok = bitmap.width >= 2 && bitmap.height >= 2;
      bitmap.close();
      if (!ok) return null;
    } catch {
      return null;
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return `data:${blob.type};base64,${btoa(binary)}`;
  } catch {
    return null;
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

  if (!hostIndex) await loadHostIndex();
  if (![...hostIndex].some((host) => hostsMatch(host, tabHost))) {
    handled.set(tabId, key);
    return;
  }

  const { groups } = await chrome.storage.local.get('groups');
  if (!Array.isArray(groups)) return;

  const targetIds = new Set();
  for (const group of groups) {
    for (const item of group.items || []) {
      if (hostsMatch(hostOf(item.url), tabHost) && (!item.favicon || item.weak)) targetIds.add(item.id);
    }
  }
  if (!targetIds.size) {
    handled.set(tabId, key);
    return;
  }

  const dataUrl = await toDataUrl(tab.favIconUrl);
  if (!dataUrl) return; // not recorded — the next onUpdated event retries

  /* Re-read right before writing so edits made during the fetch are not overwritten */
  const fresh = await chrome.storage.local.get('groups');
  if (!Array.isArray(fresh.groups)) return;

  let wrote = false;
  for (const group of fresh.groups) {
    for (const item of group.items || []) {
      if (targetIds.has(item.id) && (!item.favicon || item.weak)) {
        item.favicon = dataUrl;
        item.weak = false;
        item.inl = true;
        wrote = true;
      }
    }
  }
  if (wrote) await chrome.storage.local.set({ groups: fresh.groups });
  handled.set(tabId, key);
});

chrome.tabs.onRemoved.addListener((tabId) => handled.delete(tabId));
