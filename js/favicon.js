const SOURCES = {
  google: (host) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
  yandex: (host) => `https://favicon.yandex.net/favicon/${encodeURIComponent(host)}`,
  duckduckgo: (host) => `https://icons.duckduckgo.com/ip3/${host}.ico`,
  direct: (_host, url) => {
    try {
      return `${new URL(url).origin}/favicon.ico`;
    } catch {
      return null;
    }
  },
  chrome: (_host, url) =>
    globalThis.chrome?.runtime?.id
      ? chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=64`)
      : null,
};

const FALLBACK_ORDER = ['chrome', 'google', 'duckduckgo', 'direct', 'yandex'];
const HUES = [215, 245, 275, 305, 340, 15, 40, 150, 175, 195];

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function faviconUrl(url, source) {
  const host = hostOf(url);
  return host && SOURCES[source] ? SOURCES[source](host, url) : null;
}

export async function inlineIcon(src) {
  if (!src || src.startsWith('data:')) return src;
  try {
    const response = await fetch(src, { cache: 'force-cache', credentials: 'omit' });
    if (!response.ok) return src;
    const blob = await response.blob();
    if (!blob.type.startsWith('image/') || blob.size > 64 * 1024) return src;
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(src);
      reader.readAsDataURL(blob);
    });
  } catch {
    return src;
  }
}

let globes = null;

const BOGUS_HOSTS = ['aaaaaaaa', 'bbbbbbbb', 'jjjjjjjj', 'mmmmmmmm', 'qqqqqqqq', 'rrrrrrrr', 'xxxxxxxx', 'zzzzzzzz'].map(
  (host) => `${host}.invalid`,
);
const PLACEHOLDER_SOURCES = ['google', 'duckduckgo', 'yandex', 'chrome'];

/* Reference set of "no icon" images each source returns (default globes, letter tiles) */
export async function globeIcons() {
  if (globes) return globes;
  const found = new Set();
  await Promise.all(
    BOGUS_HOSTS.flatMap((host) =>
      PLACEHOLDER_SOURCES.map(async (name) => {
        const src = faviconUrl(`https://${host}/`, name);
        if (!src) return;
        const data = await inlineIcon(src);
        if (data?.startsWith('data:')) found.add(data);
      }),
    ),
  );
  if (found.size) globes = found;
  return globes;
}

function dataUrlBytes(url) {
  const match = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(url);
  if (!match) return null;
  try {
    const binary = match[2] ? atob(match[3]) : decodeURIComponent(match[3]);
    const data = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) data[i] = binary.charCodeAt(i);
    return { mime: match[1] || 'application/octet-stream', data };
  } catch {
    return null;
  }
}

/* A stored icon counts as usable only if it is a decodable non-tiny image
   and not one of the services' placeholder tiles */
export async function isUsableIcon(value) {
  if (typeof value !== 'string' || !value.startsWith('data:')) return false;
  const parsed = dataUrlBytes(value);
  if (!parsed || parsed.data.length < 100) return false;
  try {
    const bitmap = await createImageBitmap(new Blob([parsed.data], { type: parsed.mime }));
    const ok = bitmap.width >= 2 && bitmap.height >= 2;
    bitmap.close();
    if (!ok) return false;
  } catch {
    return false;
  }
  const refs = await globeIcons();
  return !refs || !refs.has(value);
}

export function resolveFavicon(url, preferred, timeout = 4000) {
  const candidates = [preferred, ...FALLBACK_ORDER.filter((name) => name !== preferred)]
    .map((source) => faviconUrl(url, source))
    .filter(Boolean);

  return new Promise((resolve) => {
    const tryNext = (index) => {
      if (index >= candidates.length) {
        resolve(null);
        return;
      }
      const src = candidates[index];
      const img = new Image();
      const timer = setTimeout(() => {
        img.onload = img.onerror = null;
        tryNext(index + 1);
      }, timeout);
      img.onload = () => {
        clearTimeout(timer);
        inlineIcon(src).then(async (data) => {
          if (data?.startsWith('data:') && (await isUsableIcon(data))) resolve(data);
          else tryNext(index + 1);
        });
      };
      img.onerror = () => {
        clearTimeout(timer);
        tryNext(index + 1);
      };
      img.src = src;
    };
    tryNext(0);
  });
}

export function hueOf(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return HUES[hash % HUES.length];
}
