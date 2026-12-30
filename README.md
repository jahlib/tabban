<p align="center">
  <img src="https://img.shields.io/badge/English-current-lightgrey?style=for-the-badge" alt="English (current)">
  <a href="docs/README.RU.md"><img src="https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-switch-blue?style=for-the-badge" alt="Русский"></a>
</p>

# Tabban

A Chrome new-tab replacement that turns your bookmarks into a smooth Kanban-style dashboard.

![Tabban, light theme](docs/screenshots/board-light.png)

## Features

- **Kanban layout** – columns hold tiles; each tile is a bookmark list that grows with its content. Drag tiles between columns and reorder them within a column; drag links between tiles.
- **Resizable & collapsible tiles** – drag the bottom edge to set a height (the list then scrolls inside), collapse/expand from the header. Size and state are remembered.
- **Open all** – open every link of a tile at once, grouped into a named Chrome tab group.
- **Add links your way** – by URL, from your Chrome bookmarks (whole folders or the bookmarks bar), or from currently open tabs.
- **Site icons that stick** – favicons are fetched once, stored permanently with the link, and never re-fetched unless you ask. Pick an icon manually from icons Chrome already knows (tabs, history, bookmarks) or from the built-in Font Awesome set.
- **Adaptive colors** – tile colors adapt to the background behind them, or choose any custom HEX color. Light, dark and system themes.
- **Backgrounds** – random photos (Picsum, Getwall or Unsplash, with bundled offline images as fallbacks), your own uploads, favorites and history. The background is in place on the first frame, with no flashing.
- **Custom context menus** – right-click a tile for tile actions, or empty space to create a group, change the background or favorite it.
- **Backup & restore** – export everything (groups, links, icons, settings, backgrounds) to a single `.tabban` file and import it back on any browser.
- **Two languages** – English by default, Russian automatically when your browser/system language is Russian.
- **Private & local** – everything is stored in `chrome.storage.local`. No accounts, no analytics.

| Dark theme | Russian UI |
| --- | --- |
| ![Dark theme](docs/screenshots/board-dark.png) | ![Russian localization](docs/screenshots/russian.png) |

| Page menu | Tile menu |
| --- | --- |
| ![Page context menu](docs/screenshots/context-menu.png) | ![Tile context menu](docs/screenshots/tile-menu.png) |

| Add links | Background settings | Settings |
| --- | --- | --- |
| ![Add link dialog](docs/screenshots/add-link-dialog.png) | ![Background settings](docs/screenshots/backdrop-settings.png) | ![Settings](docs/screenshots/settings.png) |

## Installation

Requires Chrome (or a Chromium-based browser) 123 or newer.

### Option 1: ZIP from Releases (drag and drop)

1. Download the latest `.zip` from the [Releases](../../releases) page.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top-right toggle).
4. Drag the downloaded `.zip` file onto the `chrome://extensions` page and confirm.

If your browser does not accept the ZIP via drag and drop, unpack it into a folder and use Option 2, step 3 onward.

### Option 2: From source

1. Get the code, either:
   - **Recommended:** clone it into a permanent location (the extension runs directly from this folder, so don't put it in a temp or Downloads folder):
     ```bash
     git clone https://github.com/jahlib/tabban.git ~/tabban
     ```
   - or download the repository as a ZIP from GitHub (**Code → Download ZIP**) and unpack it somewhere permanent.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the cloned folder (the one that contains `manifest.json`).
4. Open a new tab.

**Updating (git clone method):** run `git pull` in the cloned folder, then click the reload icon on the Tabban card at `chrome://extensions`. Your data is kept. With the ZIP method, replace the folder contents and reload the extension.

## Permissions

| Permission | Why |
| --- | --- |
| `storage`, `unlimitedStorage` | Save your board, settings and cached backgrounds/icons locally. |
| `bookmarks` | Import links from Chrome bookmarks. |
| `tabs`, `tabGroups` | Add links from open tabs; open a tile as a Chrome tab group. |
| `history`, `favicon` | Find and pick site icons Chrome already knows. |
| Host access (`http://*/*`, `https://*/*`) | Download site icons (including local/private addresses) and background images so they can be stored offline. |

## Project structure

```
manifest.json      Extension manifest (MV3)
newtab.html        New tab page
css/               Styles
js/                App modules (app, dnd, storage, backdrop, favicon, i18n, service worker)
backgrounds/       Bundled offline fallback backgrounds
_locales/          Extension name/description (en, ru)
docs/screenshots/  README images
```

## Credits

- Icons: [Font Awesome Free](https://fontawesome.com) 6.5.2 (CC BY 4.0, see `js/fa-LICENSE.txt`).
- Photos: [Picsum Photos](https://picsum.photos), [Getwall](https://wall.zaz.lol) and [Unsplash](https://unsplash.com).
