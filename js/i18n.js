import { DICT } from './i18n-dict.js';

export const lang = (globalThis.chrome?.i18n?.getUILanguage?.() || navigator.language || 'en')
  .toLowerCase()
  .startsWith('ru')
  ? 'ru'
  : 'en';

const lookup = (key) => DICT[lang]?.[key] ?? DICT.en[key];

const interpolate = (text, params) =>
  params ? text.replace(/\{(\w+)\}/g, (match, name) => params[name] ?? match) : text;

export function t(key, params) {
  const value = lookup(key);
  if (value == null) return key;
  if (typeof value !== 'string') return key;
  return interpolate(value, params);
}

export function plural(key, count) {
  const forms = lookup(key);
  if (!forms || typeof forms === 'string') return key;
  let form;
  if (lang === 'ru') {
    const n10 = count % 10;
    const n100 = count % 100;
    form =
      n10 === 1 && n100 !== 11
        ? 'one'
        : n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)
          ? 'few'
          : 'many';
  } else {
    form = count === 1 ? 'one' : 'other';
  }
  const text = forms[form] ?? forms.other ?? forms.many ?? forms.one;
  return text ? text.replace(/\{count\}/g, count) : key;
}

export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n);
  }
  for (const el of root.querySelectorAll('[data-i18n-placeholder]')) {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  }
  for (const el of root.querySelectorAll('[data-i18n-title]')) {
    el.title = t(el.dataset.i18nTitle);
  }
  for (const el of root.querySelectorAll('[data-i18n-aria-label]')) {
    el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel));
  }
  document.documentElement.lang = lang;
  const titleEl = root.querySelector('title[data-i18n]');
  if (titleEl) document.title = t(titleEl.dataset.i18n);
}
