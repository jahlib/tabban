import { CORE_KEYS, LIST_KEYS } from './storage.js';
import { inlineIcon } from './favicon.js';

const FORMAT = 1;
const IMAGE_KEYS = ['backdrop', 'backdropHistory', 'backdropFavorites'];
const LOCAL_KEYS = ['newstart:unsplashKey'];
const BOOT_CACHE_KEYS = ['newstart:backdrop', 'newstart:next', 'newstart:theme', 'newstart:auto', 'newstart:lastUnsplash'];
const FILE_PREFIX = 'file:';
const enc = new TextEncoder();
const dec = new TextDecoder();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

function dosDateTime(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return [time, day];
}

async function zip(files) {
  const parts = [];
  const central = [];
  const [time, day] = dosDateTime(new Date());
  let offset = 0;
  for (const { name, data, store } of files) {
    const nameBytes = enc.encode(name);
    const packed = store ? data : await pipe(data, new CompressionStream('deflate-raw'));
    const method = store ? 0 : 8;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, method, true);
    local.setUint16(10, time, true);
    local.setUint16(12, day, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, packed.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    parts.push(local.buffer, nameBytes, packed);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, method, true);
    entry.setUint16(12, time, true);
    entry.setUint16(14, day, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, packed.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, nameBytes.length, true);
    entry.setUint32(42, offset, true);
    central.push(entry.buffer, nameBytes);
    offset += 30 + nameBytes.length + packed.length;
  }
  const centralSize = central.reduce((sum, part) => sum + (part.byteLength ?? part.length), 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

async function unzip(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('not a zip');
  const count = view.getUint16(end + 10, true);
  let pos = view.getUint32(end + 16, true);
  const files = new Map();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(pos, true) !== 0x02014b50) throw new Error('bad zip');
    const method = view.getUint16(pos + 10, true);
    const size = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localPos = view.getUint32(pos + 42, true);
    const name = dec.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    const dataStart = localPos + 30 + view.getUint16(localPos + 26, true) + view.getUint16(localPos + 28, true);
    const raw = bytes.subarray(dataStart, dataStart + size);
    files.set(name, method === 0 ? raw : await pipe(raw, new DecompressionStream('deflate-raw')));
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function dataUrlToBytes(url) {
  const match = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(url);
  if (!match) return null;
  const [, mime, b64, body] = match;
  const binary = b64 ? atob(body) : decodeURIComponent(body);
  const data = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) data[i] = binary.charCodeAt(i);
  return { mime: mime || 'application/octet-stream', data };
}

function bytesToDataUrl(mime, bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return `data:${mime};base64,${btoa(binary)}`;
}

const EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif' };
const MIME = Object.fromEntries(Object.entries(EXT).map(([mime, ext]) => [ext, mime]));

async function readAll() {
  if (globalThis.chrome?.storage?.local) return chrome.storage.local.get(null);
  const { read } = await import('./storage.js');
  return read([...CORE_KEYS, ...LIST_KEYS]);
}

export async function exportBackup() {
  const data = await readAll();
  const images = new Map();
  const files = [];
  const detach = (value) => {
    if (typeof value !== 'string' || !value.startsWith('data:')) return value;
    if (images.has(value)) return images.get(value);
    const parsed = dataUrlToBytes(value);
    if (!parsed) return value;
    const name = `backgrounds/${images.size + 1}.${EXT[parsed.mime] ?? 'bin'}`;
    files.push({ name, data: parsed.data, store: true });
    images.set(value, FILE_PREFIX + name);
    return FILE_PREFIX + name;
  };
  for (const key of IMAGE_KEYS) {
    if (Array.isArray(data[key])) data[key] = data[key].map(detach);
    else if (key in data) data[key] = detach(data[key]);
  }
  /* Best effort: inline remote favicon URLs so the backup is self-contained offline */
  const remoteIcons = [];
  for (const group of data.groups || []) {
    for (const item of group.items || []) {
      if (
        typeof item.favicon === 'string' &&
        item.favicon &&
        !item.favicon.startsWith('data:') &&
        !item.favicon.startsWith(FILE_PREFIX)
      ) {
        remoteIcons.push(item);
      }
    }
  }
  for (let i = 0; i < remoteIcons.length; i += 6) {
    await Promise.all(
      remoteIcons.slice(i, i + 6).map(async (item) => {
        try {
          const inlined = await inlineIcon(item.favicon);
          if (inlined?.startsWith('data:')) item.favicon = inlined;
        } catch {}
      }),
    );
  }
  const local = {};
  for (const key of LOCAL_KEYS) {
    const value = localStorage.getItem(key);
    if (value != null) local[key] = value;
  }
  const meta = {
    app: 'tabban',
    format: FORMAT,
    extensionVersion: globalThis.chrome?.runtime?.getManifest?.().version ?? null,
    createdAt: new Date().toISOString(),
  };
  const json = (value) => enc.encode(JSON.stringify(value));
  const blob = await zip([
    { name: 'tabban.json', data: json(meta) },
    { name: 'data.json', data: json(data) },
    { name: 'local.json', data: json(local) },
    ...files,
  ]);
  const stamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `tabban-backup-${stamp}.tabban`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

export async function parseBackup(file) {
  const files = await unzip(await file.arrayBuffer());
  const meta = JSON.parse(dec.decode(files.get('tabban.json') ?? new Uint8Array()) || 'null');
  if (meta?.app !== 'tabban' || !files.has('data.json')) throw new Error('not a tabban backup');
  if (meta.format > FORMAT) throw new Error('newer backup format');
  const data = JSON.parse(dec.decode(files.get('data.json')));
  const local = files.has('local.json') ? JSON.parse(dec.decode(files.get('local.json'))) : {};
  const attach = (value) => {
    if (typeof value !== 'string' || !value.startsWith(FILE_PREFIX)) return value;
    const name = value.slice(FILE_PREFIX.length);
    const bytes = files.get(name);
    if (!bytes) return null;
    return bytesToDataUrl(MIME[name.split('.').pop()] ?? 'application/octet-stream', bytes);
  };
  for (const key of IMAGE_KEYS) {
    if (Array.isArray(data[key])) data[key] = data[key].map(attach).filter(Boolean);
    else if (key in data) data[key] = attach(data[key]);
  }
  return { meta, data, local };
}

export async function applyBackup({ data, local }) {
  if (globalThis.chrome?.storage?.local) {
    await chrome.storage.local.clear();
    await chrome.storage.local.set(data);
  } else {
    const { write } = await import('./storage.js');
    localStorage.removeItem('newstart:v1');
    write(data);
  }
  for (const key of BOOT_CACHE_KEYS) localStorage.removeItem(key);
  for (const key of LOCAL_KEYS) {
    if (typeof local?.[key] === 'string') localStorage.setItem(key, local[key]);
    else localStorage.removeItem(key);
  }
}
