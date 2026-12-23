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

export async function globeIcons() {
  if (globes) return globes;
  const bogus = `https://no-such-site-${Math.random().toString(36).slice(2)}.example.com/`;
  const found = new Set();
  await Promise.all(
    FALLBACK_ORDER.map(async (name) => {
      const src = faviconUrl(bogus, name);
      if (!src || name === 'direct' || name === 'chrome') return;
      const data = await inlineIcon(src);
      if (data?.startsWith('data:')) found.add(data);
    }),
  );
  if (found.size) globes = found;
  return globes;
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
        inlineIcon(src).then(resolve);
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
