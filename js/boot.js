(() => {
  const ALIVE_PREFIX = 'newstart:alive:';
  const ALIVE_TTL = 75000;
  const boot = { tabId: Math.random().toString(36).slice(2, 10), picked: false, othersAlive: false };
  window.__nsBoot = boot;

  try {
    const ls = localStorage;
    const now = Date.now();

    const theme = ls.getItem('newstart:theme');
    if (theme) document.documentElement.dataset.theme = theme;

    const stale = [];
    for (let i = 0; i < ls.length; i++) {
      const key = ls.key(i);
      if (!key || !key.startsWith(ALIVE_PREFIX)) continue;
      if (now - Number(ls.getItem(key)) < ALIVE_TTL) boot.othersAlive = true;
      else stale.push(key);
    }
    for (const key of stale) ls.removeItem(key);
    ls.setItem(ALIVE_PREFIX + boot.tabId, String(now));

    let src = ls.getItem('newstart:backdrop');
    if (!boot.othersAlive && ls.getItem('newstart:auto') === 'newtab') {
      const next = ls.getItem('newstart:next');
      if (next) {
        ls.setItem('newstart:backdrop', next);
        ls.removeItem('newstart:next');
        src = next;
        boot.picked = true;
      }
    }

    if (src) {
      const img = document.getElementById('backdrop-img');
      if (img) {
        img.decoding = 'sync';
        img.className = 'is-instant is-loaded';
        img.src = src;
      }
    }
  } catch {}
})();
