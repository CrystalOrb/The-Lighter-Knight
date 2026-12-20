/*
 * pages.js — switches between the app's pages from the address hash:
 *   #meals → The Cauldron · #forge → The Forge · #camp → The Camp · anything else → The Journey.
 * Tells each page when it's shown with a "lk:page" event (detail = page name).
 */
(function () {
  const PAGES = {meals: 'meals-page', forge: 'forge-page', camp: 'camp-page'};
  let current = null;
  function route() {
    const wrap = document.querySelector('.hd-wrap'); if (!wrap) return;
    const h = location.hash.slice(1);
    const name = PAGES[h] ? h : 'journey';
    Object.entries(PAGES).forEach(([n, id]) => { const el = document.getElementById(id); if (el) { el.hidden = n !== name; el.classList.toggle('active', n === name); } });
    wrap.classList.toggle('show-sub', name !== 'journey');
    document.querySelectorAll('.hd-nav a').forEach((a) => { if (a.dataset.page === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const was = current; current = name;
    window.dispatchEvent(new CustomEvent('lk:page', {detail: name}));
    if (was !== null && was !== name) { window.scrollTo(0, 0); if (name === 'journey' && window.dash) dash.refresh(); }
  }
  window.addEventListener('hashchange', route);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route); else route();
})();
