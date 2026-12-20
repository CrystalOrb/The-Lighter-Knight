/*
 * pages.js — switches the app's tabs from the address hash and marks the current tab in the menu bar at the top.
 *   #today (or nothing) → Today (#habits opens Today at its Habits box) · #planner · #money · #settings (Backup)
 *   Menu tab "Goals & notes": #goals · #notes (sub-tabs)
 *   Menu tab "Workout & health": #journey (or #workout) → The Journey · #meals → The Cauldron · #forge → The Forge · #camp → The Camp · #health → Health
 *   The Journey's chart tabs (#weight, #steps, #calories, #macros, #training) also open The Journey.
 * Tells each page when it's shown with a "lk:page" event (detail = page name).
 */
(function () {
  const PAGES = {today: 'today-page', planner: 'planner-page', health: 'health-page', money: 'money-page',
    goals: 'goals-page', notes: 'notes-page', settings: 'settings-page', meals: 'meals-page', forge: 'forge-page', camp: 'camp-page'};
  const WORKOUT = ['journey', 'meals', 'forge', 'camp', 'health']; // one menu tab: Workout & health
  const GN = ['goals', 'notes']; // one menu tab: Goals & notes
  const JOURNEY = ['journey', 'workout', 'weight', 'steps', 'calories', 'macros', 'training', 'log', 'header', 'summit'];
  const TITLE = {today: 'Today', planner: 'Planner', health: 'Workout · Health', money: 'Money', goals: 'Goals & journal', notes: 'Notes',
    settings: 'Backup & settings', journey: 'Workout · Progress', meals: 'Workout · Meals', forge: 'Workout · Training', camp: 'Workout · Sleep & water'};
  const BASE = document.title.replace(/^.*·\s*/, '') || 'Lighter';
  let current = null;
  const $ = (id) => document.getElementById(id);

  function nameFrom(hash) {
    const h = hash.replace(/^#/, '').split('?')[0];
    if (PAGES[h]) return h;
    if (JOURNEY.includes(h)) return 'journey';
    // the Habits tab became a box on Today
    return 'today';
  }
  function route() {
    const wrap = document.querySelector('.hd-wrap'); if (!wrap) return;
    const name = nameFrom(location.hash);
    Object.entries(PAGES).forEach(([n, id]) => { const el = $(id); if (el) { el.hidden = n !== name; el.classList.toggle('active', n === name); } });
    wrap.classList.toggle('show-sub', name !== 'journey');
    wrap.classList.toggle('in-workout', WORKOUT.includes(name));
    wrap.classList.toggle('in-gn', GN.includes(name));
    document.querySelectorAll('.hd-nav a').forEach((a) => { if (a.dataset.page === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const navKey = WORKOUT.includes(name) ? 'workout' : GN.includes(name) ? 'goals' : name;
    document.querySelectorAll('[data-nav]').forEach((a) => { if (a.dataset.nav === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const t = $('ap-title'); if (t) t.textContent = TITLE[name] || 'Today';
    document.title = (TITLE[name] || 'Today') + ' · ' + BASE;
    // tiny phones: the menu bar can scroll sideways, so keep the current tab in view
    const cur = document.querySelector('.ap-link[aria-current="page"]'), bar = $('ap-side');
    if (cur && bar && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2);
    const was = current; current = name;
    window.dispatchEvent(new CustomEvent('lk:page', {detail: name}));
    if (location.hash === '#habits') { const hb = $('hb-box'); if (hb) setTimeout(() => hb.scrollIntoView({block: 'start'}), 0); }
    if (was !== null && was !== name) {
      window.scrollTo(0, 0);
      if (name === 'journey' && window.dash) dash.refresh();
      // after picking a tab from the menu, move keyboard / screen reader focus to the page itself
      const m = $('main'); if (m && document.activeElement && document.activeElement.closest && document.activeElement.closest('.ap-side')) m.focus({preventScroll: true});
    }
  }

  function start() {
    route();
  }
  window.addEventListener('hashchange', route);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
