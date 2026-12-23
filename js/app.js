import { read, write, onStorageChange, LIST_KEYS } from './storage.js';
import { resolveFavicon, inlineIcon, faviconUrl, isUsableIcon, hostOf, hueOf } from './favicon.js';
import { enableDrag } from './dnd.js';
import { fetchBackdrop, FALLBACK_BACKDROP, UNSPLASH_KEY_STORAGE } from './backdrop.js';
import { exportBackup, parseBackup, applyBackup } from './backup.js';
import { lang, t, plural, applyI18n } from './i18n.js';

applyI18n();

const DEFAULT_SETTINGS = {
  theme: 'auto',
  themeColor: 'adaptive',
  faviconSource: 'chrome',
  backdropSource: 'picsum',
  backdropAuto: 'off',
  backdropInterval: '1h',
  backdropTimerSource: 'favorites',
};
const PASTEL_COLORS = [
  { id: 'default', label: 'color.default' },
  { id: 'adaptive', label: 'color.adaptive' },
  { id: 'sky', label: 'color.sky' },
  { id: 'lavender', label: 'color.lavender' },
  { id: 'rose', label: 'color.rose' },
  { id: 'peach', label: 'color.peach' },
  { id: 'amber', label: 'color.amber' },
  { id: 'mint', label: 'color.mint' },
  { id: 'sage', label: 'color.sage' },
];
const SEED_GROUPS = [
  [
    'seed.group.dev',
    'adaptive',
    [
      ['GitHub', 'https://github.com'],
      ['Stack Overflow', 'https://stackoverflow.com'],
      ['seed.item.habr', 'https://habr.com'],
    ],
  ],
  [
    'seed.group.media',
    'adaptive',
    [
      ['YouTube', 'https://www.youtube.com'],
      ['seed.item.wikipedia', `https://${lang === 'ru' ? 'ru' : 'en'}.wikipedia.org`],
      ['Reddit', 'https://www.reddit.com'],
    ],
  ],
  [
    'seed.group.tools',
    'adaptive',
    [
      ['Notion', 'https://www.notion.so'],
      ['Figma', 'https://www.figma.com'],
    ],
  ],
];

const ICONS = {
  more: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>',
  add: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>',
  openAll:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 9h-4v4h-2v-4H9V9h4V5h2v4h4v2z"/></svg>',
  chevron:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z"/></svg>',
  open:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>',
  edit:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>',
  refresh:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>',
  bookmark:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 3H7c-1.1 0-2 .9-2 2v16l7-3 7 3V5c0-1.1-.9-2-2-2z"/></svg>',
  star:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>',
  delete:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>',
};

const MENU_ITEMS = {
  page: [
    { action: 'add-group', label: 'menu.page.addGroup', icon: 'add' },
    { action: 'random-bg', label: 'menu.page.randomBg', icon: 'refresh' },
    { action: 'fav-bg', label: 'menu.page.favBg', icon: 'star' },
  ],
  row: [
    { action: 'open', label: 'menu.row.open', icon: 'open' },
    { action: 'edit', label: 'menu.row.edit', icon: 'edit' },
    { action: 'refresh', label: 'menu.row.refresh', icon: 'refresh' },
    { action: 'delete', label: 'menu.row.delete', icon: 'delete', danger: true },
  ],
  block: [
    { action: 'import', label: 'menu.block.import', icon: 'bookmark' },
    { action: 'rename', label: 'menu.block.rename', icon: 'edit' },
    { action: 'delete', label: 'menu.block.delete', icon: 'delete', danger: true },
  ],
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const state = {
  groups: [],
  columns: null,
  settings: { ...DEFAULT_SETTINGS },
  backdrop: null,
  backdropHistory: [],
  backdropFavorites: [],
  backdropUpdatedAt: 0,
};
const blockEls = new Map();
const rowEls = new Map();
const selectedBookmarks = new Set();
const selectedTabs = new Set();

const els = {
  board: $('#board'),
  inner: $('#board-inner'),
  btnGroup: $('#btn-group'),
  btnSettings: $('#btn-settings'),
  btnOpenBackdrop: $('#btn-open-backdrop'),
  backdropImg: $('#backdrop-img'),
  toast: $('#toast'),
  menu: $('#menu'),
  dialogLink: $('#dialog-link'),
  formLink: $('#form-link'),
  tabs: $('#link-tabs'),
  inputUrl: $('#input-url'),
  inputTitle: $('#input-title'),
  selectGroup: $('#select-group'),
  urlError: $('#url-error'),
  previewIcon: $('#preview-icon'),
  previewHint: $('#preview-hint'),
  iconPicker: $('#icon-picker'),
  iconSearch: $('#icon-search'),
  iconGrid: $('#icon-grid'),
  bookmarkFolder: $('#bookmark-folder'),
  bookmarkSearch: $('#bookmark-search'),
  bookmarkList: $('#bookmark-list'),
  bookmarkEmpty: $('#bookmark-empty'),
  btnSelectAll: $('#btn-select-all'),
  tabSearch: $('#tab-search'),
  tabList: $('#tab-list'),
  tabEmpty: $('#tab-empty'),
  btnSelectAllTabs: $('#btn-select-all-tabs'),
  editActions: $('#edit-actions'),
  btnSave: $('#btn-save'),
  dialogGroup: $('#dialog-group'),
  formGroup: $('#form-group'),
  inputGroupName: $('#input-group-name'),
  groupColorPicker: $('#group-color-picker'),
  dialogSettings: $('#dialog-settings'),
  stepper: $('#column-stepper'),
  columnCount: $('#column-count'),
  themeColorPicker: $('#theme-color-picker'),
  faviconSource: $('#select-favicon-source'),
  btnBackupExport: $('#btn-backup-export'),
  btnBackupImport: $('#btn-backup-import'),
  inputBackupFile: $('#input-backup-file'),
  dialogBackdrop: $('#dialog-backdrop'),
  backdropCurrentImg: $('#backdrop-current-img'),
  btnBackdropUpload: $('#btn-backdrop-upload'),
  btnBackdropRandom: $('#btn-backdrop-random'),
  btnBackdropFav: $('#btn-backdrop-fav'),
  inputBackdropFile: $('#input-backdrop-file'),
  backdropTimerRow: $('#backdrop-timer-row'),
  backdropTimerSourceRow: $('#backdrop-timer-source-row'),
  backdropAutoHint: $('#backdrop-auto-hint'),
  unsplashKey: $('#unsplash-key'),
  btnUnsplashKey: $('#btn-unsplash-key'),
  dialogUnsplash: $('#dialog-unsplash'),
  formUnsplash: $('#form-unsplash'),
  backdropFavoritesGroup: $('#backdrop-favorites-group'),
  backdropFavorites: $('#backdrop-favorites'),
  backdropHistoryGroup: $('#backdrop-history-group'),
  backdropHistory: $('#backdrop-history'),
};

let editingId = null;
let editingFavicon = undefined;
let iconCandidates = [];
let menuContext = null;
let bookmarkItems = null;
let bookmarkFolders = [];
let openTabItems = [];
let groupTarget = null;
let saveTimer = null;
let previewTimer = null;
let toastTimer = null;
let backdropBusy = false;
let dragController = null;
let importing = false;
let myRev = null;
let shownSrc = '';
let backdropListsPromise = null;

const idle = (fn, timeout = 1500) =>
  'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 200);

const darkMQ = matchMedia('(prefers-color-scheme: dark)');
const isDarkTheme = () => state.settings.theme === 'dark' || (state.settings.theme !== 'light' && darkMQ.matches);
darkMQ.addEventListener('change', () => {
  if (state.settings.theme !== 'auto') return;
  applyThemeColor();
  scheduleAdaptive();
});

init();

async function init() {
  const stored = await read();
  state.settings = { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };
  if (Array.isArray(stored.groups)) {
    state.groups = stored.groups;
  } else if (Array.isArray(stored.tiles) && stored.tiles.length) {
    state.groups = [{ id: uid(), name: t('bookmarks.root'), items: stored.tiles }];
  } else {
    state.groups = seedGroups();
  }
  state.columns = Array.isArray(stored.columns) ? stored.columns : null;
  state.backdrop = stored.backdrop || null;
  state.backdropUpdatedAt = Number(stored.backdropUpdatedAt) || 0;

  const boot = window.__nsBoot || {};
  const bootedSrc = els.backdropImg.getAttribute('src') || '';
  shownSrc = bootedSrc;
  fastCache.backdrop = bootedSrc || undefined;
  if (boot.picked && bootedSrc) {
    state.backdrop = bootedSrc;
    state.backdropUpdatedAt = Date.now();
    write({ backdrop: bootedSrc, backdropUpdatedAt: state.backdropUpdatedAt });
  }

  applySettings();
  applyBackdrop(state.backdrop, { instant: true });
  render();

  const img = els.backdropImg;
  if (img.getAttribute('src') && !img.complete) {
    await new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
      setTimeout(resolve, 150);
    });
  }
  buildBackdropMap();
  applyThemeColor();
  updateAdaptiveBlocks();
  requestAnimationFrame(() => document.body.classList.add('is-ready'));

  startTabHeartbeat(boot.tabId);
  scheduleBackdropTimer();

  idle(() => {
    resolvePending();
    runAutoBackdrop(boot);
  });

  dragController = enableDrag({
    scrollerEl: els.board,
    innerEl: els.inner,
    onRowMove: (rowId, toGroupId, index) => {
      const from = findGroupOfItem(rowId);
      const item = from.items.find((entry) => entry.id === rowId);
      from.items.splice(from.items.indexOf(item), 1);
      findGroup(toGroupId).items.splice(index, 0, item);
    },
    onBlockMove: (groupId, columnIndex, index) => {
      for (const column of state.columns) {
        const current = column.indexOf(groupId);
        if (current !== -1) column.splice(current, 1);
      }
      state.columns[columnIndex].splice(index, 0, groupId);
    },
    onCommit: () => {
      render();
      persist();
    },
  });

  if (!globalThis.chrome?.bookmarks && !globalThis.chrome?.tabs?.query) els.tabs.hidden = true;

  onStorageChange((changes) => {
    if (importing) return;
    if (changes.settings) {
      state.settings = { ...DEFAULT_SETTINGS, ...changes.settings.newValue };
      applySettings();
    }
    if (changes.backdrop) {
      state.backdrop = changes.backdrop.newValue ?? null;
      applyBackdrop(state.backdrop);
    }
    if (changes.backdropFavorites && backdropListsPromise) {
      state.backdropFavorites = changes.backdropFavorites.newValue || [];
      if (els.dialogBackdrop.open) renderBackdropFavorites();
    }
    if (changes.backdropHistory && backdropListsPromise) {
      state.backdropHistory = changes.backdropHistory.newValue || [];
      if (els.dialogBackdrop.open) renderBackdropHistory();
    }
    if (changes.rev && changes.rev.newValue === myRev) return;
    if (dragController?.isDragging()) return;
    let needsRender = false;
    if (Array.isArray(changes.columns?.newValue)) {
      state.columns = changes.columns.newValue;
      needsRender = true;
    }
    if (Array.isArray(changes.groups?.newValue)) {
      state.groups = changes.groups.newValue;
      needsRender = true;
    }
    if (needsRender) {
      render();
      idle(resolvePending);
    }
  });
}

/* Tabs heartbeat (used by boot.js to detect other open new tabs) */

function startTabHeartbeat(tabId = uid()) {
  const key = `newstart:alive:${tabId}`;
  const beat = () => {
    try {
      localStorage.setItem(key, String(Date.now()));
    } catch {}
  };
  setInterval(beat, 20000);
  window.addEventListener('pagehide', () => {
    try {
      localStorage.removeItem(key);
    } catch {}
  });
  window.addEventListener('pageshow', (event) => event.persisted && beat());
}

/* Backdrop */

const fastCache = { backdrop: undefined, theme: undefined, auto: undefined };
const FAST_BOOT_LIMIT = 4_000_000;

function cacheFastBoot({ backdrop, theme, auto } = {}) {
  try {
    if (backdrop !== undefined && backdrop !== fastCache.backdrop) {
      fastCache.backdrop = backdrop;
      if (backdrop && backdrop.length < FAST_BOOT_LIMIT) localStorage.setItem('newstart:backdrop', backdrop);
      else localStorage.removeItem('newstart:backdrop');
    }
    if (theme !== undefined && theme !== fastCache.theme) {
      fastCache.theme = theme;
      localStorage.setItem('newstart:theme', theme);
    }
    if (auto !== undefined && auto !== fastCache.auto) {
      fastCache.auto = auto;
      localStorage.setItem('newstart:auto', auto);
    }
  } catch {}
}

function ensureBackdropLists() {
  backdropListsPromise ??= read(LIST_KEYS).then((stored) => {
    state.backdropFavorites = Array.isArray(stored.backdropFavorites) ? stored.backdropFavorites : [];
    state.backdropHistory = (Array.isArray(stored.backdropHistory) ? stored.backdropHistory : [])
      .filter((item) => item !== state.backdrop)
      .slice(0, MAX_BACKDROP_HISTORY);
  });
  return backdropListsPromise;
}

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)];

async function prepareNextBackdrop() {
  try {
    if (state.settings.backdropAuto !== 'newtab') {
      localStorage.removeItem('newstart:next');
      return;
    }
    await ensureBackdropLists();
    const pool = state.backdropFavorites.filter((src) => src !== state.backdrop);
    const list = pool.length ? pool : state.backdropFavorites;
    const next = list.length ? pickRandom(list) : null;
    if (next && next.length < FAST_BOOT_LIMIT) localStorage.setItem('newstart:next', next);
    else localStorage.removeItem('newstart:next');
  } catch {}
}

async function timerBackdrop() {
  if (state.settings.backdropTimerSource !== 'web') {
    await ensureBackdropLists();
    const pool = state.backdropFavorites.filter((src) => src !== state.backdrop);
    const list = pool.length ? pool : state.backdropFavorites;
    if (list.length) return setBackdrop(pickRandom(list));
  }
  return refreshBackdrop({ first: true });
}

async function runAutoBackdrop(boot) {
  const { backdropAuto, backdropInterval } = state.settings;
  if (backdropAuto === 'newtab' && !boot.othersAlive && !boot.picked) {
    await ensureBackdropLists();
    if (state.backdropFavorites.length) {
      const pool = state.backdropFavorites.filter((src) => src !== state.backdrop);
      setBackdrop(pickRandom(pool.length ? pool : state.backdropFavorites));
    } else {
      refreshBackdrop({ first: true });
    }
  } else if (!state.backdrop) {
    refreshBackdrop({ first: true });
  } else if (backdropAuto === 'timer' && Date.now() - state.backdropUpdatedAt >= backdropIntervalMs(backdropInterval)) {
    await timerBackdrop();
  }
  prepareNextBackdrop();
}

/* Backdrop color map: the image is downscaled once, then regions are sampled from the pixel buffer */

let backdropMap = null;

function buildBackdropMap() {
  const img = els.backdropImg;
  if (!img.complete || !img.naturalWidth) return false;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (backdropMap && backdropMap.img === img && backdropMap.vw === vw && backdropMap.vh === vh) return true;
  const mw = 64;
  const mh = Math.max(16, Math.round((mw * vh) / vw));
  const canvas = document.createElement('canvas');
  canvas.width = mw;
  canvas.height = mh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  const scale = Math.max(mw / img.naturalWidth, mh / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  try {
    ctx.drawImage(img, (mw - dw) / 2, (mh - dh) / 2, dw, dh);
    backdropMap = { img, vw, vh, mw, mh, data: ctx.getImageData(0, 0, mw, mh).data };
    return true;
  } catch {
    backdropMap = null;
    return false;
  }
}

function regionAccent(rect) {
  const map = backdropMap;
  if (!map || !rect.width || !rect.height) return null;
  const { mw, mh, vw, vh, data } = map;
  const x0 = Math.max(0, Math.min(mw - 1, Math.floor((rect.left / vw) * mw)));
  const x1 = Math.max(x0 + 1, Math.min(mw, Math.ceil(((rect.left + rect.width) / vw) * mw)));
  const y0 = Math.max(0, Math.min(mh - 1, Math.floor((rect.top / vh) * mh)));
  const y1 = Math.max(y0 + 1, Math.min(mh, Math.ceil(((rect.top + rect.height) / vh) * mh)));

  let bestSat = 0;
  let bestHue = 220;
  let rs = 0;
  let gs = 0;
  let bs = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * mw + x) * 4;
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      rs += r;
      gs += g;
      bs += b;
      n++;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const d = max - min;
      if (d > 0.04) {
        const sat = d / (1 - Math.abs(max + min - 1));
        if (sat > bestSat) {
          bestSat = sat;
          bestHue = hueFromRgb(r, g, b, max, d);
        }
      }
    }
  }
  if (bestSat <= 0.04 && n) {
    const r = rs / n;
    const g = gs / n;
    const b = bs / n;
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (d > 0.01) bestHue = hueFromRgb(r, g, b, max, d);
  }
  return { hue: bestHue, sat: bestSat };
}

function hueFromRgb(r, g, b, max, d) {
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return Math.round((h * 60 + 360) % 360);
}

let adaptiveRaf = 0;
function scheduleAdaptive() {
  if (adaptiveRaf) return;
  adaptiveRaf = requestAnimationFrame(() => {
    adaptiveRaf = 0;
    updateAdaptiveBlocks();
  });
}

function layoutRect(el) {
  return {
    left: el.offsetLeft,
    top: el.offsetTop - els.board.scrollTop,
    width: el.offsetWidth,
    height: el.offsetHeight,
  };
}

function updateAdaptiveBlocks() {
  const blocks = [];
  for (const block of blockEls.values()) if (block.dataset.color === 'adaptive' && block.isConnected) blocks.push(block);
  if (!blocks.length || !buildBackdropMap()) return;

  const dark = isDarkTheme();
  const rects = blocks.map(layoutRect);
  const styles = blocks.map((_, i) => {
    const accent = regionAccent(rects[i]);
    if (!accent) return null;
    const sat = dark
      ? Math.round(Math.min(48, Math.max(10, accent.sat * 55)))
      : Math.round(Math.min(42, Math.max(10, accent.sat * 46)));
    return dark
      ? [`hsl(${accent.hue} ${sat}% 16% / 0.78)`, `hsl(${accent.hue} ${sat}% 58% / 0.24)`]
      : [`hsl(${accent.hue} ${sat}% 92% / 0.78)`, `hsl(${accent.hue} ${sat}% 55% / 0.24)`];
  });
  blocks.forEach((block, i) => {
    if (!styles[i]) return;
    block.style.setProperty('--block-bg', styles[i][0]);
    block.style.setProperty('--block-border', styles[i][1]);
  });
}

let bgChangingTimer;

function applyBackdrop(src, { instant = false } = {}) {
  cacheFastBoot({ backdrop: src || '' });
  const prevImg = els.backdropImg;
  const container = prevImg.parentElement;
  if (!src) {
    shownSrc = '';
    prevImg.classList.remove('is-loaded', 'is-instant');
    prevImg.removeAttribute('src');
    updateFavButton();
    return;
  }
  updateFavButton();
  syncCurrentPreview();
  if (shownSrc === src && prevImg.classList.contains('is-loaded')) {
    if (instant) prevImg.classList.add('is-instant');
    return;
  }
  shownSrc = src;

  if (!prevImg.getAttribute('src') || instant) {
    prevImg.classList.remove('is-loaded', 'is-instant');
    if (instant) prevImg.classList.add('is-instant', 'is-loaded');
    prevImg.onload = () => {
      if (!instant) requestAnimationFrame(() => prevImg.classList.add('is-loaded'));
      onBackdropShown();
    };
    prevImg.src = src;
    return;
  }

  const nextImg = document.createElement('img');
  nextImg.id = 'backdrop-img';
  nextImg.alt = '';
  nextImg.draggable = false;
  nextImg.decoding = 'async';
  prevImg.removeAttribute('id');
  container.append(nextImg);
  els.backdropImg = nextImg;
  nextImg.src = src;

  nextImg
    .decode()
    .then(() => {
      const root = document.documentElement;
      root.classList.add('is-bg-changing');
      clearTimeout(bgChangingTimer);
      bgChangingTimer = setTimeout(() => root.classList.remove('is-bg-changing'), 2000);
      requestAnimationFrame(() => nextImg.classList.add('is-loaded'));
      onBackdropShown();
      prevImg.classList.remove('is-instant');
      prevImg.classList.add('is-leaving');
      setTimeout(() => prevImg.remove(), 2000);
    })
    .catch(() => {
      nextImg.remove();
      prevImg.id = 'backdrop-img';
      els.backdropImg = prevImg;
      shownSrc = prevImg.getAttribute('src') || '';
    });
}

function onBackdropShown() {
  buildBackdropMap();
  applyThemeColor();
  scheduleAdaptive();
}

function updateFavButton() {
  const isFav = !!state.backdrop && state.backdropFavorites.includes(state.backdrop);
  els.btnBackdropFav.textContent = isFav ? t('backdrop.fav.added') : t('backdrop.fav.add');
  els.btnBackdropFav.disabled = !state.backdrop;
}

function syncCurrentPreview() {
  if (!els.dialogBackdrop.open || !state.backdrop) return;
  if (els.backdropCurrentImg.getAttribute('src') !== state.backdrop) els.backdropCurrentImg.src = state.backdrop;
}

const MAX_BACKDROP_HISTORY = 6;
let backdropTimerId = null;

function backdropIntervalMs(code) {
  if (code === '15m') return 15 * 60 * 1000;
  if (code === '1d') return 24 * 60 * 60 * 1000;
  return 60 * 60 * 1000;
}

function scheduleBackdropTimer() {
  clearTimeout(backdropTimerId);
  backdropTimerId = null;
  if (state.settings.backdropAuto !== 'timer') return;
  const interval = backdropIntervalMs(state.settings.backdropInterval);
  const elapsed = Date.now() - state.backdropUpdatedAt;
  const wait = Math.max(1000, interval - elapsed);
  backdropTimerId = setTimeout(async () => {
    await timerBackdrop();
    scheduleBackdropTimer();
  }, wait);
}

async function setBackdrop(src) {
  const prev = state.backdrop;
  state.backdrop = src;
  state.backdropUpdatedAt = Date.now();
  applyBackdrop(src);
  write({ backdrop: src, backdropUpdatedAt: state.backdropUpdatedAt });
  scheduleBackdropTimer();

  await ensureBackdropLists();
  state.backdropHistory =
    prev && prev !== src
      ? [prev, ...state.backdropHistory.filter((entry) => entry !== prev && entry !== src)].slice(0, MAX_BACKDROP_HISTORY)
      : state.backdropHistory.filter((entry) => entry !== src);
  write({ backdropHistory: state.backdropHistory });
  if (els.dialogBackdrop.open) {
    renderBackdropFavorites();
    renderBackdropHistory();
    updateFavButton();
  }
  prepareNextBackdrop();
}

/* Thumbnails are generated lazily at small size so the dialog never decodes full-size backgrounds */

const thumbCache = new Map();
const thumbQueue = [];
let thumbActive = 0;

function thumbFor(src) {
  let entry = thumbCache.get(src);
  if (!entry) {
    entry = new Promise((resolve) => {
      thumbQueue.push({ src, resolve });
      pumpThumbs();
    });
    thumbCache.set(src, entry);
  }
  return entry;
}

function pumpThumbs() {
  while (thumbActive < 2 && thumbQueue.length) {
    const { src, resolve } = thumbQueue.shift();
    thumbActive++;
    makeThumb(src)
      .then(resolve, () => resolve(src))
      .finally(() => {
        thumbActive--;
        pumpThumbs();
      });
  }
}

async function makeThumb(src) {
  const blob = await (await fetch(src)).blob();
  const bitmap = await createImageBitmap(blob, { resizeWidth: 240, resizeQuality: 'medium' });
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas.toDataURL('image/webp', 0.8);
}

const thumbObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const img = entry.target;
      thumbObserver.unobserve(img);
      thumbFor(img._src).then((url) => {
        img.src = url;
        img.classList.add('is-ready');
      });
    }
  },
  { rootMargin: '160px' },
);

function replaceThumbs(container, nodes) {
  for (const img of container.querySelectorAll('img')) thumbObserver.unobserve(img);
  container.replaceChildren(...nodes);
}

function createBackdropThumb(src, { active = false, onSelect, onDelete, delTitle }) {
  const item = document.createElement('div');
  item.className = `backdrop-thumb${active ? ' is-active' : ''}`;
  item.title = t('backdrop.thumb.use');

  const img = document.createElement('img');
  img._src = src;
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';
  item.addEventListener('click', onSelect);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'backdrop-thumb__del';
  del.textContent = '×';
  del.title = delTitle;
  del.setAttribute('aria-label', delTitle);
  del.addEventListener('click', (event) => {
    event.stopPropagation();
    onDelete();
  });

  item.append(img, del);
  thumbObserver.observe(img);
  return item;
}

function renderBackdropFavorites() {
  const list = state.backdropFavorites;
  els.backdropFavoritesGroup.hidden = list.length === 0;
  replaceThumbs(
    els.backdropFavorites,
    list.map((src) =>
      createBackdropThumb(src, {
        active: src === state.backdrop,
        delTitle: t('backdrop.thumb.delFav'),
        onSelect: () => setBackdrop(src),
        onDelete: () => {
          state.backdropFavorites = state.backdropFavorites.filter((entry) => entry !== src);
          renderBackdropFavorites();
          updateFavButton();
          write({ backdropFavorites: state.backdropFavorites });
          prepareNextBackdrop();
        },
      }),
    ),
  );
}

function renderBackdropHistory() {
  const list = state.backdropHistory;
  els.backdropHistoryGroup.hidden = list.length === 0;
  replaceThumbs(
    els.backdropHistory,
    list.map((src) =>
      createBackdropThumb(src, {
        delTitle: t('backdrop.thumb.delHistory'),
        onSelect: () => setBackdrop(src),
        onDelete: () => {
          state.backdropHistory = state.backdropHistory.filter((entry) => entry !== src);
          renderBackdropHistory();
          write({ backdropHistory: state.backdropHistory });
        },
      }),
    ),
  );
}

async function refreshBackdrop({ first = false } = {}) {
  if (backdropBusy) return;
  backdropBusy = true;
  els.btnBackdropRandom.disabled = true;
  let localShown = null;
  if (first && !state.backdrop) {
    localShown = FALLBACK_BACKDROP;
    state.backdrop = localShown;
    applyBackdrop(localShown);
  }
  try {
    const dataUrl = await fetchBackdrop(state.settings.backdropSource);
    await setBackdrop(dataUrl);
    if (!first) showToast(t('toast.bgUpdated'));
  } catch {
    if (first) {
      if (localShown) showToast(t('toast.bgFailFallback'));
    } else {
      showToast(t('toast.bgFailKeep'));
    }
  } finally {
    backdropBusy = false;
    els.btnBackdropRandom.disabled = false;
  }
}

async function openBackdropDialog() {
  els.dialogSettings.close();
  els.dialogBackdrop.showModal();
  syncCurrentPreview();
  await ensureBackdropLists();
  renderBackdropFavorites();
  renderBackdropHistory();
  updateFavButton();
}

async function fileToBackdrop(file) {
  const bitmap = await createImageBitmap(file);
  const target = Math.min(3840, Math.max(screen.width, screen.height) * Math.min(window.devicePixelRatio || 1, 2));
  const k = Math.min(1, target / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/webp', 0.88);
}

els.btnOpenBackdrop.addEventListener('click', openBackdropDialog);
els.btnBackdropRandom.addEventListener('click', () => refreshBackdrop());
els.btnBackdropUpload.addEventListener('click', () => els.inputBackdropFile.click());
els.inputBackdropFile.addEventListener('change', async () => {
  const file = els.inputBackdropFile.files?.[0];
  els.inputBackdropFile.value = '';
  if (!file) return;
  try {
    await setBackdrop(await fileToBackdrop(file));
    showToast(t('toast.bgUploaded'));
  } catch {
    showToast(t('toast.imgFail'));
  }
});
els.btnBackdropFav.addEventListener('click', async () => {
  if (!state.backdrop) return;
  await ensureBackdropLists();
  state.backdropFavorites = state.backdropFavorites.includes(state.backdrop)
    ? state.backdropFavorites.filter((entry) => entry !== state.backdrop)
    : [state.backdrop, ...state.backdropFavorites];
  renderBackdropFavorites();
  updateFavButton();
  write({ backdropFavorites: state.backdropFavorites });
  prepareNextBackdrop();
});

(() => {
  const el = els.backdropFavorites;
  let suppress = false;

  el.addEventListener(
    'wheel',
    (event) => {
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        event.preventDefault();
        el.scrollLeft += event.deltaY;
      }
    },
    { passive: false },
  );
  el.addEventListener('dragstart', (event) => event.preventDefault());

  el.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary || event.target.closest('.backdrop-thumb__del')) return;
    suppress = false;
    const id = event.pointerId;
    const startX = event.clientX;
    const startScroll = el.scrollLeft;
    let active = false;

    const move = (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - startX;
      if (!active) {
        if (Math.abs(dx) < 5) return;
        active = true;
        suppress = true;
        el.classList.add('is-grabbing');
      }
      el.scrollLeft = startScroll - dx;
    };
    const end = (e) => {
      if (e.pointerId !== id) return;
      el.classList.remove('is-grabbing');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });

  el.addEventListener(
    'click',
    (event) => {
      if (suppress) {
        suppress = false;
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );
})();

els.btnUnsplashKey.addEventListener('click', () => {
  try {
    els.unsplashKey.value = localStorage.getItem(UNSPLASH_KEY_STORAGE) || '';
  } catch {}
  els.dialogUnsplash.showModal();
  els.unsplashKey.focus();
});

els.formUnsplash.addEventListener('submit', () => {
  try {
    const key = els.unsplashKey.value.trim();
    if (key) localStorage.setItem(UNSPLASH_KEY_STORAGE, key);
    else localStorage.removeItem(UNSPLASH_KEY_STORAGE);
  } catch {}
});

els.dialogBackdrop.addEventListener('change', (event) => {
  if (event.target.name === 'backdropSource') {
    state.settings.backdropSource = event.target.value;
    applySettings();
    write({ settings: state.settings });
  } else if (event.target.name === 'backdropAuto') {
    state.settings.backdropAuto = event.target.value;
    cacheFastBoot({ auto: state.settings.backdropAuto });
    applySettings();
    write({ settings: state.settings });
    scheduleBackdropTimer();
    prepareNextBackdrop();
  } else if (event.target.name === 'backdropTimerSource') {
    state.settings.backdropTimerSource = event.target.value;
    write({ settings: state.settings });
  } else if (event.target.name === 'backdropInterval') {
    state.settings.backdropInterval = event.target.value;
    write({ settings: state.settings });
    scheduleBackdropTimer();
  }
});

function showToast(text) {
  clearTimeout(toastTimer);
  els.toast.textContent = text;
  els.toast.hidden = false;
  requestAnimationFrame(() => els.toast.classList.add('is-visible'));
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-visible');
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 300);
  }, 3000);
}

function seedGroups() {
  return SEED_GROUPS.map(([name, color, items]) => ({
    id: uid(),
    name: t(name),
    color,
    items: items.map(([title, url]) => ({ id: uid(), title: t(title), url, favicon: null })),
  }));
}

const uid = () => crypto.randomUUID();
const findGroup = (id) => state.groups.find((group) => group.id === id);
const findGroupOfItem = (id) => state.groups.find((group) => group.items.some((item) => item.id === id));
const findItem = (id) => findGroupOfItem(id)?.items.find((item) => item.id === id);

function saveLayout() {
  if (importing) return;
  myRev = uid();
  write({ groups: state.groups, columns: state.columns, rev: myRev });
}

function persist() {
  if (importing) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveLayout();
  }, 150);
}

window.addEventListener('pagehide', () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
    saveLayout();
  }
});

/* Layout */

const MAX_COLUMNS = 10;

function normalizeLayout(stored) {
  const known = new Set(state.groups.map((group) => group.id));
  const seen = new Set();
  let columns;
  if (Array.isArray(stored) && stored.length) {
    columns = stored.map((column) => (Array.isArray(column) ? column : [])).map((column) =>
      column.filter((id) => {
        if (!known.has(id) || seen.has(id)) return false;
        seen.add(id);
        return true;
      }),
    );
  } else {
    const fit = Math.floor((window.innerWidth - 32) / 300);
    columns = Array.from({ length: Math.max(1, Math.min(state.groups.length || 1, fit)) }, () => []);
  }
  for (const group of state.groups) {
    if (!seen.has(group.id)) shortestColumn(columns).push(group.id);
  }
  return columns;
}

function shortestColumn(columns) {
  return columns.reduce((best, column) => (column.length < best.length ? column : best), columns[0]);
}

function setColumnCount(count) {
  while (state.columns.length > count) {
    for (const id of state.columns.pop()) shortestColumn(state.columns).push(id);
  }
  while (state.columns.length < count) state.columns.push([]);
  render();
  persist();
}

/* Rendering */

const PRESET_HUES = {
  sky: 205,
  lavender: 258,
  rose: 345,
  peach: 25,
  amber: 44,
  mint: 156,
  sage: 175,
};

const THEME_COLOR_PROPS = [
  '--accent',
  '--accent-soft',
  '--surface',
  '--surface-2',
  '--hover',
  '--line',
  '--column-bg',
  '--column-border',
  '--toolbar-bg',
  '--toolbar-bg-hover',
  '--toolbar-border',
  '--row-bg',
  '--row-bg-hover',
];

let themeSig = '';

function applyThemeColor() {
  const tc = state.settings.themeColor || 'default';
  const s = document.documentElement.style;
  const dark = isDarkTheme();

  if (tc === 'default') {
    if (themeSig !== 'default') {
      themeSig = 'default';
      for (const prop of THEME_COLOR_PROPS) s.removeProperty(prop);
    }
    return;
  }

  let hue = 225;
  let sat = 52;
  let customHex = null;

  if (tc === 'adaptive') {
    if (!buildBackdropMap()) return;
    const accent = regionAccent({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight });
    if (accent) {
      hue = accent.hue;
      sat = Math.round(Math.min(58, Math.max(12, accent.sat * 64)));
    }
  } else if (isHexColor(tc)) {
    customHex = tc;
    const n = parseInt(tc.slice(1), 16);
    const r = ((n >> 16) & 255) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d > 0.01) {
      let h = 0;
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      hue = Math.round(((h * 60) + 360) % 360);
      sat = Math.round((d / (1 - Math.abs(max + min - 1))) * 100);
    } else {
      sat = 0;
    }
  } else if (PRESET_HUES[tc] != null) {
    hue = PRESET_HUES[tc];
    sat = dark ? 44 : 38;
  }

  const sig = `${tc}|${dark}|${hue}|${sat}`;
  if (sig === themeSig) return;
  themeSig = sig;

  const accentSat = Math.min(44, Math.max(sat, 28));
  const surfSat = Math.min(sat, dark ? 18 : 14);
  const surf2Sat = Math.min(sat, dark ? 24 : 20);
  const toolSat = Math.min(sat, dark ? 26 : 22);
  const blockSat = Math.min(sat, dark ? 38 : 30);
  const rowSat = Math.min(sat, dark ? 12 : 10);

  if (customHex) {
    s.setProperty('--accent', customHex);
    s.setProperty('--accent-soft', `color-mix(in srgb, ${customHex} 16%, transparent)`);
  } else {
    s.setProperty('--accent', `hsl(${hue} ${accentSat}% ${dark ? 48 : 44}%)`);
    s.setProperty('--accent-soft', `hsl(${hue} ${accentSat}% ${dark ? 48 : 44}% / 0.18)`);
  }

  // Distinct tones & desaturation levels derived from the theme accent hue
  s.setProperty('--surface', `hsl(${hue} ${surfSat}% ${dark ? 13 : 97}%)`);
  s.setProperty('--surface-2', `hsl(${hue} ${surf2Sat}% ${dark ? 19 : 92}%)`);
  s.setProperty('--hover', `hsl(${hue} ${surf2Sat}% ${dark ? 27 : 86}% / 0.45)`);
  s.setProperty('--line', `hsl(${hue} ${surfSat}% ${dark ? 64 : 34}% / 0.14)`);
  s.setProperty('--column-bg', `hsl(${hue} ${blockSat}% ${dark ? 16 : 90}% / 0.85)`);
  s.setProperty('--column-border', `hsl(${hue} ${blockSat}% ${dark ? 58 : 54}% / 0.24)`);
  s.setProperty('--toolbar-bg', `hsl(${hue} ${toolSat}% ${dark ? 18 : 95}% / 0.88)`);
  s.setProperty('--toolbar-bg-hover', `hsl(${hue} ${toolSat}% ${dark ? 24 : 98}%)`);
  s.setProperty('--toolbar-border', `hsl(${hue} ${toolSat}% ${dark ? 58 : 44}% / 0.24)`);
  s.setProperty('--row-bg', `hsl(${hue} ${rowSat}% ${dark ? 78 : 96}% / ${dark ? 0.12 : 0.4})`);
  s.setProperty('--row-bg-hover', `hsl(${hue} ${rowSat}% ${dark ? 82 : 98}% / ${dark ? 0.22 : 0.62})`);
}

function renderThemeColorPicker() {
  renderColorSwatches(
    els.themeColorPicker,
    state.settings.themeColor || 'default',
    (colorId, done) => {
      state.settings.themeColor = colorId;
      applyThemeColor();
      for (const el of els.themeColorPicker.children) {
        const match = el.dataset.color ? el.dataset.color === colorId : isHexColor(colorId);
        el.classList.toggle('is-active', match);
      }
      if (done) write({ settings: state.settings });
    },
    { live: true },
  );
}

function applySettings() {
  const root = document.documentElement;
  root.dataset.theme = state.settings.theme;
  cacheFastBoot({ theme: state.settings.theme, auto: state.settings.backdropAuto });
  for (const input of $$('#form-settings input[type="radio"], #dialog-backdrop input[type="radio"]')) {
    input.checked = state.settings[input.name] === input.value;
  }
  els.backdropTimerRow.hidden = state.settings.backdropAuto !== 'timer';
  els.backdropTimerSourceRow.hidden = state.settings.backdropAuto !== 'timer';
  els.backdropAutoHint.hidden = state.settings.backdropAuto !== 'newtab';
  const unsplash = state.settings.backdropSource === 'unsplash';
  els.btnUnsplashKey.hidden = !unsplash;
  els.faviconSource.value = state.settings.faviconSource;
  renderThemeColorPicker();
  applyThemeColor();
  scheduleAdaptive();
}

function updateStepper() {
  els.columnCount.textContent = state.columns.length;
  for (const button of els.stepper.querySelectorAll('[data-step]')) {
    button.disabled = state.columns.length + Number(button.dataset.step) < 1 || state.columns.length + Number(button.dataset.step) > MAX_COLUMNS;
  }
}

function render() {
  state.columns = normalizeLayout(state.columns);
  updateStepper();

  while (els.inner.children.length > state.columns.length) els.inner.lastElementChild.remove();
  while (els.inner.children.length < state.columns.length) els.inner.append(createColumnEl());

  const seenBlocks = new Set();
  const seenRows = new Set();
  const sizeJobs = [];

  state.columns.forEach((ids, index) => {
    const column = els.inner.children[index];
    const empty = $('.board__empty', column);
    ids.forEach((groupId, blockIdx) => {
      const group = findGroup(groupId);
      seenBlocks.add(groupId);
      let block = blockEls.get(groupId);
      if (!block) {
        block = createBlockEl();
        if (document.body.classList.contains('is-ready')) {
          block.classList.add('is-entering');
          block.addEventListener('animationend', () => block.classList.remove('is-entering'), { once: true });
        }
        blockEls.set(groupId, block);
      }
      updateBlockEl(block, group);

      const list = $('.block__list', block);
      group.items.forEach((item, rowIdx) => {
        seenRows.add(item.id);
        let row = rowEls.get(item.id);
        if (!row) {
          row = createRowEl();
          rowEls.set(item.id, row);
        }
        updateRowEl(row, item);
        if (list.children[rowIdx] !== row) list.insertBefore(row, list.children[rowIdx] ?? null);
      });
      if (column.children[blockIdx] !== block) column.insertBefore(block, column.children[blockIdx] ?? empty);
      sizeJobs.push([block, group]);
    });
    empty.hidden = ids.length > 0;
  });

  for (const [id, row] of rowEls) {
    if (seenRows.has(id)) continue;
    row.remove();
    rowEls.delete(id);
  }
  for (const [id, block] of blockEls) {
    if (seenBlocks.has(id)) continue;
    block.remove();
    blockEls.delete(id);
  }
  layoutBlocks(sizeJobs);
  scheduleAdaptive();
}

function layoutBlocks(jobs) {
  const measured = jobs.map(([block]) => (block.isConnected ? measureBlockBounds(block) : null));
  jobs.forEach(([block, group], i) => measured[i] && applyBlockSize(block, group, { m: measured[i] }));
}

function createColumnEl() {
  const column = document.createElement('div');
  column.className = 'board__col';
  const empty = document.createElement('button');
  empty.className = 'board__empty';
  empty.type = 'button';
  empty.textContent = t('board.empty');
  empty.addEventListener('click', () => openGroupDialog([...els.inner.children].indexOf(column)));
  column.append(empty);
  return column;
}

const blockTemplate = document.createElement('template');
blockTemplate.innerHTML = `
    <section class="block">
    <header class="block__header">
      <span class="block__count"></span>
      <span class="block__name"></span>
      <button class="block__add" type="button" title="${t('block.addLink')}" aria-label="${t('block.addLink')}">${ICONS.add}</button>
      <button class="block__open-all" type="button" title="${t('block.openAll')}" aria-label="${t('block.openAll')}">${ICONS.openAll}</button>
      <button class="block__toggle" type="button" title="${t('block.collapseToggle')}" aria-label="${t('block.collapseToggle.aria')}">${ICONS.chevron}</button>
      <button class="block__menu" type="button" title="${t('block.menu')}" aria-label="${t('block.menu')}">${ICONS.more}</button>
    </header>
    <div class="block__list"></div>
    <div class="block__resize" title="${t('block.resize')}"></div>
    </section>`;

function createBlockEl() {
  const block = blockTemplate.content.firstElementChild.cloneNode(true);
  $('.block__add', block).addEventListener('click', (event) => {
    event.stopPropagation();
    openLinkDialog({ groupId: block.dataset.id });
  });
  $('.block__open-all', block).addEventListener('click', (event) => {
    event.stopPropagation();
    openAllInTabGroup(findGroup(block.dataset.id));
  });
  $('.block__toggle', block).addEventListener('click', (event) => {
    event.stopPropagation();
    const group = findGroup(block.dataset.id);
    if (!group) return;
    group.collapsed = !group.collapsed;
    applyBlockSize(block, group, { animate: true });
    persist();
  });
  $('.block__menu', block).addEventListener('click', (event) => {
    event.stopPropagation();
    openMenu(event.currentTarget.getBoundingClientRect(), { type: 'block', id: block.dataset.id });
  });
  $('.block__header', block).addEventListener('dblclick', (event) => {
    if (!event.target.closest('button, input')) startRename(block);
  });
  enableBlockResize(block);
  return block;
}

const TAB_GROUP_COLORS = {
  default: 'grey',
  sky: 'blue',
  lavender: 'purple',
  rose: 'pink',
  peach: 'orange',
  amber: 'yellow',
  mint: 'green',
  sage: 'cyan',
};

async function openAllInTabGroup(group) {
  if (!group?.items?.length) return;
  if (!globalThis.chrome?.tabs?.create || !globalThis.chrome?.tabs?.group) {
    for (const item of group.items) window.open(item.url, '_blank', 'noopener');
    return;
  }
  const tabs = await Promise.all(
    group.items.map((item) => chrome.tabs.create({ url: item.url, active: false })),
  );
  const tabIds = tabs.map((tab) => tab.id).filter((id) => id != null);
  if (!tabIds.length) return;
  const groupId = await chrome.tabs.group({ tabIds });
  if (globalThis.chrome?.tabGroups?.update) {
    await chrome.tabGroups.update(groupId, {
      title: group.name,
      color: TAB_GROUP_COLORS[group.color] || 'grey',
    });
  }
}

function blockParts(block) {
  return (block._parts ??= {
    list: block.children[1],
    toggle: $('.block__toggle', block),
    resize: $('.block__resize', block),
  });
}

function measureBlockBounds(block) {
  const list = blockParts(block).list;
  const rows = list.children;
  const nonListHeight = block.offsetHeight - list.clientHeight;
  const fullHeight = nonListHeight + list.scrollHeight;
  let minListHeight = list.scrollHeight;
  if (rows.length > 3) {
    minListHeight = rows[2].offsetTop + rows[2].offsetHeight - rows[0].offsetTop;
  }
  const minHeight = nonListHeight + minListHeight;
  return { minHeight, fullHeight, rowCount: rows.length };
}

function applyBlockSize(block, group, { animate = false, m } = {}) {
  if (!block.isConnected) return;
  const from = animate ? block.getBoundingClientRect().height : 0;
  const { toggle, resize } = blockParts(block);
  const { minHeight, fullHeight, rowCount } = m ?? measureBlockBounds(block);
  const canCollapse = rowCount > 3 || (typeof group.height === 'number' && group.height < fullHeight - 2);
  toggle.hidden = !canCollapse;
  if (resize) resize.hidden = !canCollapse;

  if (group.collapsed && canCollapse) {
    const target = typeof group.height === 'number'
      ? Math.max(minHeight, Math.min(fullHeight, group.height))
      : minHeight;
    block.style.height = `${Math.round(target)}px`;
    block.classList.add('is-collapsed');
    toggle.title = t('block.expand');
  } else {
    block.style.height = '';
    block.classList.remove('is-collapsed');
    toggle.title = t('block.collapse');
  }

  if (animate) {
    const to = block.getBoundingClientRect().height;
    if (Math.abs(from - to) > 1) {
      block.animate(
        [{ height: `${from}px` }, { height: `${to}px` }],
        { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' },
      );
    }
  }
}

function enableBlockResize(block) {
  const handle = $('.block__resize', block);
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    event.stopPropagation();
    const group = findGroup(block.dataset.id);
    if (!group) return;

    const { minHeight, fullHeight } = measureBlockBounds(block);
    const startY = event.clientY;
    const startHeight = block.getBoundingClientRect().height;
    block.classList.add('is-resizing');
    handle.setPointerCapture(event.pointerId);

    const onMove = (e) => {
      const next = Math.max(minHeight, Math.min(fullHeight, startHeight + (e.clientY - startY)));
      block.style.height = `${Math.round(next)}px`;
      const isCollapsed = next < fullHeight - 2;
      block.classList.toggle('is-collapsed', isCollapsed);
      group.collapsed = isCollapsed;
      if (isCollapsed) group.height = Math.round(next);
    };

    const onUp = () => {
      block.classList.remove('is-resizing');
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      applyBlockSize(block, group);
      persist();
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  });
}

function isHexColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

function hexLuminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    applyThemeColor();
    scheduleAdaptive();
  }, 120);
});

const BLOCK_STYLE_PROPS = [
  '--block-text',
  '--block-text-muted',
  '--text',
  '--row-bg',
  '--row-bg-hover',
  '--row-line',
  '--row-line-hover',
];

function updateBlockEl(block, group) {
  const color = group.color || 'default';
  if (block._color !== color) {
    block._color = color;
    const style = block.style;
    if (isHexColor(color)) {
      delete block.dataset.color;
      const isLight = hexLuminance(color) > 0.55;
      style.setProperty('--block-bg', `color-mix(in srgb, ${color} 82%, transparent)`);
      style.setProperty('--block-border', isLight ? 'rgba(15, 23, 42, 0.18)' : 'rgba(255, 255, 255, 0.22)');
      style.setProperty('--block-text', isLight ? '#1e293b' : '#f1f5f9');
      style.setProperty('--block-text-muted', isLight ? '#475569' : '#cbd5e1');
      style.setProperty('--text', isLight ? '#1e293b' : '#f1f5f9');
      style.setProperty('--row-bg', isLight ? 'rgba(255, 255, 255, 0.62)' : 'rgba(255, 255, 255, 0.08)');
      style.setProperty('--row-bg-hover', isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.15)');
      style.setProperty('--row-line', isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.1)');
      style.setProperty('--row-line-hover', isLight ? 'rgba(15, 23, 42, 0.18)' : 'rgba(255, 255, 255, 0.22)');
    } else {
      block.dataset.color = color;
      for (const prop of BLOCK_STYLE_PROPS) style.removeProperty(prop);
      if (color === 'adaptive') {
        scheduleAdaptive();
      } else {
        style.removeProperty('--block-bg');
        style.removeProperty('--block-border');
      }
    }
  }

  block.dataset.id = group.id;
  const refs = (block._refs ??= {
    name: $('.block__name', block),
    count: $('.block__count', block),
    openAll: $('.block__open-all', block),
  });
  const total = group.items.length;
  if (refs.name && block._name !== group.name) {
    block._name = group.name;
    refs.name.textContent = group.name;
  }
  if (block._total !== total) {
    block._total = total;
    refs.count.textContent = total;
    refs.count.hidden = total === 0;
    refs.openAll.hidden = total === 0;
  }
}

function startRename(block) {
  const group = findGroup(block.dataset.id);
  const name = block._refs?.name;
  if (!group || !name || !name.isConnected) return;

  const input = document.createElement('input');
  input.className = 'input block__name-input';
  input.value = group.name;
  name.replaceWith(input);
  input.focus();
  input.select();

  const commit = () => {
    const value = input.value.trim();
    if (value) group.name = value;
    block._name = group.name;
    name.textContent = group.name;
    input.replaceWith(name);
    persist();
  };
  input.addEventListener('blur', commit);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      input.blur();
    } else if (event.key === 'Escape') {
      input.value = group.name;
      input.blur();
    }
  });
}

const rowTemplate = document.createElement('template');
rowTemplate.innerHTML = `<div class="row">
    <a class="row__link" draggable="false">
      <span class="row__icon"><img class="row__img" alt="" draggable="false" decoding="async"><span class="row__letter"></span></span>
      <span class="row__title"></span>
      <span class="row__host"></span>
    </a>
    <button class="row__menu" type="button" title="${t('row.menu')}" aria-label="${t('row.menu.aria')}">${ICONS.more}</button>
  </div>`;

function createRowEl() {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  row._link = row.firstElementChild;
  row._icon = row._link.firstElementChild;
  row._img = row._icon.firstElementChild;
  row._letter = row._img.nextElementSibling;
  row._title = row._icon.nextElementSibling;
  row._host = row._title.nextElementSibling;
  return row;
}

els.inner.addEventListener('click', (event) => {
  const button = event.target.closest('.row__menu');
  if (!button) return;
  event.stopPropagation();
  openMenu(button.getBoundingClientRect(), { type: 'row', id: button.closest('.row').dataset.id });
});

els.inner.addEventListener(
  'error',
  (event) => {
    if (!event.target.classList?.contains('row__img')) return;
    event.target.parentElement.classList.remove('has-img');
    const item = findItem(event.target.closest('.row')?.dataset.id);
    if (item && !item.weak) {
      item.weak = true;
      persist();
    }
  },
  true,
);

function updateRowEl(row, item) {
  const sig = `${item.title}\n${item.url}\n${item.favicon ?? ''}`;
  if (row._sig === sig) return;
  row._sig = sig;

  row.dataset.id = item.id;
  row._link.href = item.url;
  row._link.title = item.url;
  row._title.textContent = item.title;

  const host = hostOf(item.url);
  row._host.textContent = host;
  row._host.hidden = !host || !!item.title.trim();

  row._icon.classList.toggle('has-img', !!item.favicon);
  if (item.favicon) {
    if (row._img.getAttribute('src') !== item.favicon) row._img.src = item.favicon;
  } else {
    row._img.removeAttribute('src');
  }
  row._letter.textContent = (item.title.trim()[0] || '?').toUpperCase();
  row._letter.style.setProperty('--hue', hueOf(item.url));
}

/* Favicons */

let resolving = false;
let resolveAgain = false;

async function resolvePending() {
  if (resolving) {
    resolveAgain = true;
    return;
  }
  resolving = true;
  try {
    do {
      resolveAgain = false;
      const items = state.groups.flatMap((group) => group.items);
      const pending = items.filter((item) => item.favicon == null);
      const remote = items.filter((item) => item.favicon && !item.inl && !item.favicon.startsWith('data:'));
      for (let i = 0; i < pending.length; i += 6) {
        await Promise.all(pending.slice(i, i + 6).map(resolveItem));
      }
      for (let i = 0; i < remote.length; i += 6) {
        await Promise.all(
          remote.slice(i, i + 6).map(async (item) => {
            const inlined = await inlineIcon(item.favicon);
            if (inlined === item.favicon) return;
            item.favicon = inlined;
            if (inlined.startsWith('data:')) item.inl = true;
            const row = rowEls.get(item.id);
            if (row) updateRowEl(row, item);
            persist();
          }),
        );
      }
      /* One-time migration check: flag icons that are unusable (non-data leftovers,
         placeholder tiles) so the worker may replace them — the value stays untouched */
      const unchecked = items.filter((item) => item.weak === undefined && item.favicon);
      for (let i = 0; i < unchecked.length; i += 6) {
        await Promise.all(
          unchecked.slice(i, i + 6).map(async (item) => {
            item.weak = !(await isUsableIcon(item.favicon));
          }),
        );
      }
      if (unchecked.length) persist();
    } while (resolveAgain);
  } finally {
    resolving = false;
  }
}

async function resolveItem(item) {
  const favicon = await resolveFavicon(item.url, state.settings.faviconSource);
  item.favicon = favicon ?? '';
  item.inl = true;
  item.weak = !favicon;
  const row = rowEls.get(item.id);
  if (row) updateRowEl(row, item);
  persist();
}

function refreshAllFavicons() {
  for (const group of state.groups) {
    for (const item of group.items) item.favicon = null;
  }
  render();
  resolvePending();
}

/* Link dialog */

els.btnGroup.addEventListener('click', () => openGroupDialog());

let newGroupColor = 'default';

function renderColorSwatches(container, selected, onSelect, { live = false } = {}) {
  const fragment = document.createDocumentFragment();
  for (const color of PASTEL_COLORS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `swatch${selected === color.id ? ' is-active' : ''}`;
    btn.dataset.color = color.id;
    btn.title = t(color.label);
    btn.setAttribute('aria-label', t(color.label));
    btn.addEventListener('click', () => onSelect(color.id, true));
    fragment.append(btn);
  }
  const customWrap = document.createElement('label');
  const isCustom = isHexColor(selected);
  customWrap.className = `swatch swatch--custom${isCustom ? ' is-active' : ''}`;
  customWrap.title = t('color.custom');
  if (isCustom) customWrap.style.background = selected;
  const input = document.createElement('input');
  input.type = 'color';
  input.className = 'swatch__input';
  input.ariaLabel = t('color.customPick');
  input.value = isCustom ? selected : '#a5b4fc';
  if (live) {
    input.addEventListener('input', () => {
      customWrap.style.background = input.value;
      onSelect(input.value, false);
    });
  }
  input.addEventListener('change', () => {
    customWrap.style.background = input.value;
    onSelect(input.value, true);
  });
  customWrap.append(input);
  fragment.append(customWrap);
  container.replaceChildren(fragment);
}

function openGroupDialog(columnIndex = null) {
  groupTarget = columnIndex;
  newGroupColor = 'adaptive';
  els.inputGroupName.value = '';
  renderColorSwatches(els.groupColorPicker, newGroupColor, (colorId) => {
    newGroupColor = colorId;
    for (const el of els.groupColorPicker.children) {
      const match = el.dataset.color ? el.dataset.color === colorId : isHexColor(colorId);
      el.classList.toggle('is-active', match);
    }
  }, { live: true });
  els.dialogGroup.showModal();
  els.inputGroupName.focus();
}

els.btnSettings.addEventListener('click', () => els.dialogSettings.showModal());

$$('[data-close]').forEach((button) =>
  button.addEventListener('click', () => button.closest('dialog').close()),
);

function normalizeUrl(input) {
  let value = input.trim();
  if (!value) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return null;
    if (!url.hostname) return null;
    return url.href;
  } catch {
    return null;
  }
}

function fillGroupSelect(selectedId) {
  els.selectGroup.replaceChildren();
  for (const group of state.groups) {
    const option = document.createElement('option');
    option.value = group.id;
    option.textContent = group.name;
    els.selectGroup.append(option);
  }
  els.selectGroup.value = selectedId ?? state.groups[0]?.id ?? '';
}

function openLinkDialog({ groupId, item, tab = 'link' }) {
  editingId = item?.id ?? null;
  editingFavicon = undefined;
  const isEdit = !!item;
  const hasBookmarks = !!globalThis.chrome?.bookmarks;
  const hasTabs = !!globalThis.chrome?.tabs?.query;
  $('#link-dialog-title').textContent = isEdit ? t('dialog.link.editTitle') : t('dialog.link.addTitle');
  els.tabs.hidden = isEdit || (!hasBookmarks && !hasTabs);
  $('[data-tab="bookmarks"]', els.tabs).hidden = !hasBookmarks;
  $('[data-tab="tabs"]', els.tabs).hidden = !hasTabs;
  els.editActions.hidden = !isEdit;
  els.iconPicker.hidden = !isEdit;
  els.iconSearch.value = '';
  els.inputUrl.value = item?.url ?? '';
  els.inputTitle.value = item?.title ?? '';
  els.urlError.hidden = true;
  fillGroupSelect(isEdit ? findGroupOfItem(item.id).id : groupId);
  setTab(isEdit || (!hasBookmarks && !hasTabs) ? 'link' : tab);
  selectedBookmarks.clear();
  selectedTabs.clear();
  if (bookmarkItems) renderBookmarkList();
  els.dialogLink.showModal();
  if (tab === 'bookmarks' && !isEdit) els.bookmarkFolder.focus();
  else if (tab === 'tabs' && !isEdit) els.tabSearch.focus();
  else els.inputUrl.focus();
  updatePreview(item?.favicon ?? null);
  if (isEdit) {
    loadChromeIcons(item.url);
    $('#fa-search').value = '';
    renderFaGrid();
  }
}

els.formLink.addEventListener('submit', (event) => {
  event.preventDefault();
  const targetGroup = findGroup(els.selectGroup.value) ?? state.groups[0];
  if (!targetGroup) return;

  if (getActiveTab() === 'bookmarks') {
    addSelectedBookmarks(targetGroup);
    return;
  }
  if (getActiveTab() === 'tabs') {
    addSelectedTabs(targetGroup);
    return;
  }

  const raw = els.inputUrl.value.trim();
  if (!raw) {
    els.urlError.hidden = false;
    els.inputUrl.focus();
    return;
  }
  let url = normalizeUrl(raw);
  if (!url) {
    els.urlError.hidden = false;
    if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(raw)) {
      els.inputUrl.focus();
      return;
    }
    url = `https://${raw}`;
  }
  const title = els.inputTitle.value.trim() || hostOf(url);

  if (editingId) {
    const item = findItem(editingId);
    const urlChanged = item.url !== url;
    const nextFavicon = editingFavicon !== undefined ? editingFavicon : urlChanged ? null : item.favicon;
    Object.assign(item, { url, title, favicon: nextFavicon });
    if (editingFavicon !== undefined) item.weak = false;
    const currentGroup = findGroupOfItem(item.id);
    if (currentGroup !== targetGroup) {
      currentGroup.items.splice(currentGroup.items.indexOf(item), 1);
      targetGroup.items.push(item);
    }
    if (urlChanged && editingFavicon === undefined) resolveItem(item);
  } else {
    const item = { id: uid(), url, title, favicon: null };
    targetGroup.items.push(item);
    resolveItem(item);
  }

  els.dialogLink.close();
  render();
  persist();
});

$('#btn-refresh-icon').addEventListener('click', () => {
  const item = findItem(editingId);
  if (!item) return;
  editingFavicon = undefined;
  for (const child of els.iconGrid.children) child.classList.remove('is-selected');
  item.favicon = null;
  resolveItem(item);
  updatePreview();
});

$('#btn-delete').addEventListener('click', () => {
  const group = findGroupOfItem(editingId);
  if (group) group.items = group.items.filter((item) => item.id !== editingId);
  els.dialogLink.close();
  render();
  persist();
});

els.inputUrl.addEventListener('input', () => {
  els.urlError.hidden = true;
  clearTimeout(previewTimer);
  previewTimer = setTimeout(updatePreview, 400);
});

function updatePreview(customFavicon = null) {
  const url = normalizeUrl(els.inputUrl.value);
  const img = $('img', els.previewIcon);
  const letter = $('.row__letter', els.previewIcon);
  if (!url) {
    img.removeAttribute('src');
    els.previewIcon.classList.remove('has-img');
    els.inputTitle.placeholder = t('field.title.placeholder');
    els.previewHint.textContent = t('preview.hint');
    return;
  }
  const host = hostOf(url);
  const src = customFavicon || (editingFavicon !== undefined ? editingFavicon : faviconUrl(url, state.settings.faviconSource));
  img.onload = () => els.previewIcon.classList.add('has-img');
  img.onerror = () => els.previewIcon.classList.remove('has-img');
  if (src) img.src = src;
  else {
    img.removeAttribute('src');
    els.previewIcon.classList.remove('has-img');
  }
  letter.textContent = host[0].toUpperCase();
  letter.style.setProperty('--hue', hueOf(url));
  els.inputTitle.placeholder = host;
  els.previewHint.textContent = host;
}

function imgToDataUrl(img) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 32;
    canvas.height = img.naturalHeight || 32;
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } catch {
    return img.src;
  }
}

async function loadChromeIcons(targetUrl) {
  const targetHost = hostOf(targetUrl);
  const seenHosts = new Set();
  const seenSrc = new Set();
  const list = [];

  const push = (url, src) => {
    if (!src || seenSrc.has(src)) return;
    const host = hostOf(url) || '';
    if (host && seenHosts.has(`${host}|${src}`)) return;
    seenSrc.add(src);
    if (host) seenHosts.add(`${host}|${src}`);
    list.push({ host, url, src });
  };

  for (const group of state.groups) {
    for (const item of group.items) {
      if (item.favicon) push(item.url, item.favicon);
    }
  }

  if (globalThis.chrome?.tabs?.query) {
    try {
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (tab.url && tab.favIconUrl) push(tab.url, tab.favIconUrl);
      }
    } catch {}
  }

  if (globalThis.chrome?.history?.search) {
    try {
      const history = await chrome.history.search({ text: '', maxResults: 150 });
      for (const entry of history) {
        if (entry.url) push(entry.url, faviconUrl(entry.url, 'chrome'));
      }
    } catch {}
  }

  if (globalThis.chrome?.bookmarks?.getTree) {
    try {
      const walk = (nodes) => {
        for (const node of nodes) {
          if (node.url) push(node.url, faviconUrl(node.url, 'chrome'));
          if (node.children) walk(node.children);
        }
      };
      walk(await chrome.bookmarks.getTree());
    } catch {}
  }

  list.sort((a, b) => (b.host === targetHost ? 1 : 0) - (a.host === targetHost ? 1 : 0));
  iconCandidates = list;
  renderIconGrid();
}

function renderIconGrid() {
  const query = els.iconSearch.value.trim().toLowerCase();
  const items = iconCandidates.filter(
    (entry) => !query || `${entry.host} ${entry.url}`.toLowerCase().includes(query),
  );
  const fragment = document.createDocumentFragment();
  for (const entry of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `icon-choice${editingFavicon === entry.src ? ' is-selected' : ''}`;
    btn.title = entry.host || entry.url;
    const img = document.createElement('img');
    img.src = entry.src;
    img.alt = entry.host;
    img.loading = 'lazy';
    img.onerror = () => btn.remove();
    btn.addEventListener('click', () => {
      const saved = imgToDataUrl(img);
      editingFavicon = saved;
      for (const child of els.iconGrid.children) child.classList.remove('is-selected');
      btn.classList.add('is-selected');
      updatePreview(saved);
    });
    btn.append(img);
    fragment.append(btn);
  }
  els.iconGrid.replaceChildren(fragment);
}



els.iconSearch.addEventListener('input', renderIconGrid);

/* Font Awesome icons */

let faData = null;
let faTimer;
const FA_LIMIT = 150;

async function renderFaGrid() {
  faData ??= (await import('./fa-icons.js')).default;
  const query = $('#fa-search').value.trim().toLowerCase();
  const color = $('#fa-color').value;
  const grid = $('#fa-grid');
  const fragment = document.createDocumentFragment();
  let count = 0;
  for (const [style, icons] of Object.entries(faData)) {
    for (const name in icons) {
      if (query && !name.includes(query)) continue;
      if (count++ >= FA_LIMIT) break;
      const [width, path] = icons[name];
      const src = `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 512" width="${Math.round((width / 512) * 64)}" height="64"><path fill="${color}" d="${path}"/></svg>`,
      )}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `icon-choice${editingFavicon === src ? ' is-selected' : ''}`;
      btn.title = name;
      const img = document.createElement('img');
      img.src = src;
      img.alt = name;
      btn.addEventListener('click', () => {
        editingFavicon = src;
        for (const child of els.iconGrid.children) child.classList.remove('is-selected');
        for (const child of grid.children) child.classList.remove('is-selected');
        btn.classList.add('is-selected');
        updatePreview(src);
      });
      btn.append(img);
      fragment.append(btn);
    }
  }
  grid.replaceChildren(fragment);
}

const scheduleFaGrid = () => {
  clearTimeout(faTimer);
  faTimer = setTimeout(renderFaGrid, 150);
};
$('#fa-search').addEventListener('input', scheduleFaGrid);
$('#fa-color').addEventListener('input', scheduleFaGrid);

/* Bookmarks */

els.tabs.addEventListener('click', (event) => {
  const tab = event.target.closest('.tab');
  if (tab) setTab(tab.dataset.tab);
});

const getActiveTab = () => $('.tab.is-active', els.tabs)?.dataset.tab ?? 'link';

function setTab(name) {
  $$('.tab', els.tabs).forEach((tab) => tab.classList.toggle('is-active', tab.dataset.tab === name));
  $$('.pane').forEach((pane) => (pane.hidden = pane.dataset.pane !== name));
  if (name === 'bookmarks') {
    els.btnSave.textContent = t('action.addCount', { count: selectedBookmarks.size });
    els.btnSave.disabled = selectedBookmarks.size === 0;
    loadBookmarks();
  } else if (name === 'tabs') {
    els.btnSave.textContent = t('action.addCount', { count: selectedTabs.size });
    els.btnSave.disabled = selectedTabs.size === 0;
    loadOpenTabs();
  } else {
    els.btnSave.textContent = editingId ? t('action.save') : t('action.add');
    els.btnSave.disabled = false;
  }
}

async function loadBookmarks() {
  if (bookmarkItems || !globalThis.chrome?.bookmarks) return;
  const items = [];
  const folders = [];
  const folderCounts = new Map();

  const walk = (nodes, path, ancestorIds, parentId = null) => {
    for (const node of nodes) {
      if (node.url) {
        for (const fid of ancestorIds) {
          folderCounts.set(fid, (folderCounts.get(fid) || 0) + 1);
        }
        items.push({
          id: node.id,
          url: node.url,
          title: node.title || hostOf(node.url),
          path: path.join(' › '),
          parentId,
          ancestorIds: new Set(ancestorIds),
        });
      } else if (node.children) {
        const nextPath = node.title ? [...path, node.title] : path;
        const nextAncestors = node.title ? [...ancestorIds, node.id] : ancestorIds;
        if (node.title) {
          folders.push({
            id: node.id,
            label: nextPath.join(' › '),
            isBar: node.folderType === 'bookmarks-bar' || node.id === '1',
          });
        }
        walk(node.children, nextPath, nextAncestors, node.id);
      }
    }
  };
  walk(await chrome.bookmarks.getTree(), [], []);
  bookmarkItems = items;
  bookmarkFolders = folders
    .map((folder) => ({ ...folder, count: folderCounts.get(folder.id) || 0 }))
    .filter((folder) => folder.count > 0);
  renderBookmarkFolders();
  renderBookmarkList();
}

function renderBookmarkFolders() {
  const fragment = document.createDocumentFragment();
  const all = document.createElement('option');
  all.value = '';
  all.textContent = t('bookmarks.allFolders', { count: bookmarkItems?.length || 0 });
  fragment.append(all);

  const bar = bookmarkFolders.find((folder) => folder.isBar);
  if (bar) {
    const directCount = (bookmarkItems || []).filter((item) => item.parentId === bar.id).length;
    if (directCount > 0) {
      const barDirect = document.createElement('option');
      barDirect.value = `direct:${bar.id}`;
      barDirect.textContent = t('bookmarks.barOnly', { label: bar.label, count: directCount });
      fragment.append(barDirect);
    }
  }

  for (const folder of bookmarkFolders) {
    const option = document.createElement('option');
    option.value = folder.id;
    option.textContent = `${folder.label} (${folder.count})`;
    fragment.append(option);
  }
  els.bookmarkFolder.replaceChildren(fragment);
}

function renderBookmarkList() {
  const folderId = els.bookmarkFolder.value;
  const directParentId = folderId.startsWith('direct:') ? folderId.slice(7) : null;
  const query = els.bookmarkSearch.value.trim().toLowerCase();
  const existing = new Set(state.groups.flatMap((group) => group.items.map((item) => item.url)));
  const items = (bookmarkItems || []).filter((item) => {
    if (directParentId) {
      if (item.parentId !== directParentId) return false;
    } else if (folderId && !item.ancestorIds.has(folderId)) {
      return false;
    }
    if (query && !`${item.title} ${item.url} ${item.path}`.toLowerCase().includes(query)) return false;
    return true;
  });

  const fragment = document.createDocumentFragment();
  for (const item of items) {
    const added = existing.has(item.url);
    const label = document.createElement('label');
    label.className = `bookmark${added ? ' is-added' : selectedBookmarks.has(item.id) ? ' is-selected' : ''}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = item.id;
    checkbox.checked = added || selectedBookmarks.has(item.id);
    checkbox.disabled = added;
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) selectedBookmarks.add(item.id);
      else selectedBookmarks.delete(item.id);
      label.classList.toggle('is-selected', checkbox.checked);
      updateBookmarkCount();
    });

    const img = new Image(20, 20);
    img.className = 'bookmark__img';
    img.alt = '';
    img.loading = 'lazy';
    img.onerror = () => img.remove();
    img.src = faviconUrl(item.url, state.settings.faviconSource) ?? '';

    const text = document.createElement('span');
    text.className = 'bookmark__text';
    const title = document.createElement('span');
    title.className = 'bookmark__title';
    title.textContent = item.title;
    const path = document.createElement('span');
    path.className = 'bookmark__path';
    path.textContent = item.path || t('bookmarks.root');
    text.append(title, path);

    label.append(checkbox, img, text);
    fragment.append(label);
  }
  els.bookmarkList.replaceChildren(fragment);
  els.bookmarkEmpty.hidden = items.length > 0;
  updateBookmarkCount();
}

els.bookmarkFolder.addEventListener('change', renderBookmarkList);
els.bookmarkSearch.addEventListener('input', renderBookmarkList);

els.btnSelectAll.addEventListener('click', () => {
  const boxes = $$('input:not(:disabled)', els.bookmarkList);
  const check = !boxes.every((box) => box.checked);
  for (const box of boxes) {
    box.checked = check;
    box.dispatchEvent(new Event('change'));
  }
});

function updateBookmarkCount() {
  if (getActiveTab() !== 'bookmarks') return;
  els.btnSave.textContent = t('action.addCount', { count: selectedBookmarks.size });
  els.btnSave.disabled = selectedBookmarks.size === 0;
  syncSelectAllBtn(els.btnSelectAll, els.bookmarkList);
}

function syncSelectAllBtn(btn, list) {
  const boxes = $$('input:not(:disabled)', list);
  btn.textContent = t(boxes.length && boxes.every((box) => box.checked) ? 'select.none' : 'select.all');
}

function addSelectedBookmarks(targetGroup) {
  const existing = new Set(state.groups.flatMap((group) => group.items.map((item) => item.url)));
  const added = [];
  for (const item of bookmarkItems || []) {
    if (!selectedBookmarks.has(item.id) || existing.has(item.url)) continue;
    const entry = { id: uid(), url: item.url, title: item.title, favicon: null };
    targetGroup.items.push(entry);
    added.push(entry);
  }
  selectedBookmarks.clear();
  els.dialogLink.close();
  render();
  persist();
  if (added.length) resolvePending();
}

/* Open tabs */

async function loadOpenTabs() {
  if (!globalThis.chrome?.tabs?.query) return;
  const tabs = await chrome.tabs.query({});
  const seen = new Set();
  openTabItems = [];
  for (const tab of tabs) {
    if (!tab.url || !/^https?:/i.test(tab.url) || seen.has(tab.url)) continue;
    seen.add(tab.url);
    openTabItems.push({
      id: String(tab.id),
      url: tab.url,
      title: tab.title || hostOf(tab.url),
      host: hostOf(tab.url),
      favicon: tab.favIconUrl || null,
    });
  }
  renderOpenTabList();
}

function renderOpenTabList() {
  const query = els.tabSearch.value.trim().toLowerCase();
  const existing = new Set(state.groups.flatMap((group) => group.items.map((item) => item.url)));
  const items = openTabItems.filter(
    (item) => !query || `${item.title} ${item.url}`.toLowerCase().includes(query),
  );

  const fragment = document.createDocumentFragment();
  for (const item of items) {
    const added = existing.has(item.url);
    const label = document.createElement('label');
    label.className = `bookmark${added ? ' is-added' : selectedTabs.has(item.id) ? ' is-selected' : ''}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = item.id;
    checkbox.checked = added || selectedTabs.has(item.id);
    checkbox.disabled = added;
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) selectedTabs.add(item.id);
      else selectedTabs.delete(item.id);
      label.classList.toggle('is-selected', checkbox.checked);
      updateOpenTabCount();
    });

    const img = new Image(20, 20);
    img.className = 'bookmark__img';
    img.alt = '';
    img.loading = 'lazy';
    img.onerror = () => img.remove();
    img.src = item.favicon || faviconUrl(item.url, state.settings.faviconSource) || '';

    const text = document.createElement('span');
    text.className = 'bookmark__text';
    const title = document.createElement('span');
    title.className = 'bookmark__title';
    title.textContent = item.title;
    const path = document.createElement('span');
    path.className = 'bookmark__path';
    path.textContent = item.host;
    text.append(title, path);

    label.append(checkbox, img, text);
    fragment.append(label);
  }
  els.tabList.replaceChildren(fragment);
  els.tabEmpty.hidden = items.length > 0;
  updateOpenTabCount();
}

els.tabSearch.addEventListener('input', renderOpenTabList);

els.btnSelectAllTabs.addEventListener('click', () => {
  const boxes = $$('input:not(:disabled)', els.tabList);
  const check = !boxes.every((box) => box.checked);
  for (const box of boxes) {
    box.checked = check;
    box.dispatchEvent(new Event('change'));
  }
});

function updateOpenTabCount() {
  if (getActiveTab() !== 'tabs') return;
  els.btnSave.textContent = t('action.addCount', { count: selectedTabs.size });
  els.btnSave.disabled = selectedTabs.size === 0;
  syncSelectAllBtn(els.btnSelectAllTabs, els.tabList);
}

function addSelectedTabs(targetGroup) {
  const existing = new Set(state.groups.flatMap((group) => group.items.map((item) => item.url)));
  let needsResolve = false;
  for (const item of openTabItems) {
    if (!selectedTabs.has(item.id) || existing.has(item.url)) continue;
    const entry = { id: uid(), url: item.url, title: item.title, favicon: item.favicon };
    targetGroup.items.push(entry);
    needsResolve = true;
  }
  selectedTabs.clear();
  els.dialogLink.close();
  render();
  persist();
  if (needsResolve) resolvePending();
}

/* Group dialog */

els.formGroup.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = els.inputGroupName.value.trim();
  if (!name) {
    els.inputGroupName.focus();
    return;
  }
  const id = uid();
  state.groups.push({ id, name, color: newGroupColor, items: [] });
  const target =
    groupTarget !== null && state.columns[groupTarget] ? state.columns[groupTarget] : shortestColumn(state.columns);
  target.push(id);
  els.dialogGroup.close();
  render();
  persist();
});

/* Context menu */

function openMenu(anchor, context) {
  menuContext = context;
  const fragment = document.createDocumentFragment();
  if (context.type === 'block') {
    const group = findGroup(context.id);
    const colors = document.createElement('div');
    colors.className = 'menu__colors';
    renderColorSwatches(
      colors,
      group?.color || 'default',
      (colorId, done) => {
        if (!group) return;
        group.color = colorId;
        const block = blockEls.get(group.id);
        if (block) updateBlockEl(block, group);
        persist();
        if (done) closeMenu();
      },
      { live: true },
    );
    fragment.append(colors);
    const sep = document.createElement('div');
    sep.className = 'menu__sep';
    sep.setAttribute('role', 'separator');
    fragment.append(sep);
  }
  for (let item of MENU_ITEMS[context.type]) {
    if (item.action === 'fav-bg' && state.backdrop && state.backdropFavorites.includes(state.backdrop)) {
      item = { ...item, label: 'menu.page.unfavBg' };
    }
    if (item.danger) {
      const sep = document.createElement('div');
      sep.className = 'menu__sep';
      sep.setAttribute('role', 'separator');
      fragment.append(sep);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `menu__item${item.danger ? ' menu__item--danger' : ''}`;
    button.dataset.action = item.action;
    button.setAttribute('role', 'menuitem');
    button.innerHTML = ICONS[item.icon];
    button.append(` ${t(item.label)}`);
    fragment.append(button);
  }
  els.menu.replaceChildren(fragment);
  els.menu.hidden = false;

  const width = els.menu.offsetWidth;
  const height = els.menu.offsetHeight;
  const left = Math.max(8, Math.min((context.type === 'page' ? anchor.left : anchor.right - width), window.innerWidth - width - 8));
  const top =
    anchor.bottom + height + 8 > window.innerHeight
      ? Math.max(8, anchor.top - height - 4)
      : anchor.bottom + 4;
  els.menu.style.left = `${left}px`;
  els.menu.style.top = `${top}px`;
  els.menu.querySelector('.menu__item').focus();
}

function closeMenu() {
  els.menu.hidden = true;
  menuContext = null;
}

els.menu.addEventListener('click', (event) => {
  const button = event.target.closest('.menu__item');
  if (!button) return;
  const context = menuContext;
  closeMenu();
  if (!context) return;

  if (context.type === 'row') {
    const item = findItem(context.id);
    if (!item) return;
    switch (button.dataset.action) {
      case 'open':
        window.open(item.url, '_blank', 'noopener');
        break;
      case 'edit':
        openLinkDialog({ item });
        break;
      case 'refresh':
        item.favicon = null;
        resolveItem(item);
        break;
      case 'delete': {
        const group = findGroupOfItem(item.id);
        group.items = group.items.filter((entry) => entry !== item);
        render();
        persist();
        break;
      }
    }
    return;
  }

  if (context.type === 'page') {
    switch (button.dataset.action) {
      case 'add-group':
        openGroupDialog();
        break;
      case 'random-bg':
        refreshBackdrop();
        break;
      case 'fav-bg':
        els.btnBackdropFav.click();
        break;
    }
    return;
  }

  const group = findGroup(context.id);
  const block = blockEls.get(context.id);
  if (!group || !block) return;
  switch (button.dataset.action) {
    case 'import':
      openLinkDialog({ groupId: group.id, tab: 'bookmarks' });
      break;
    case 'rename':
      startRename(block);
      break;
    case 'delete':
      if (
        group.items.length &&
        !confirm(t('confirm.deleteGroup', { name: group.name, links: plural('plural.links', group.items.length) }))
      ) {
        return;
      }
      state.groups = state.groups.filter((entry) => entry !== group);
      render();
      persist();
      break;
  }
});

els.inner.addEventListener('contextmenu', (event) => {
  if (event.defaultPrevented) return;
  const row = event.target.closest('.row');
  if (row) {
    event.preventDefault();
    openMenu(
      { left: event.clientX, right: event.clientX, top: event.clientY, bottom: event.clientY },
      { type: 'row', id: row.dataset.id },
    );
    return;
  }
  const block = event.target.closest('.block');
  if (!block) return;
  event.preventDefault();
  openMenu(
    { left: event.clientX, right: event.clientX, top: event.clientY, bottom: event.clientY },
    { type: 'block', id: block.dataset.id },
  );
});

document.addEventListener('contextmenu', async (event) => {
  if (event.defaultPrevented) return;
  if (event.target.closest?.('input:not([type=color]), textarea, select, [contenteditable]')) return;
  event.preventDefault();
  await ensureBackdropLists();
  openMenu(
    { left: event.clientX, right: event.clientX, top: event.clientY, bottom: event.clientY },
    { type: 'page' },
  );
});

window.addEventListener('pointerdown', (event) => {
  if (!els.menu.hidden && !els.menu.contains(event.target)) closeMenu();
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !els.menu.hidden) closeMenu();
});
window.addEventListener('blur', () => {
  if (!document.activeElement?.classList.contains('swatch__input')) closeMenu();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') resolvePending();
});

/* Settings */

els.stepper.addEventListener('click', (event) => {
  const button = event.target.closest('[data-step]');
  if (button && !button.disabled) setColumnCount(state.columns.length + Number(button.dataset.step));
});

$('#form-settings').addEventListener('change', (event) => {
  if (event.target.name === 'theme') {
    state.settings.theme = event.target.value;
    applySettings();
    write({ settings: state.settings });
  }
});

els.faviconSource.addEventListener('change', () => {
  state.settings.faviconSource = els.faviconSource.value;
  write({ settings: state.settings });
  refreshAllFavicons();
});

/* Backup */

els.btnBackupExport.addEventListener('click', async () => {
  try {
    await exportBackup();
    showToast(t('toast.backupExported'));
  } catch {
    showToast(t('toast.backupFail'));
  }
});

els.btnBackupImport.addEventListener('click', () => els.inputBackupFile.click());
els.inputBackupFile.addEventListener('change', async () => {
  const file = els.inputBackupFile.files?.[0];
  els.inputBackupFile.value = '';
  if (!file) return;
  let parsed;
  try {
    parsed = await parseBackup(file);
  } catch {
    showToast(t('toast.backupInvalid'));
    return;
  }
  if (!confirm(t('confirm.importBackup'))) return;
  importing = true;
  await applyBackup(parsed);
  location.reload();
});
