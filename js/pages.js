/*
 * pages.js — switches the app's tabs from the address hash and runs the sidebar / phone menu.
 *   #today (or nothing) → Today · #planner · #health · #habits · #money · #goals · #notes · #settings (Backup)
 *   Workout: #journey (or #workout) → The Journey · #meals → The Cauldron · #forge → The Forge · #camp → The Camp
 *   The Journey's chart tabs (#weight, #steps, #calories, #macros, #training) also open The Journey.
 * Tells each page when it's shown with a "lk:page" event (detail = page name).
 */
(function () {
  const PAGES = {today: 'today-page', planner: 'planner-page', health: 'health-page', habits: 'habits-page', money: 'money-page',
    goals: 'goals-page', notes: 'notes-page', settings: 'settings-page', meals: 'meals-page', forge: 'forge-page', camp: 'camp-page'};
  const WORKOUT = ['journey', 'meals', 'forge', 'camp'];
  const JOURNEY = ['journey', 'workout', 'weight', 'steps', 'calories', 'macros', 'training', 'log', 'header', 'summit'];
  const TITLE = {today: 'Today', planner: 'Planner', health: 'Health', habits: 'Habits', money: 'Money', goals: 'Goals & journal', notes: 'Notes',
    settings: 'Backup & settings', journey: 'Workout · Progress', meals: 'Workout · Meals', forge: 'Workout · Training', camp: 'Workout · Sleep & water'};
  const BASE = document.title.replace(/^.*·\s*/, '') || 'Lighter';
  let current = null;
  const $ = (id) => document.getElementById(id);

  function nameFrom(hash) {
    const h = hash.replace(/^#/, '').split('?')[0];
    if (PAGES[h]) return h;
    if (JOURNEY.includes(h)) return 'journey';
    return 'today';
  }
  function route() {
    const wrap = document.querySelector('.hd-wrap'); if (!wrap) return;
    const name = nameFrom(location.hash);
    Object.entries(PAGES).forEach(([n, id]) => { const el = $(id); if (el) { el.hidden = n !== name; el.classList.toggle('active', n === name); } });
    wrap.classList.toggle('show-sub', name !== 'journey');
    wrap.classList.toggle('in-workout', WORKOUT.includes(name));
    document.querySelectorAll('.hd-nav a').forEach((a) => { if (a.dataset.page === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const navKey = WORKOUT.includes(name) ? 'workout' : name;
    document.querySelectorAll('[data-nav]').forEach((a) => { if (a.dataset.nav === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const t = $('ap-title'); if (t) t.textContent = TITLE[name] || 'Today';
    document.title = (TITLE[name] || 'Today') + ' · ' + BASE;
    closeMenu(false);
    const was = current; current = name;
    window.dispatchEvent(new CustomEvent('lk:page', {detail: name}));
    if (was !== null && was !== name) {
      window.scrollTo(0, 0);
      if (name === 'journey' && window.dash) dash.refresh();
      // after picking a tab from the menu, move keyboard / screen reader focus to the page itself
      const m = $('main'); if (m && document.activeElement && document.activeElement.closest && document.activeElement.closest('.ap-side, .ap-bar')) m.focus({preventScroll: true});
    }
  }

  // ---- phone menu ----
  let opener = null;
  function openMenu(btn) {
    const side = $('ap-side'), scrim = $('ap-scrim'); if (!side) return;
    opener = btn || null;
    side.classList.add('open'); if (scrim) scrim.hidden = false;
    document.documentElement.classList.add('ap-lock');
    ['ap-menu', 'ap-more'].forEach((id) => { const b = $(id); if (b) b.setAttribute('aria-expanded', 'true'); });
    const first = side.querySelector('.ap-close') || side.querySelector('a'); if (first) setTimeout(() => first.focus(), 30);
  }
  function closeMenu(restore) {
    const side = $('ap-side'), scrim = $('ap-scrim'); if (!side || !side.classList.contains('open')) return;
    side.classList.remove('open'); if (scrim) scrim.hidden = true;
    document.documentElement.classList.remove('ap-lock');
    ['ap-menu', 'ap-more'].forEach((id) => { const b = $(id); if (b) b.setAttribute('aria-expanded', 'false'); });
    if (restore !== false && opener) opener.focus();
    opener = null;
  }
  const isDrawer = () => window.matchMedia('(max-width:860px)').matches;
  function start() {
    ['ap-menu', 'ap-more'].forEach((id) => { const b = $(id); if (b) b.addEventListener('click', () => openMenu(b)); });
    const c = $('ap-close'); if (c) c.addEventListener('click', () => closeMenu());
    const s = $('ap-scrim'); if (s) s.addEventListener('click', () => closeMenu());
    // tapping the tab you're already on still closes the menu
    const side = $('ap-side'); if (side) side.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(false); });
    document.addEventListener('keydown', (e) => {
      const sd = $('ap-side'); if (!sd || !sd.classList.contains('open') || !isDrawer()) return;
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
      if (e.key !== 'Tab') return; // keep keyboard focus inside the open menu
      const f = [...sd.querySelectorAll('a, button')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    window.addEventListener('resize', () => { if (!isDrawer()) closeMenu(false); });
    route();
  }
  window.addEventListener('hashchange', route);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
