const KEY = 'newstart:v1';

export const CORE_KEYS = ['groups', 'tiles', 'settings', 'backdrop', 'backdropUpdatedAt', 'columns'];
export const LIST_KEYS = ['backdropHistory', 'backdropFavorites'];

const hasChromeStorage = () => typeof chrome !== 'undefined' && !!chrome.storage?.local;

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export async function read(keys = CORE_KEYS) {
  if (hasChromeStorage()) return chrome.storage.local.get(keys);
  const data = readLocal();
  return Object.fromEntries(keys.map((key) => [key, data[key]]));
}

export function write(patch) {
  if (hasChromeStorage()) return chrome.storage.local.set(patch);
  const next = { ...readLocal(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    while (Array.isArray(next.backdropHistory) && next.backdropHistory.length > 1) {
      next.backdropHistory.pop();
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
        return;
      } catch {
        // keep trimming oldest
      }
    }
  }
}

export function onStorageChange(callback) {
  if (!hasChromeStorage() || !chrome.storage.onChanged) return;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') callback(changes);
  });
}
