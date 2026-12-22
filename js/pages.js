/*
 * pages.js — switches the app's tabs from the address hash and marks the current tab in the menu bar at the top.
 * The menu has four tabs (plus Backup & settings), each with sub-tabs:
 *   Day:               #today (or nothing) · #tasks · #planner (Calendar) · #work
 *   Body:  #forge (Fitness) · #meals (Food) · #supps (Supplements)
 *                      also #journey (progress & weight charts, or #workout), #camp (sleep), #health (Apple Health) — shown under Fitness
 *   Trust:             #trust (weight lost, hourglass; Dec 22 2026)
 *   Money:             #money
 *   Goals & Notes:     #goals · #notes
 *   The Journey's chart tabs (#weight, #steps, #calories, #macros, #training) also open The Journey.
 * Tells each page when it's shown with a "lk:page" event (detail = page name).
 */
(function () {
  const PAGES = {today: 'today-page', tasks: 'tasks-page', planner: 'planner-page', work: 'work-page', supps: 'supps-page',
    money: 'money-page', goals: 'goals-page', notes: 'notes-page', settings: 'settings-page', meals: 'meals-page', forge: 'forge-page', camp: 'camp-page', trust: 'trust-page'};
  const DAY = ['today', 'tasks', 'planner', 'work'];
  const WORKOUT = ['forge', 'meals', 'supps', 'journey', 'camp'];
  const GN = ['goals', 'notes'];
  const SUB = {}; // pages without their own sub-tab light up Fitness (Progress & weight and Sleep & water got their own, Dec 21 2026)
  const JOURNEY = ['journey', 'workout', 'weight', 'steps', 'calories', 'macros', 'training', 'log', 'header', 'summit'];
  const TITLE = {today: 'Today', tasks: 'Tasks', planner: 'Calendar', work: 'Work', supps: 'Supplements', money: 'Money',
    goals: 'Goals & journal', notes: 'Notes', settings: 'Backup & settings', journey: 'Progress', meals: 'Food', forge: 'Fitness', camp: 'Sleep', trust: 'Trust'};
  const BASE = document.title.replace(/^.*·\s*/, '') || 'The Daily Crown';
  let current = null;
  const $ = (id) => document.getElementById(id);

  function nameFrom(hash) {
    const h = hash.replace(/^#/, '').split('?')[0];
    if (PAGES[h]) return h;
    if (JOURNEY.includes(h)) return 'journey';
    if (h === 'health') return 'forge'; // the Apple Health page (removed Dec 22 2026: the Shortcut sync was too many taps)
    if (h === 'habits') return 'today'; // the old Habits page (removed Dec 22 2026): its Daily list is on Today
    return 'today';
  }
  function route() {
    const wrap = document.querySelector('.hd-wrap'); if (!wrap) return;
    const name = nameFrom(location.hash);
    Object.entries(PAGES).forEach(([n, id]) => { const el = $(id); if (el) { el.hidden = n !== name; el.classList.toggle('active', n === name); } });
    wrap.classList.toggle('show-sub', name !== 'journey');
    wrap.classList.toggle('in-day', DAY.includes(name));
    wrap.classList.toggle('in-workout', WORKOUT.includes(name));
    wrap.classList.toggle('in-gn', GN.includes(name));
    const sub = SUB[name] || name;
    document.querySelectorAll('.hd-nav a').forEach((a) => { if (a.dataset.page === sub) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const navKey = DAY.includes(name) ? 'day' : WORKOUT.includes(name) ? 'workout' : GN.includes(name) ? 'goals' : name;
    document.querySelectorAll('[data-nav]').forEach((a) => { if (a.dataset.nav === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const t = $('ap-title'); if (t) t.textContent = TITLE[name] || 'Today';
    document.title = (TITLE[name] || 'Today') + ' · ' + BASE;
    slide(current !== null);
    // phones: the Body sub-tab bar scrolls sideways, so keep the current sub-tab in view
    document.querySelectorAll('.hd-nav').forEach((n) => { const c = n.querySelector('.hd-tab[aria-current="page"]'); if (c && n.scrollWidth > n.clientWidth + 2) n.scrollLeft = Math.max(0, c.offsetLeft - (n.clientWidth - c.offsetWidth) / 2); });
    // tiny phones: the menu bar can scroll sideways, so keep the current tab in view
    const cur = document.querySelector('.ap-link[aria-current="page"]'), bar = $('ap-side');
    if (cur && bar && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2);
    const was = current; current = name;
    window.dispatchEvent(new CustomEvent('lk:page', {detail: name}));
    if (was !== null && was !== name) {
      window.scrollTo(0, 0);
      if (name === 'journey' && window.dash) dash.refresh();
      // after picking a tab from the menu, move keyboard / screen reader focus to the page itself
      const m = $('main'); if (m && document.activeElement && document.activeElement.closest && document.activeElement.closest('.ap-side')) m.focus({preventScroll: true});
    }
  }

  // the highlight in the menu pill (bone) and in the sub-tab bars (grey) slides over to the tab you picked (Dec 21 2026).
  // A sub-tab bar that has only just appeared puts its highlight in place without sliding.
  function slideIn(bar, cur, anim) {
    let ind = bar.querySelector(':scope > .ap-ind');
    if (!ind) { ind = document.createElement('span'); ind.className = 'ap-ind'; ind.setAttribute('aria-hidden', 'true'); bar.prepend(ind); }
    if (!cur || !cur.offsetWidth) { ind.style.opacity = '0'; bar._shown = false; return; }
    const go = anim && bar._shown;
    if (!go) ind.classList.add('still');
    Object.assign(ind.style, {width: cur.offsetWidth + 'px', height: cur.offsetHeight + 'px', transform: `translate(${cur.offsetLeft}px, ${cur.offsetTop}px)`, opacity: '1'});
    if (!go) { void ind.offsetWidth; ind.classList.remove('still'); }
    bar._shown = true;
  }
  function slide(anim) {
    const side = $('ap-side'); if (side) slideIn(side, side.querySelector('.ap-link[aria-current="page"]'), anim);
    document.querySelectorAll('.hd-nav').forEach((n) => slideIn(n, n.offsetWidth ? n.querySelector('.hd-tab[aria-current="page"]') : null, anim));
  }
  function start() {
    route();
    // fonts and screen size change the tabs' widths: put the highlight back under the current tab without sliding
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => slide(false));
    window.addEventListener('resize', () => slide(false));
  }
  window.addEventListener('hashchange', route);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
