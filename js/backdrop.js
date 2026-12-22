export const FALLBACK_BACKDROP = 'images/fallback.jpg';

export function backdropRequestUrl() {
  return `https://picsum.photos/${Math.max(screen.width, 1)}/${Math.max(screen.height, 1)}?random=${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function fetchPicsumBackdrop(attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await fetch(backdropRequestUrl(), {
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw new Error('Not an image');
      return await blobToDataUrl(blob);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const UNSPLASH_IDS = [
  '1441974231531-c6227db76b6e', '1447752875215-b2761acb3c5d', '1464822759023-fed622ff2c3b',
  '1469474968028-56623f02e42e', '1470071459604-3b5ec3a7fe05', '1472214103451-9374bd1c798e',
  '1500530855697-b586d89ba3ee', '1501785888041-af3ef285b470', '1506905925346-21bda4d32df4',
  '1519681393784-d120267933ba',
];

const LOCAL_BACKDROPS = [
  ...[10, 15, 28, 29, 37, 43, 49, 57, 65, 76].map((id) => `picsum-${id}`),
  ...UNSPLASH_IDS.map((id) => `unsplash-${id.slice(0, 13)}`),
];

async function fetchImageDataUrl(url) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const blob = await response.blob();
  if (!blob.type.startsWith('image/')) throw new Error('Not an image');
  return blobToDataUrl(blob);
}

function fetchUnsplashBackdrop() {
  const id = UNSPLASH_IDS[Math.floor(Math.random() * UNSPLASH_IDS.length)];
  const width = Math.min(2560, Math.max(screen.width * (devicePixelRatio || 1), 1280) | 0);
  return fetchImageDataUrl(`https://images.unsplash.com/photo-${id}?w=${width}&q=75&fm=webp&fit=max`);
}

export function localBackdropPath() {
  return `backgrounds/${LOCAL_BACKDROPS[Math.floor(Math.random() * LOCAL_BACKDROPS.length)]}.webp`;
}

function fetchLocalBackdrop() {
  return fetchImageDataUrl(new URL(`../${localBackdropPath()}`, import.meta.url).href);
}

export async function fetchBackdrop() {
  let lastError;
  for (const source of [fetchPicsumBackdrop, fetchUnsplashBackdrop, fetchLocalBackdrop]) {
    try {
      return await source();
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}
