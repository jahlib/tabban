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

function fetchGetwallBackdrop() {
  return fetchImageDataUrl(`https://wall.zaz.lol/get/${Math.max(screen.width, 1)}/${Math.max(screen.height, 1)}`);
}

const UNSPLASH_IDS = [
  '1441974231531-c6227db76b6e', '1447752875215-b2761acb3c5d', '1464822759023-fed622ff2c3b',
  '1469474968028-56623f02e42e', '1470071459604-3b5ec3a7fe05', '1472214103451-9374bd1c798e',
  '1500530855697-b586d89ba3ee', '1501785888041-af3ef285b470', '1506905925346-21bda4d32df4',
  '1519681393784-d120267933ba', '1506744038136-46273834b3fb', '1469854523086-cc02fe5d8800',
  '1472396961693-142e6e269027', '1426604966848-d7adac402bff', '1518837695005-2083093ee35b',
  '1433086966358-54859d0ed716', '1470770841072-f978cf4d019e', '1501854140801-50d01698950b',
  '1505765050516-f72dcac9c60e', '1446776811953-b23d57bd21aa', '1475924156734-496f6cac6ec1',
  '1532274402911-5a369e4c4bb5', '1507525428034-b723cf961d3e', '1490730141103-6cac27aaab94',
  '1465146344425-f00d5f5c8f07', '1502082553048-f009c37129b9', '1431794062232-2a99a5431c6c',
  '1418065460487-3e41a6c84dc5', '1454496522488-7a8e488e8606', '1494500764479-0c8f2919a3d8',
  '1511593358241-7eea1f3c84e5', '1476820865390-c52aeebb9891', '1500382017468-9049fed747ef',
  '1477346611705-65d1883cee1e', '1519608487953-e999c86e7455', '1510784722466-f2aa9c52fff6',
  '1448375240586-882707db888b', '1472491235688-bdc81a63246e', '1528722828814-77b9b83aafb2',
  '1414609245224-afa02bfb3fda', '1483728642387-6c3bdd6c93e5', '1444703686981-a3abbc4d4fe3',
  '1470252649378-9c29740c9fa8', '1493246507139-91e8fad9978e', '1500375592092-40eb2168fd21',
  '1508739773434-c26b3d09e071', '1517483000871-1dbf64a6e1c6', '1503614472-8c93d56e92ce',
  '1484402628941-0bb40fc029e7', '1495344517868-8ebaf0a2044a', '1500622944204-b135684e99fd',
  '1464278533981-50106e6176b1', '1458668383970-8ddd3927deed', '1439853949127-fa647821eba0',
  '1522163182402-834f871fd851', '1470813740244-df37b8c1edcb', '1473773508845-188df298d2d1',
  '1509316975850-ff9c5deb0cd9', '1506260408121-e353d10b87c7', '1491466424936-e304919aada7',
  '1516214104703-d870798883c5',
];

const LOCAL_BACKDROPS = [
  ...[10, 15, 28, 29, 37, 43, 49, 57, 65, 76].map((id) => `picsum-${id}`),
  ...UNSPLASH_IDS.slice(0, 10).map((id) => `unsplash-${id.slice(0, 13)}`),
];

async function fetchImageDataUrl(url) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const blob = await response.blob();
  if (!blob.type.startsWith('image/')) throw new Error('Not an image');
  return blobToDataUrl(blob);
}

export const UNSPLASH_KEY_STORAGE = 'newstart:unsplashKey';

function unsplashKey() {
  try {
    return (localStorage.getItem(UNSPLASH_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

async function fetchUnsplashApiBackdrop(key) {
  const headers = { Authorization: `Client-ID ${key}` };
  const response = await fetch('https://api.unsplash.com/photos/random?orientation=landscape', {
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const photo = await response.json();
  const width = Math.min(2560, Math.max(screen.width * (devicePixelRatio || 1), 1280) | 0);
  const dataUrl = await fetchImageDataUrl(`${photo.urls.raw}&w=${width}&q=75&fm=webp&fit=max`);
  if (photo.links?.download_location) fetch(photo.links.download_location, { headers }).catch(() => {});
  return dataUrl;
}

async function fetchUnsplashBackdrop() {
  const key = unsplashKey();
  if (key) {
    try {
      return await fetchUnsplashApiBackdrop(key);
    } catch {}
  }
  return fetchUnsplashListBackdrop();
}

function fetchUnsplashListBackdrop() {
  let last = null;
  try {
    last = localStorage.getItem('newstart:lastUnsplash');
  } catch {}
  const pool = UNSPLASH_IDS.filter((entry) => entry !== last);
  const id = pool[Math.floor(Math.random() * pool.length)];
  try {
    localStorage.setItem('newstart:lastUnsplash', id);
  } catch {}
  const width = Math.min(2560, Math.max(screen.width * (devicePixelRatio || 1), 1280) | 0);
  return fetchImageDataUrl(`https://images.unsplash.com/photo-${id}?w=${width}&q=75&fm=webp&fit=max`);
}

export function localBackdropPath() {
  return `backgrounds/${LOCAL_BACKDROPS[Math.floor(Math.random() * LOCAL_BACKDROPS.length)]}.webp`;
}

function fetchLocalBackdrop() {
  return fetchImageDataUrl(new URL(`../${localBackdropPath()}`, import.meta.url).href);
}

export async function fetchBackdrop(source = 'picsum') {
  const chains = {
    picsum: [fetchPicsumBackdrop, fetchGetwallBackdrop, fetchUnsplashBackdrop, fetchLocalBackdrop],
    getwall: [fetchGetwallBackdrop, fetchPicsumBackdrop, fetchUnsplashBackdrop, fetchLocalBackdrop],
    unsplash: [fetchUnsplashBackdrop, fetchPicsumBackdrop, fetchGetwallBackdrop, fetchLocalBackdrop],
    default: [fetchLocalBackdrop],
  };
  let lastError;
  for (const fetcher of chains[source] ?? chains.picsum) {
    try {
      return await fetcher();
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}
