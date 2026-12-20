/*
 * pages.js — switches the app's tabs from the address hash and runs the pill menu.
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
      const m = $('main'); if (m && document.activeElement && document.activeElement.closest && document.activeElement.closest('.ap-side')) m.focus({preventScroll: true});
    }
  }

  // ---- the pill menu ----
  // Computers: the pill widens on mouse hover or keyboard focus (CSS only).
  // Phones/tablets (no hover): the "L" button at the top of the pill widens it to show the tab names.
  function openMenu() {
    const side = $('ap-side'), b = $('ap-menu'); if (!side) return;
    side.classList.add('open'); if (b) { b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-label', 'Hide tab names'); }
  }
  function closeMenu(restore) {
    const side = $('ap-side'), b = $('ap-menu'); if (!side || !side.classList.contains('open')) return;
    side.classList.remove('open'); if (b) { b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', 'Show tab names'); }
    if (restore !== false && b && side.contains(document.activeElement)) b.focus();
  }
  function start() {
    const b = $('ap-menu'), side = $('ap-side');
    if (b) b.addEventListener('click', () => { if (side.classList.contains('open')) closeMenu(); else openMenu(); });
    // tapping a tab (even the one you're on) folds the pill back
    if (side) side.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && side && side.classList.contains('open')) { e.preventDefault(); closeMenu(); } });
    // tapping anywhere outside the open pill folds it back
    document.addEventListener('pointerdown', (e) => { if (side && side.classList.contains('open') && !side.contains(e.target)) closeMenu(false); });
    route();
  }
  window.addEventListener('hashchange', route);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
