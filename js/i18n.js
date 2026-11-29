(() => {
  'use strict';
  const scriptUrl = document.currentScript.src;
  const init = () => {
  const switcher = document.querySelector('.language-switch');
  if (!switcher) return;
  const localeBase = new URL('../locales/', scriptUrl);
  const storageKey = 'uxuimar:language';
  const buttons = Array.from(switcher.querySelectorAll('[data-language]'));
  const status = document.getElementById('language-status');
  const cache = new Map();
  const valid = (value) => value === 'en' || value === 'es';
  let language = 'en';
  let dictionary = {};
  let request = 0;
  const bindings = [];
  for (const kind of ['text', 'leading', 'aria-label', 'alt', 'content']) {
    const attribute = kind === 'text' ? 'data-i18n' : `data-i18n-${kind}`;
    document.querySelectorAll(`[${attribute}]`).forEach((element) => {
      let node = null;
      if (kind === 'leading') node = Array.from(element.childNodes).find((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
      if (kind === 'leading' && !node) return;
      const original = kind === 'text' ? element.textContent : kind === 'leading' ? node.textContent : element.getAttribute(kind);
      bindings.push({ element, node, kind, key: element.getAttribute(attribute), original });
    });
  }
  const isCase = document.body.classList.contains('case-page');
  // Capture after case-study.js has built its galleries and contextual navigation.
  // Text nodes are updated in place, preserving icons, links, nested markup and listeners.
  const caseBindings = [];
  const normalize = (value) => value.replace(/\s+/g, ' ').trim();
  if (isCase) {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.parentElement || node.parentElement.closest('script,style,textarea,code,pre,.language-switch,[data-i18n]')) continue;
      if (normalize(node.textContent)) caseBindings.push({ node, original: node.textContent });
    }
    const title = document.querySelector('title');
    if (title?.firstChild) caseBindings.push({ node: title.firstChild, original: title.firstChild.textContent });
    document.querySelectorAll('[aria-label],[alt],[title],[aria-roledescription],meta[name="description"]').forEach((element) => {
      if (element.closest('.language-switch')) return;
      for (const attr of ['aria-label','alt','title','aria-roledescription','content']) {
        if (attr === 'content' && !element.matches('meta[name="description"]')) continue;
        const original = element.getAttribute(attr);
        if (original) caseBindings.push({ element, attr, original });
      }
    });
    caseBindings.push({ element: switcher, attr: 'aria-label', original: switcher.getAttribute('aria-label') });
  }
  const translateCase = (source, data) => {
    const map = data.caseText;
    if (!map) return source;
    const key = normalize(source);
    if (Object.prototype.hasOwnProperty.call(map, key)) return map[key];
    let match;
    if ((match = key.match(/^Screen (\d+)$/))) return `Pantalla ${match[1]}`;
    if ((match = key.match(/^Prototype — (.+)$/))) return `Prototype — ${translateCase(match[1], data)}`;
    if ((match = key.match(/^Enlarge prototype: (.+)$/))) return `Ampliar Prototype: ${translateCase(match[1], data)}`;
    if ((match = key.match(/^(\d+) of (\d+): (.+)$/))) return `${match[1]} de ${match[2]}: ${translateCase(match[3], data)}`;
    return key;
  };
  const t = (key, values = {}) => {
    const value = dictionary[key];
    return typeof value === 'string' ? value.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match) : undefined;
  };
  window.portfolioI18n = { t, get language() { return language; } };
  const load = async (lang) => {
    if (cache.has(lang)) return cache.get(lang);
    const response = await fetch(new URL(`${lang}.json`, localeBase));
    if (!response.ok) throw new Error(`Language ${lang}: ${response.status}`);
    const data = await response.json();
    if (!data || typeof data !== 'object' || (isCase && lang === 'es' && !data.caseText) || bindings.some(({key}) => typeof data[key] !== 'string')) throw new Error('Incomplete locale');
    cache.set(lang, data);
    return data;
  };
  const stored = () => { try { return localStorage.getItem(storageKey); } catch (_) { return null; } };
  const preferred = () => {
    const explicit = new URLSearchParams(location.search).get('lang');
    if (valid(explicit)) return explicit;
    const saved = stored();
    if (valid(saved)) return saved;
    return /^es(?:-|$)/i.test(navigator.language || '') ? 'es' : 'en';
  };
  const apply = (lang, data) => {
    dictionary = data;
    language = lang;
    bindings.forEach(({element, node, kind, key, original}) => {
      const value = data[key];
      if (kind === 'text' || kind === 'leading') {
        const preserved = original.match(/^\s*/)[0] + value + original.match(/\s*$/)[0];
        if (kind === 'leading') node.textContent = preserved;
        else element.textContent = preserved;
      } else element.setAttribute(kind, value);
    });
    if (isCase) {
      caseBindings.forEach(({node, element, attr, original}) => {
        const value = lang === 'en' ? original : translateCase(original, data);
        if (node) node.textContent = lang === 'en' ? original : original.match(/^\s*/)[0] + value + original.match(/\s*$/)[0];
        else element.setAttribute(attr, value);
      });
    }
    document.documentElement.lang = lang;
    // Carry the chosen language to other portfolio pages, including contextual
    // return links. Preserve query parameters, hash, external URLs and demos.
    document.querySelectorAll('a[href]').forEach((link) => {
      const href = link.getAttribute('href');
      if (!/^(?:index|Case-[^/?#]+)\.html(?:[?#]|$)/i.test(href)) return;
      const url = new URL(href, document.baseURI);
      url.searchParams.set('lang', lang);
      link.setAttribute('href', `${href.split(/[?#]/)[0]}${url.search}${url.hash}`);
    });
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.language === lang)));
    document.dispatchEvent(new CustomEvent('portfolio:languagechange', { detail: { language: lang } }));
  };
  const select = async (lang, userInitiated = false) => {
    if (!valid(lang)) return;
    const id = ++request;
    if (status) status.textContent = '';
    try {
      const data = await load(lang);
      if (id !== request) return;
      apply(lang, data);
      if (userInitiated || valid(new URLSearchParams(location.search).get('lang'))) {
        try { localStorage.setItem(storageKey, lang); } catch (_) {}
      }
      if (userInitiated) {
        try {
          const url = new URL(location.href);
          url.searchParams.set('lang', lang);
          history.replaceState(history.state, '', url.href);
        } catch (_) {}
      }
    } catch (error) {
      if (id !== request) return;
      console.warn('Portfolio language unavailable:', error);
      if (status) status.textContent = t('switch.error') || 'Language could not be loaded. Try again.';
    }
  };
  buttons.forEach((button) => button.addEventListener('click', () => select(button.dataset.language, true)));
  switcher.hidden = false;
  select(preferred());
  window.addEventListener('pageshow', (event) => { if (event.persisted) select(preferred()); });
  };
  if (document.body.classList.contains('case-page') && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else init();
})();
