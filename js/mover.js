/*
 * mover.js — "Move boxes" on every page (Dec 2026). A "Move boxes" button sits under each page's title; in move mode every box
 * gets a light top bar (grip, name, ← ↑ ↓ → arrows) and its insides switch off, so a box can be dragged anywhere:
 * up or down, into the other column, or out to full width. Mouse: drag anywhere on the box; touch: drag by the top bar
 * (so the page still scrolls). The arrows are the no-drag way. Esc, "Done moving" or leaving the page ends move mode.
 * Boxes are moved as they are (pages keep drawing into them by id), so nothing else has to change.
 * Saved in localStorage key lk.layout.v1 ({today: {...}, pages: {tasks: {zoneId: [ids…]}}}). Today has its own mover in today.js
 * (its boxes are redrawn each time) but shares this saved store.
 * Trash (Dec 21 2026): in move mode a trash can sits at the bottom of the screen; drop a box on it (or press the bin on its bar)
 * and the box is taken off the page. Nothing inside it is erased: "Bring back" chips under the buttons return it, and so does
 * "Reset layout". Removed boxes are saved in lk.layout.v1.gone ({money: ['mn-bills'], today: ['td-notes']}).
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const fresh = () => ({today: {}, pages: {}, gone: {}});
  const LAY = LK.store('lk.layout.v1', fresh);
  LAY.S.pages = LAY.S.pages || {}; LAY.S.today = LAY.S.today || {}; LAY.S.gone = LAY.S.gone || {};
  // ---- removed boxes, for every page (Today too) ----
  const goneOf = (key) => (LAY.S.gone[key] || []).slice();
  function setGone(key, id, on) {
    const g = new Set(LAY.S.gone[key] || []); if (on) g.add(id); else g.delete(id);
    if (g.size) LAY.S.gone[key] = [...g]; else delete LAY.S.gone[key];
    LAY.save();
  }
  const BIN = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
  // the "Bring back" row: one chip per removed box (attr = the click attribute the page listens for)
  function goneHTML(key, names, attr) {
    const g = goneOf(key).filter((id) => names[id]); if (!g.length) return '';
    return `<span class="mv-gone-t">Removed:</span>${g.map((id) => `<button type="button" class="mv-chip" ${attr}="back" data-id="${id}" aria-label="Bring back ${LK.esc(names[id])}">＋ ${LK.esc(names[id])}</button>`).join('')}`;
  }
  // ---- the trash can at the bottom of the screen (shown in move mode; a drop target for dragged boxes) ----
  let can = null;
  const trash = {
    show(on) {
      if (!can) { can = document.createElement('div'); can.className = 'mv-trash'; can.setAttribute('aria-hidden', 'true'); can.innerHTML = `${BIN.replace(/20/g, '28')}<span>Drop here to remove</span>`; document.body.appendChild(can); }
      can.classList.toggle('show', !!on); if (!on) can.classList.remove('hot');
    },
    // is the pointer over the can? (lights it up)
    over(x, y) {
      if (!can || !can.classList.contains('show')) return false;
      const r = can.getBoundingClientRect(), hit = x >= r.left - 16 && x <= r.right + 16 && y >= r.top - 16 && y <= r.bottom + 16;
      can.classList.toggle('hot', hit); return hit;
    }
  };

  // each page: its boxes (by element id) with the names shown on their bars, and things that keep their place in the order
  // but can't be moved themselves (the two-column grids, a row of links)
  const PAGES = {
    tasks: {page: 'tasks-page', boxes: {'pl-todo': 'To-do', 'pl-up': 'Coming up'}},
    planner: {page: 'planner-page', boxes: {'pl-week': 'Month', 'pl-sched': 'Schedule', 'pl-dayto': 'To-dos'}},
    work: {page: 'work-page', boxes: {'wk-todo': 'Work to-dos', 'wk-notes': 'Work notes'}},
    habits: {page: 'habits-page', boxes: {'rt-box': 'Daily list', 'rt-side': 'Counters'}},
    forge: {page: 'forge-page', boxes: {'fx-week': 'This week', 'fx-quest': 'Today’s workout', 'fx-rings': 'Week rings', 'fx-stats': 'Your numbers',
      'fx-record': 'Records', 'fx-list': 'Today’s session', 'fx-stretch': 'Stretch', 'fg-plan': 'Your plan & workouts', 'fg-runs': 'Run/walk build-up'}, fixed: ['fx-more']},
    meals: {page: 'meals-page', boxes: {'mp-totals': 'Day totals', 'mp-meals': 'Meals', 'mp-prep': 'Meal prep', 'mp-grocery': 'Grocery list', 'mp-foods': 'My foods'}},
    supps: {page: 'supps-page', boxes: {'sp-list': 'Today', 'sp-edit': 'Your supplements'}},
    money: {page: 'money-page', boxes: {'mn-sum': 'This month', 'mn-add': 'Add spending', 'mn-list': 'Spending list', 'mn-cats': 'Categories', 'mn-bills': 'Bills'}},
    goals: {page: 'goals-page', boxes: {'gl-journal': 'Journal', 'gl-past': 'Past entries', 'gl-goals': 'Goals'}},
    health: {page: 'health-page', boxes: {'hl-sync': 'Apple Health sync', 'hl-setup': 'Set up the sync', 'hl-tiles': 'Today’s numbers', 'hl-charts': 'Charts', 'hl-manual': 'Type it in'}},
    camp: {page: 'camp-page', boxes: {'cp-shine': 'Today’s goals', 'cp-sleep': 'Sleep', 'cp-water': 'Water', 'cp-week': 'Last 7 days', 'cp-goals': 'Goals'}}
  };
  const GRID = '.fx-grid, .hd-grid, .rt-wrap';
  let cur = null, drag = null; // cur = {key, cfg, page}

  // ---- zones: the page itself, and every column / grid that holds boxes ----
  function zonesOf(cfg, page) {
    const z = [];
    page.querySelectorAll(GRID).forEach((g, gi) => {
      const cols = [...g.children].filter((c) => c.classList.contains('fx-col'));
      g.dataset.mvz = `g${gi}`;
      if (cols.length) cols.forEach((c, ci) => { c.dataset.mvz = `g${gi}c${ci}`; z.push(c); });
      else z.push(g);
    });
    page.dataset.mvz = 'page'; z.push(page);
    return z;
  }
  const colsOf = (col) => [...col.parentElement.children].filter((c) => c.classList.contains('fx-col'));
  // true when a grid's columns are stacked one under the other (phones)
  const stacked = (col) => { const c = colsOf(col); return c.length > 1 && c[1].getBoundingClientRect().top >= c[0].getBoundingClientRect().bottom - 2; };
  const isGrid = (el) => el.matches && el.matches(GRID);
  // things in a zone that take part in the order: boxes, fixed things and (in the page itself) the grids
  const slots = (zone, cfg) => [...zone.children].filter((el) => !el.classList.contains('mv-gone')).filter((el) => cfg.boxes[el.id] || (cfg.fixed || []).includes(el.id) || (zone.dataset.mvz === 'page' && isGrid(el)) || el.classList.contains('mv-box'));
  const slotKey = (el) => (el.classList.contains('mv-box') ? el.dataset.mv : el.id || (isGrid(el) ? '@' + el.dataset.mvz : ''));

  function saved(key) { return LAY.S.pages[key] || null; }
  function save(key, page, cfg) {
    const out = {}; zonesOf(cfg, page).forEach((z) => { out[z.dataset.mvz] = slots(z, cfg).map(slotKey).filter(Boolean); });
    LAY.S.pages[key] = out; LAY.save();
  }
  // put the boxes back where they were saved (on load, and after a restore)
  function apply(key) {
    const cfg = PAGES[key], page = $(cfg.page), L = saved(key); if (!page || !L) return;
    const zones = Object.fromEntries(zonesOf(cfg, page).map((z) => [z.dataset.mvz, z]));
    const find = (k) => (k[0] === '@' ? page.querySelector(`[data-mvz="${k.slice(1)}"]`) : $(k));
    // grids first (they live in the page zone), then every zone in saved order
    for (const zid of Object.keys(L)) {
      const zone = zones[zid]; if (!zone) continue;
      const nodes = L[zid].map(find).filter((n) => n && n !== zone && !n.contains(zone));
      if (!nodes.length) continue;
      const first = slots(zone, cfg)[0];
      let ref = first ? first.previousElementSibling : null;
      // a zone's fixed lead-in (title, tools) stays on top: the saved order goes right after it
      while (ref && nodes.includes(ref)) ref = ref.previousElementSibling;
      nodes.forEach((n) => { if (ref) ref.after(n); else zone.prepend(n); ref = n; });
    }
  }
  function applyAll() {
    Object.keys(PAGES).forEach(apply);
    Object.entries(PAGES).forEach(([key, cfg]) => goneOf(key).forEach((id) => { const el = $(id); if (el && cfg.boxes[id]) el.classList.add('mv-gone'); }));
  }

  // ---- the toolbar under each page's title ----
  function tools(key) {
    const cfg = PAGES[key], page = $(cfg.page); if (!page || page.querySelector('.mv-tools')) return;
    const head = page.querySelector(':scope > .fx-head, :scope > .hd-top');
    const t = document.createElement('div'); t.className = 'td-tools mv-tools';
    t.innerHTML = `<p class="td-mvhint" hidden>Drag a box by its top bar to move it, or use the arrows. Your layout is saved on this device.</p>
      <button type="button" class="td-tool" data-mvact="reset" hidden>Reset layout</button>
      <button type="button" class="td-tool" data-mvact="toggle" aria-pressed="false">Move boxes</button>
      <p class="mv-gonelist" hidden></p>`;
    if (head) head.after(t); else page.prepend(t);
  }
  let live = null;
  const say = (text) => { if (!live) { live = document.createElement('p'); live.className = 'hd-sr'; live.setAttribute('aria-live', 'polite'); document.body.appendChild(live); } live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); };

  // ---- move mode on / off ----
  function bar(cfg, id) {
    return `<div class="mv-bar"><span class="mv-grip" aria-hidden="true">⠿</span><span class="mv-t">${LK.esc(cfg.boxes[id])}</span><span class="mv-arrows">
      <button type="button" class="mv-a" data-mvact="move" data-dir="left" aria-label="Move ${LK.esc(cfg.boxes[id])} left">←</button>
      <button type="button" class="mv-a" data-mvact="move" data-dir="up" aria-label="Move ${LK.esc(cfg.boxes[id])} up">↑</button>
      <button type="button" class="mv-a" data-mvact="move" data-dir="down" aria-label="Move ${LK.esc(cfg.boxes[id])} down">↓</button>
      <button type="button" class="mv-a" data-mvact="move" data-dir="right" aria-label="Move ${LK.esc(cfg.boxes[id])} right">→</button>
      <button type="button" class="mv-a mv-del" data-mvact="del" aria-label="Remove ${LK.esc(cfg.boxes[id])}">${BIN}</button></span></div>`;
  }
  function on(key) {
    const cfg = PAGES[key], page = $(cfg.page); if (!page) return;
    cur = {key, cfg, page};
    page.classList.add('mv-on');
    Object.keys(cfg.boxes).forEach((id) => {
      const el = $(id); if (!el || !page.contains(el) || el.classList.contains('mv-gone')) return;
      const w = document.createElement('div'); w.className = 'mv-box'; w.dataset.mv = id;
      el.before(w); w.innerHTML = bar(cfg, id); w.appendChild(el); el.inert = true;
    });
    zonesOf(cfg, page).forEach((z) => { if (z !== page) z.classList.add('mv-zone'); });
    trash.show(true); sync(); updArrows();
  }
  function off(silent) {
    if (!cur) return;
    const {page, key, cfg} = cur;
    page.querySelectorAll('.mv-box').forEach((w) => { const el = w.lastElementChild; if (el && cfg.boxes[el.id]) { el.inert = false; w.replaceWith(el); } else w.remove(); });
    page.querySelectorAll('.mv-zone').forEach((z) => z.classList.remove('mv-zone'));
    page.classList.remove('mv-on');
    cur = null; trash.show(false); sync(page);
    if (!silent) say('Layout saved.');
    return key;
  }
  function sync(page) {
    const p = page || (cur && cur.page); if (!p) return;
    const t = p.querySelector('.mv-tools'); if (!t) return;
    const m = !!cur && cur.page === p;
    const b = t.querySelector('[data-mvact="toggle"]'); b.setAttribute('aria-pressed', String(m)); b.textContent = m ? 'Done moving' : 'Move boxes';
    t.querySelector('[data-mvact="reset"]').hidden = !m; t.querySelector('.td-mvhint').hidden = !m;
    const key = Object.keys(PAGES).find((k) => PAGES[k].page === p.id), gl = t.querySelector('.mv-gonelist');
    gl.innerHTML = m ? goneHTML(key, PAGES[key].boxes, 'data-mvact') : ''; gl.hidden = !gl.innerHTML;
  }
  // take a box off the page (from the trash can or its bin button)
  function remove(w) {
    const id = w.dataset.mv, el = w.lastElementChild;
    el.inert = false; w.replaceWith(el); el.classList.add('mv-gone');
    setGone(cur.key, id, true); save(cur.key, cur.page, cur.cfg); sync(); updArrows();
    say(`${cur.cfg.boxes[id]} removed. Bring it back with the buttons at the top.`);
  }
  function back(id) {
    const el = $(id); if (!el || !cur) return;
    setGone(cur.key, id, false); el.classList.remove('mv-gone');
    const {key} = cur; off(true); on(key);
    const w = cur.page.querySelector(`.mv-box[data-mv="${id}"]`);
    if (w) { w.scrollIntoView({block: 'center', behavior: 'smooth'}); const b = w.querySelector('.mv-a:not([disabled]):not([hidden])'); if (b) b.focus(); }
    save(cur.key, cur.page, cur.cfg);
    say(`${cur.cfg.boxes[id]} is back.`);
  }
  // arrows that can't do anything right now are switched off
  function updArrows() {
    if (!cur) return;
    cur.page.querySelectorAll('.mv-box').forEach((w) => {
      const zone = w.parentElement, list = slots(zone, cur.cfg), i = list.indexOf(w);
      const inCol = zone.classList.contains('fx-col'), cols = inCol ? [...zone.parentElement.children].filter((c) => c.classList.contains('fx-col')) : [];
      const ci = cols.indexOf(zone);
      const side = inCol && cols.length > 1 && !stacked(zone);
      const can = {up: i > 0 || zone !== cur.page, down: i < list.length - 1 || zone !== cur.page, left: side && ci > 0, right: side && ci < cols.length - 1};
      w.querySelectorAll('.mv-a[data-dir]').forEach((a) => { const d = a.dataset.dir; a.disabled = !can[d]; a.hidden = (d === 'left' || d === 'right') && !side; });
    });
  }

  // ---- arrows: up/down within a column (and out of the grid at its ends), left/right between columns ----
  function moveBy(w, dir) {
    const page = cur.page, zone = w.parentElement, list = slots(zone, cur.cfg), i = list.indexOf(w);
    if (dir === 'up' || dir === 'down') {
      const nb = list[i + (dir === 'up' ? -1 : 1)];
      const cols = zone.classList.contains('fx-col') ? colsOf(zone) : [], ci = cols.indexOf(zone), next = cols[ci + (dir === 'up' ? -1 : 1)];
      if (nb) { if (dir === 'up') nb.before(w); else nb.after(w); }
      else if (next && stacked(zone)) { if (dir === 'up') next.appendChild(w); else next.prepend(w); } // phones: columns sit one under the other
      else if (zone !== page) { const g = zone.closest(GRID); if (dir === 'up') g.before(w); else g.after(w); } // out of the grid to full width
      else return;
    } else {
      const cols = [...zone.parentElement.children].filter((c) => c.classList.contains('fx-col'));
      const to = cols[cols.indexOf(zone) + (dir === 'left' ? -1 : 1)]; if (!to) return;
      const tl = slots(to, cur.cfg); const at = tl[Math.min(i, tl.length)];
      if (at) at.before(w); else to.appendChild(w);
    }
    done(w);
    const btn = w.querySelector(`[data-dir="${dir}"]:not([disabled])`) || w.querySelector('.mv-a:not([disabled]):not([hidden])'); if (btn) btn.focus();
  }
  function done(w) {
    save(cur.key, cur.page, cur.cfg); updArrows();
    const zone = w.parentElement, list = slots(zone, cur.cfg).filter((x) => x.classList.contains('mv-box')), i = list.indexOf(w);
    const where = zone === cur.page ? 'full width' : zone.classList.contains('fx-col') ? (stacked(zone) ? (zone.dataset.mvz.endsWith('c0') ? 'first group' : 'second group') : zone.dataset.mvz.endsWith('c0') ? 'left column' : 'right column') : 'side by side';
    say(`${cur.cfg.boxes[w.dataset.mv]} moved: ${where}, position ${i + 1}.`);
  }

  // ---- dragging ----
  function onDown(e) {
    if (!cur || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const w = e.target.closest('.mv-box'); if (!w || !cur.page.contains(w) || e.target.closest('.mv-a')) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.mv-bar')) return;
    e.preventDefault();
    const r = w.getBoundingClientRect(), ph = document.createElement('div');
    ph.className = 'mv-ph'; ph.style.height = r.height + 'px'; w.after(ph);
    drag = {w, ph, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, raf: 0};
    Object.assign(w.style, {width: r.width + 'px', left: r.left + 'px', top: r.top + 'px'}); w.classList.add('mv-drag');
    try { w.setPointerCapture(e.pointerId); } catch (err) {}
    w.addEventListener('pointermove', onMove); w.addEventListener('pointerup', onUp); w.addEventListener('pointercancel', onUp);
    drag.raf = requestAnimationFrame(autoScroll);
  }
  function place() {
    const {w, ph, x, y} = drag;
    w.style.left = (x - drag.dx) + 'px'; w.style.top = (y - drag.dy) + 'px';
    w.classList.toggle('mv-bin', trash.over(x, y)); if (w.classList.contains('mv-bin')) return;
    // the deepest zone under the pointer (a column wins over the page)
    const zones = zonesOf(cur.cfg, cur.page).filter((z) => z !== cur.page);
    let zone = zones.find((z) => { const r = z.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top - 10 && y <= r.bottom + 10; }) || cur.page;
    const list = slots(zone, cur.cfg).filter((s) => s !== w && s !== ph);
    const before = list.find((s) => { const r = s.getBoundingClientRect(); return y < r.top + r.height / 2; });
    if (before) { if (ph.nextElementSibling !== before) before.before(ph); }
    else { const last = list[list.length - 1]; if (last) { if (last.nextElementSibling !== ph) last.after(ph); } else if (zone.lastElementChild !== ph) zone.appendChild(ph); }
  }
  function onMove(e) { if (!drag) return; drag.x = e.clientX; drag.y = e.clientY; place(); }
  function autoScroll() {
    if (!drag) return;
    const top = 110, edge = 90, y = drag.y, h = window.innerHeight;
    const v = trash.over(drag.x, y) ? 0 : y < top ? -Math.min(18, (top - y) / 4) : y > h - edge ? Math.min(18, (y - (h - edge)) / 4) : 0;
    if (v) { window.scrollBy(0, v); place(); }
    drag.raf = requestAnimationFrame(autoScroll);
  }
  function onUp() {
    if (!drag) return;
    const {w, ph} = drag; cancelAnimationFrame(drag.raf);
    w.removeEventListener('pointermove', onMove); w.removeEventListener('pointerup', onUp); w.removeEventListener('pointercancel', onUp);
    const bin = trash.over(drag.x, drag.y);
    ph.replaceWith(w); w.classList.remove('mv-drag', 'mv-bin'); w.removeAttribute('style'); drag = null;
    if (bin) { remove(w); trash.over(-99, -99); } else done(w);
  }

  function onClick(e) {
    const b = e.target.closest('[data-mvact]'); if (!b) return;
    const page = b.closest('.lk-sub'), key = Object.keys(PAGES).find((k) => PAGES[k].page === (page && page.id)); if (!key) return;
    const a = b.dataset.mvact;
    if (a === 'toggle') { if (cur && cur.key === key) off(); else { off(true); on(key); } page.querySelector('[data-mvact="toggle"]').focus(); }
    else if (a === 'reset') { off(true); delete LAY.S.pages[key]; delete LAY.S.gone[key]; LAY.save(); location.reload(); }
    else if (a === 'move' && cur) moveBy(b.closest('.mv-box'), b.dataset.dir);
    else if (a === 'del' && cur) { const w = b.closest('.mv-box'), nx = w.nextElementSibling || w.previousElementSibling; remove(w); const f = (nx && nx.querySelector && nx.querySelector('.mv-a:not([disabled]):not([hidden])')) || page.querySelector('[data-mvact="toggle"]'); f.focus(); }
    else if (a === 'back' && cur) back(b.dataset.id);
  }

  function start() {
    // the original order, so "Reset layout" can bring it back: a reload simply skips the saved layout for that page
    Object.keys(PAGES).forEach(tools);
    applyAll();
    document.addEventListener('click', onClick);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur && !drag) { const p = cur.page; off(); const t = p.querySelector('[data-mvact="toggle"]'); if (t) t.focus(); } });
    window.addEventListener('lk:page', () => { if (cur) off(true); });
    window.addEventListener('resize', () => { if (cur) updArrows(); });
  }
  LK.mover = {store: LAY, pages: PAGES, apply: applyAll, trash, goneOf, setGone, goneHTML, BIN};
  LK.register('layout', LAY, fresh, () => { LAY.S.pages = LAY.S.pages || {}; LAY.S.today = LAY.S.today || {}; LAY.S.gone = LAY.S.gone || {}; location.reload(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
