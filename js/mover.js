/*
 * mover.js — move, stretch and remove boxes on every page (Dec 2026).
 *
 * Each page's boxes sit on a "board": a grid of columns (Today 3, most pages 2, Habits 3; 1 on narrow screens).
 * Every box has a column (x), a width in columns (w) and, if stretched, a height. Boxes are stacked top to bottom in their
 * columns in board order; a wide box sits below the tallest of the columns it covers. Positions are worked out here
 * (absolute positioning), so boxes of any width and height fit together without gaps opening up inside a column.
 *
 * "Move boxes" (under each page's title) turns on move mode: each box gets a light top bar (grip, name, ← ↑ ↓ → arrows,
 * a red bin, "Fit" once stretched) and a stretch handle in its bottom-right corner; its insides switch off.
 *  - Drag a box anywhere (mouse: anywhere on it; touch: by the bar). Arrows: ↑/↓ swap with the box above/below, ←/→ change column.
 *  - Stretch: drag the corner handle; width snaps to whole columns, height is free (contents scroll inside a stretched box).
 *    The handle also takes arrow keys (←/→ narrower/wider, ↑/↓ shorter/taller). "Fit" puts the height back to automatic.
 *  - Trash: a "Drop here to remove" pill at the bottom of the screen; dropping a box there (or its bin button) takes it off the
 *    page. Nothing inside is erased: "Removed: ＋ Name" chips bring it back, and so does "Reset layout".
 *  - Esc, "Done moving" or leaving the page ends move mode. Moves are announced for screen readers.
 * Saved in localStorage key lk.layout.v1: grid[page][columns] = {order: [ids], box: {id: {x, w}}}, grid[page].h = {id: px},
 * gone[page] = [ids]. Today (today.js) redraws its boxes each time and uses a board too (LK.mover.board).
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => LK.esc(s);
  const fresh = () => ({today: {}, pages: {}, gone: {}, grid: {}, where: {}});
  const LAY = LK.store('lk.layout.v1', fresh);
  const norm = () => { ['today', 'pages', 'gone', 'grid', 'where'].forEach((k) => { LAY.S[k] = LAY.S[k] || {}; }); };
  norm();

  // ---- removed boxes ----
  const goneOf = (key) => (LAY.S.gone[key] || []).slice();
  function setGone(key, id, on) {
    const g = new Set(LAY.S.gone[key] || []); if (on) g.add(id); else g.delete(id);
    if (g.size) LAY.S.gone[key] = [...g]; else delete LAY.S.gone[key];
    LAY.save();
  }
  const BIN = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
  // the "Move boxes" switch is a small faint icon until you use it (asked Dec 21 2026: keep it discreet); the words show on hover
  const MOVE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></g></svg>';
  const GRIP = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path fill="currentColor" d="M14 6h-2v2h2zM14 10h-2v2h2zM10 10H8v2h2zM14 14h-2v2h2zM10 14H8v2h2zM6 14H4v2h2z" transform="translate(0 -2)"/></svg>';

  // ---- the trash can at the bottom of the screen ----
  let can = null;
  const trash = {
    show(on) {
      if (!can) { can = document.createElement('div'); can.className = 'mv-trash'; can.setAttribute('aria-hidden', 'true'); can.innerHTML = `${BIN.replace(/20/g, '28')}<span>Drop here to remove</span>`; document.body.appendChild(can); }
      can.classList.toggle('show', !!on); if (!on) can.classList.remove('hot');
    },
    over(x, y) {
      if (!can || !can.classList.contains('show')) return false;
      const r = can.getBoundingClientRect(), hit = x >= r.left - 16 && x <= r.right + 16 && y >= r.top - 16 && y <= r.bottom + 16;
      can.classList.toggle('hot', hit); return hit;
    }
  };

  let live = null;
  const say = (text) => { if (!live) { live = document.createElement('p'); live.className = 'hd-sr'; live.setAttribute('aria-live', 'polite'); document.body.appendChild(live); } live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); };

  const boards = {};
  let fwdT = 0;
  // ---- boxes on other tabs (Dec 22 2026): drag a box onto a tab or sub-tab to move it to that page ----
  // HOME[id] = the board (page) a box belongs to; NAMES[id] = its name; LAY.S.where[id] = the board it was moved to.
  const HOME = {}, NAMES = {};
  const nm = (id) => NAMES[id] || id;
  const dest = (id) => { const k = LAY.S.where[id]; return k && boards[k] && k !== HOME[id] ? k : HOME[id]; };
  const pageIdOf = (key) => (boards[key] && boards[key].o.page ? boards[key].o.page.id : '');
  // put every box on the board it belongs on now; returns the boards that changed
  function relocate() {
    const changed = new Set();
    document.querySelectorAll('.mv-box[data-mv]').forEach((w) => {
      const id = w.dataset.mv; if (!HOME[id]) return;
      if (!w.dataset.home) w.dataset.home = pageIdOf(HOME[id]);
      const T = boards[dest(id)];
      if (T && w.parentElement !== T.el) { const from = Object.values(boards).find((B) => B.el === w.parentElement); w._placed = false; w.style.top = ''; T.el.appendChild(w); changed.add(T); if (from) changed.add(from); }
      styleAway(w);
    });
    return changed;
  }
  // a box away from home takes its page's look along (the Food page's inputs and buttons, Fitness colours…)
  const LOOK = ['fx', 'mp-page', 't-calories', 't-macros'];
  function styleAway(w) {
    const home = $(w.dataset.home), away = !!home && !home.contains(w);
    (w._look || []).forEach((c) => w.classList.remove(c)); w._look = [];
    if (away) { w._look = LOOK.filter((c) => home.classList.contains(c) && !w.classList.contains(c)); w._look.forEach((c) => w.classList.add(c)); }
    w.classList.toggle('mv-away', away);
  }
  function placeAll() { relocate().forEach((B) => B.refresh()); }
  // is one of this page's boxes sitting on the page that's on screen?
  function visiting(pageId) {
    const key = Object.keys(boards).find((k) => pageIdOf(k) === pageId); if (!key) return false;
    return Object.keys(HOME).some((id) => HOME[id] === key && dest(id) !== key && boards[dest(id)].o.page && !boards[dest(id)].o.page.hidden);
  }
  // refresh every board that holds boxes from this page
  function refreshHome(key) { const pid = pageIdOf(key); placeAll(); Object.values(boards).forEach((B) => { if (B.key === key || B.el.querySelector(`:scope > [data-home="${pid}"]`)) B.refresh(); }); }
  const boardHolding = (w) => Object.values(boards).find((B) => w && B.el === w.parentElement);
  let active = null;   // the board in move mode
  let drag = null;     // a box being dragged or stretched

  // ======================= the board =======================
  // o: {key, el (the board element), tools (toolbar element), names {id: name}, fixed [ids], cols() → number of columns,
  //     defaults(n) → {order, box}, gap (px)}
  function Board(o) {
    const B = {o, key: o.key, el: o.el, moving: false};
    boards[o.key] = B;
    Object.keys(o.names).forEach((id) => { if (!HOME[id]) HOME[id] = o.key; NAMES[id] = o.names[id]; });
    const ids = () => Object.keys(HOME).filter((id) => dest(id) === o.key);
    o.el.classList.add('mv-board'); o.el.dataset.board = o.key;
    if (o.tools) o.tools.dataset.board = o.key;
    const G = () => (LAY.S.grid[o.key] = LAY.S.grid[o.key] || {});
    const gap = () => o.gap || 16;
    const wraps = () => [...o.el.children].filter((c) => c.classList.contains('mv-box'));
    const cardOf = (w) => [...w.children].find((c) => !c.classList.contains('mv-bar') && !c.classList.contains('mv-rs') && !c.classList.contains('mv-tag'));
    const shown = (w) => w && !w.classList.contains('mv-gone') && !w.classList.contains('mv-drag') && (w.classList.contains('mv-ph') || (cardOf(w) && !cardOf(w).hidden));
    const movable = (id) => !!NAMES[id];

    // the layout for the current number of columns: saved, or the page's own, with any new boxes added
    B.state = function (n = o.cols()) {
      const g = G();
      let L = g[n];
      if (!L || !Array.isArray(L.order)) L = o.defaults(n);
      L = {order: L.order.slice(), box: Object.assign({}, L.box)};
      const all = [...ids(), ...(o.fixed || [])];
      const def = o.defaults(n);
      L.order = L.order.filter((id, i) => all.includes(id) && L.order.indexOf(id) === i);
      def.order.forEach((id) => { if (all.includes(id) && !L.order.includes(id)) { const di = def.order.indexOf(id), after = def.order.slice(0, di).reverse().find((p) => L.order.includes(p)); L.order.splice(after ? L.order.indexOf(after) + 1 : 0, 0, id); } });
      all.forEach((id) => { if (!L.order.includes(id)) L.order.push(id); });
      L.order.forEach((id) => { const b = L.box[id] || def.box[id] || {x: 0, w: 1}; L.box[id] = {x: Math.max(0, Math.min(n - 1, b.x | 0)), w: Math.max(1, Math.min(n, b.w | 0 || 1))}; });
      return L;
    };
    B.heights = () => Object.assign({}, G().h || {});
    function save() {
      const n = o.cols(), L = B.state(n), ids = wraps().map((w) => w.dataset.mv).filter(Boolean);
      // keep ids not on the board right now in their place
      const order = ids.concat(L.order.filter((id) => !ids.includes(id)));
      wraps().forEach((w) => { const id = w.dataset.mv; if (id && w._x != null) L.box[id] = {x: w._x, w: w._w}; });
      G()[n] = {order, box: L.box}; LAY.save();
    }
    function setH(id, h) { const g = G(); g.h = g.h || {}; if (h == null) delete g.h[id]; else g.h[id] = Math.round(h); LAY.save(); }

    // put the wrappers in saved order and give each its column, width and height
    B.refresh = function () {
      const n = o.cols(), L = B.state(n), H = B.heights(), gone = goneOf(o.key);
      const ws = wraps(), byId = Object.fromEntries(ws.map((w) => [w.dataset.mv, w]));
      let prev = null;
      L.order.forEach((id) => { const w = byId[id]; if (!w) return; if (prev ? prev.nextElementSibling !== w : o.el.firstElementChild !== w) { if (prev) prev.after(w); else o.el.prepend(w); } prev = w; });
      ws.forEach((w) => {
        const id = w.dataset.mv, b = L.box[id] || {x: 0, w: n}; w._x = b.x; w._w = b.w;
        w.classList.toggle('mv-gone', gone.includes(id));
        w.classList.toggle('mv-fixed', !movable(id));
        const c = cardOf(w); if (c) { c.style.height = H[id] ? H[id] + 'px' : ''; c.classList.toggle('mv-tall', !!H[id]); }
      });
      if (B.moving) decorate();
      B.layout();
      if (!B.ro) { B.ro = new ResizeObserver(() => B.soon()); B.ro.observe(o.el); }
      wraps().forEach((w) => { if (!w._ro) { w._ro = 1; B.ro.observe(w); } });
      B.tools();
    };
    let raf = 0;
    B.soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; B.layout(); }); };

    // stack the boxes: each goes right under the lowest box in the columns it covers
    B.layout = function () {
      const W = o.el.clientWidth; if (!W) return;
      const n = o.cols(), g = gap(), colW = (W - g * (n - 1)) / n, bottom = new Array(n).fill(0);
      B.colW = colW; B.n = n;
      o.el.style.setProperty('--cw', colW + 'px'); o.el.style.setProperty('--g', g + 'px');
      // a box drawn fresh (a page redraw) goes straight to its spot: sliding in from the corner made the page flash (Dec 21 2026)
      const fresh = wraps().filter((w) => !w._placed && shown(w));
      fresh.forEach((w) => { w.style.transition = 'none'; });
      wraps().forEach((w) => {
        if (!shown(w)) { if (!w.classList.contains('mv-drag')) w.style.top = '-99999px'; return; }
        w._placed = true;
        let bw = Math.min(n, w._w || 1), bx = Math.min(n - bw, w._x || 0); if (n === 1) { bw = 1; bx = 0; }
        w._px = bx; w._pw = bw;
        const width = colW * bw + g * (bw - 1);
        if (w.style.width !== width + 'px') w.style.width = width + 'px';
        const top = Math.max(...bottom.slice(bx, bx + bw));
        w.style.left = (bx * (colW + g)) + 'px'; w.style.top = top + 'px';
        const h = w.offsetHeight;
        for (let i = bx; i < bx + bw; i++) bottom[i] = top + h + g;
      });
      if (fresh.length) { void o.el.offsetHeight; fresh.forEach((w) => { w.style.transition = ''; }); }
      const total = Math.max(0, ...bottom) - g;
      o.el.style.height = Math.max(0, total) + 'px';
      if (B.moving) updArrows();
      if (!o.el.classList.contains('mv-anim')) requestAnimationFrame(() => o.el.classList.add('mv-anim'));
    };

    // ---- move mode ----
    function decorate() {
      const H = B.heights();
      wraps().forEach((w) => {
        const id = w.dataset.mv, c = cardOf(w); if (!c || !movable(id)) return;
        // no bar above the box any more (asked for Dec 21 2026): the whole box is the handle. For the keyboard the box
        // itself takes focus: arrow keys move it, Delete removes it, F fits it back to its contents
        const nm = NAMES[id];
        w.tabIndex = 0; w.setAttribute('role', 'group');
        w.setAttribute('aria-label', `${nm}. Drag to move. Arrow keys move it, Delete removes it${H[id] ? ', F fits it to its contents' : ''}.`);
        if (!w.querySelector(':scope > .mv-rs')) w.insertAdjacentHTML('beforeend', `<button type="button" class="mv-rs" data-mvact="size" aria-label="Stretch ${esc(nm)}. Left and right arrows change the width, up and down the height. Double-click fits it back to its contents." title="Drag to stretch · double-click to fit">${GRIP}</button>`);
        c.inert = true;
      });
    }
    function undecorate() {
      wraps().forEach((w) => { w.querySelectorAll(':scope > .mv-bar, :scope > .mv-rs, :scope > .mv-tag').forEach((x) => x.remove()); w.removeAttribute('tabindex'); w.removeAttribute('role'); w.removeAttribute('aria-label'); const c = cardOf(w); if (c) c.inert = false; });
    }
    B.on = function () {
      if (active && active !== B) active.off(true);
      active = B; B.moving = true; o.el.classList.add('mv-on'); if (o.page) o.page.classList.add('mv-on');
      decorate(); trash.show(true); B.layout(); B.tools();
    };
    B.off = function (silent) {
      if (!B.moving) return;
      B.moving = false; if (active === B) active = null;
      undecorate(); o.el.classList.remove('mv-on'); if (o.page) o.page.classList.remove('mv-on');
      trash.show(false); B.layout(); B.tools();
      if (!silent) say('Layout saved.');
    };
    B.tools = function () {
      const t = o.tools; if (!t) return;
      const m = B.moving, b = t.querySelector('[data-mvact="toggle"]');
      b.setAttribute('aria-pressed', String(m)); b.innerHTML = m ? 'Done moving' : `${MOVE}<span class="mv-lbl">Move boxes</span>`; b.classList.toggle('mv-quiet', !m); b.title = m ? '' : 'Move boxes';
      t.querySelector('[data-mvact="reset"]').hidden = !m; t.querySelector('.td-mvhint').hidden = !m;
      const gl = t.querySelector('.mv-gonelist'), g = goneOf(o.key).filter((id) => NAMES[id] && dest(id) === o.key);
      gl.innerHTML = m && g.length ? `<span class="mv-gone-t">Removed:</span>${g.map((id) => `<button type="button" class="mv-chip" data-mvact="back" data-id="${id}" aria-label="Bring back ${esc(nm(id))}">＋ ${esc(nm(id))}</button>`).join('')}` : '';
      gl.hidden = !gl.innerHTML;
    };
    B.reset = function () {
      delete LAY.S.grid[o.key]; delete LAY.S.gone[o.key];
      if (o.key === 'today') LAY.S.today = {};
      // boxes moved here from other tabs go home, and this page's boxes on other tabs come back
      Object.keys(LAY.S.where).forEach((id) => { if (LAY.S.where[id] === o.key || HOME[id] === o.key) delete LAY.S.where[id]; });
      LAY.save();
      relocate().forEach((X) => { if (X !== B) X.refresh(); });
      if (o.page) o.page.querySelectorAll('.mv-box[data-mv]').forEach((w) => { w.removeAttribute('tabindex'); });
      wraps().forEach((w) => { const c = cardOf(w); if (c) { c.style.height = ''; c.classList.remove('mv-tall'); } });
      if (o.onReset) o.onReset(); else B.refresh();
      say('Boxes back in their first places.');
    };

    // ---- arrows ----
    const overlap = (a, b) => a._px < b._px + b._pw && b._px < a._px + a._pw;
    function neighbours(w) {
      const vis = wraps().filter(shown), i = vis.indexOf(w);
      return {prev: vis.slice(0, i).reverse().find((v) => overlap(v, w)), next: vis.slice(i + 1).find((v) => overlap(v, w))};
    }
    function updArrows() {
      wraps().forEach((w) => {
        if (!shown(w) || !w.querySelector('.mv-bar')) return;
        const {prev, next} = neighbours(w), n = B.n || o.cols();
        const can = {up: !!prev, down: !!next, left: w._px > 0, right: w._px + w._pw < n};
        w.querySelectorAll('.mv-a[data-dir]').forEach((a) => { const d = a.dataset.dir; a.disabled = !can[d]; a.hidden = (d === 'left' || d === 'right') && n === 1; });
      });
    }
    function where(w) { const n = B.n; return n === 1 ? `position ${wraps().filter(shown).indexOf(w) + 1}` : `column ${w._px + 1}${w._pw > 1 ? `, ${w._pw} columns wide` : ''}`; }
    B.moveBy = function (w, dir) {
      const {prev, next} = neighbours(w);
      if (dir === 'up' && prev) prev.before(w);
      else if (dir === 'down' && next) next.after(w);
      else if (dir === 'left' && w._px > 0) { w._x = w._px - 1; w._w = w._pw; }
      else if (dir === 'right' && w._px + w._pw < B.n) { w._x = w._px + 1; w._w = w._pw; }
      else return;
      save(); B.layout();
      say(`${nm(w.dataset.mv)} moved: ${where(w)}.`);
      w.focus();
    };
    // ---- removing and bringing back ----
    B.remove = function (w) {
      const id = w.dataset.mv; setGone(o.key, id, true); w.classList.add('mv-gone');
      const c = cardOf(w); if (c) c.inert = false;
      save(); B.layout(); B.tools();
      say(`${nm(id)} removed. Bring it back with the buttons at the top.`);
    };
    B.back = function (id) {
      setGone(o.key, id, false);
      const w = wraps().find((x) => x.dataset.mv === id); if (!w) return;
      w.classList.remove('mv-gone'); if (B.moving) decorate(); B.layout(); B.tools();
      w.scrollIntoView({block: 'center', behavior: 'smooth'});
      if (B.moving) w.focus();
      say(`${nm(id)} is back.`);
    };
    // ---- stretching ----
    B.size = function (w, dw, dh) {
      const id = w.dataset.mv, c = cardOf(w), n = B.n;
      if (dw) { const nw = Math.max(1, Math.min(n, w._pw + dw)); w._w = nw; w._x = Math.min(w._px, n - nw); }
      else { w._w = w._pw; w._x = w._px; }
      if (dh) { const h = Math.max(80, c.offsetHeight + dh); c.style.height = h + 'px'; c.classList.add('mv-tall'); setH(id, h); }
      save(); B.layout();
      say(`${nm(id)}: ${w._pw} column${w._pw > 1 ? 's' : ''} wide, ${Math.round(c.offsetHeight)} pixels tall.`);
    };
    B.fit = function (w) {
      const id = w.dataset.mv, c = cardOf(w); c.style.height = ''; c.classList.remove('mv-tall'); setH(id, null);
      B.layout();
      const f = w.querySelector('.mv-rs'); if (f) f.focus();
      say(`${nm(id)} fits its contents again.`);
    };
    B.cardOf = cardOf; B.save = save; B.setH = setH; B.wraps = wraps; B.shown = shown;
    Promise.resolve().then(placeAll); // boxes saved as moved to this page come over once it exists
    return B;
  }

  // ======================= dragging and stretching with the pointer =======================
  function onDown(e) {
    if (!active || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const B = active, w = e.target.closest('.mv-box'); if (!w || w.parentElement !== B.el || w.classList.contains('mv-fixed')) return;
    if (e.target.closest('.mv-rs')) return startSize(e, B, w);
    if (e.target.closest('.mv-a')) return;
    if (e.pointerType !== 'mouse' && e.clientY - w.getBoundingClientRect().top > 64) return; // touch: grab by the title strip so the page still scrolls
    e.preventDefault();
    const r = w.getBoundingClientRect(), ph = document.createElement('div');
    ph.className = 'mv-box mv-ph'; ph.style.height = r.height + 'px'; ph._x = w._px; ph._w = w._pw; w.after(ph);
    drag = {B, w, ph, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, raf: 0, kind: 'move', ox: w._px, ow: w._pw, swap: null};
    w.classList.add('mv-drag'); Object.assign(w.style, {width: r.width + 'px', left: r.left + 'px', top: r.top + 'px', transformOrigin: `${e.clientX - r.left}px ${e.clientY - r.top}px`});
    try { w.setPointerCapture(e.pointerId); } catch (err) {}
    w.addEventListener('pointermove', onMove); w.addEventListener('pointerup', onUp); w.addEventListener('pointercancel', onUp);
    B.layout(); drag.raf = requestAnimationFrame(autoScroll);
  }
  // Dragging over another box (Dec 21 2026): its top edge = go above it (it shifts down), its bottom edge = go below it,
  // the middle = swap places with it (it gets a "Swap" outline; the swap happens on drop). Over empty space: the column under the box.
  // Box spots are read from where the layout puts them (not mid-animation), so the target doesn't flicker.
  function spot(B, v) { const br = B.el.getBoundingClientRect(), t = parseFloat(v.style.top) || 0, l = parseFloat(v.style.left) || 0; return {top: br.top + t, left: br.left + l, right: br.left + l + v.offsetWidth, bottom: br.top + t + v.offsetHeight, h: v.offsetHeight}; }
  function setSwap(t) {
    if (drag.swap === t) return;
    if (drag.swap) { drag.swap.classList.remove('mv-swapto'); const g = drag.swap.querySelector(':scope > .mv-swaptag'); if (g) g.remove(); }
    drag.swap = t || null;
    if (t) { t.classList.add('mv-swapto'); t.insertAdjacentHTML('beforeend', '<span class="mv-swaptag" aria-hidden="true">⇄ Swap</span>'); }
  }
  // ---- dropping a box on a tab ----
  // the menu pill's tabs open their first page; holding a box over one for a moment shows that tab's sub-tabs to drop on
  const GROUP = {day: ['today', 'in-day'], workout: ['forge', 'in-workout'], money: ['money', ''], goals: ['goals', 'in-gn']};
  const TABS = '.hd-nav a.hd-tab[data-page], .ap-link[data-nav]';
  const tabKey = (a) => (a.dataset.page ? a.dataset.page : (GROUP[a.dataset.nav] || [])[0]);
  function tabAt(x, y) {
    return [...document.querySelectorAll(TABS)].find((a) => { if (!a.offsetWidth) return false; const r = a.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }) || null;
  }
  function peek(nav) { // show this menu tab's sub-tab bar while dragging
    const wrap = document.querySelector('.hd-wrap'); if (!wrap) return;
    if (!drag.navWas) drag.navWas = ['in-day', 'in-workout', 'in-gn', 'show-sub'].filter((c) => wrap.classList.contains(c));
    const g = GROUP[nav]; if (!g || !g[1]) return;
    ['in-day', 'in-workout', 'in-gn'].forEach((c) => wrap.classList.toggle(c, c === g[1])); wrap.classList.add('show-sub');
  }
  function unpeek() {
    const wrap = document.querySelector('.hd-wrap'); if (!wrap || !drag || !drag.navWas) return;
    ['in-day', 'in-workout', 'in-gn', 'show-sub'].forEach((c) => wrap.classList.toggle(c, drag.navWas.includes(c))); drag.navWas = null;
  }
  function hotTab(a) {
    if (drag.tab === a) return;
    document.querySelectorAll('.mv-tabhot, .mv-tabno').forEach((t) => t.classList.remove('mv-tabhot', 'mv-tabno'));
    clearTimeout(drag.peekT); drag.tab = a;
    if (!a) { drag.w.classList.remove('mv-totab'); return; }
    const k = tabKey(a), ok = !!(k && boards[k] && k !== drag.B.key);
    a.classList.add(ok ? 'mv-tabhot' : 'mv-tabno'); drag.w.classList.toggle('mv-totab', ok); drag.tabOk = ok;
    if (a.dataset.nav && GROUP[a.dataset.nav]) drag.peekT = setTimeout(() => { if (drag && drag.tab === a) peek(a.dataset.nav); }, 450);
  }
  // take the box off its page (undecorated) and put it on another page's board
  function plain(w) {
    w.querySelectorAll(':scope > .mv-bar, :scope > .mv-rs, :scope > .mv-tag').forEach((x) => x.remove());
    ['tabindex', 'role', 'aria-label'].forEach((a) => w.removeAttribute(a));
    [...w.children].forEach((c) => { c.inert = false; });
  }
  function sendTo(B, w, key, label) {
    const id = w.dataset.mv, T = boards[key];
    if (key === HOME[id]) delete LAY.S.where[id]; else LAY.S.where[id] = key;
    setGone(B.key, id, false); LAY.save();
    plain(w); w.classList.remove('mv-drag', 'mv-bin', 'mv-totab'); Object.assign(w.style, {position: '', width: '', left: '', top: '', transformOrigin: ''});
    w._placed = false; T.el.appendChild(w);
    B.off(true); B.refresh();
    location.hash = '#' + key;
    // once the new page is up: its own module draws the box, then move mode comes on there with the box in view
    setTimeout(() => {
      (LK._pg[HOME[id]] || []).forEach((fn) => { try { fn(); } catch (e) {} });
      T.refresh(); T.on();
      w.scrollIntoView({block: 'center', behavior: 'smooth'}); w.classList.add('mv-arrived'); setTimeout(() => w.classList.remove('mv-arrived'), 1600);
      w.focus({preventScroll: true});
      say(`${nm(id)} moved to ${label}.`);
    }, 60);
  }

  function place() {
    const {B, w, ph, x, y} = drag;
    w.style.left = (x - drag.dx) + 'px'; w.style.top = (y - drag.dy) + 'px';
    const tab = trash.over(x, y) ? null : tabAt(x, y); hotTab(tab);
    if (tab) { w.classList.remove('mv-bin'); setSwap(null); return; }
    w.classList.toggle('mv-bin', trash.over(x, y)); if (w.classList.contains('mv-bin')) { setSwap(null); return; }
    const n = B.n, inside = (r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    if (inside(spot(B, ph))) return; // over its own gap: keep things as they are
    const others = B.wraps().filter((v) => v !== w && v !== ph && B.shown(v));
    const hit = others.find((v) => inside(spot(B, v)));
    let changed = false;
    if (hit) {
      const r = spot(B, hit), edge = Math.max(36, Math.min(100, r.h * 0.25));
      if (y > r.top + edge && y < r.bottom - edge) {
        // middle: swap. The gap goes back to where the dragged box came from, so the page shows the real "before" picture
        if (ph.previousElementSibling !== w || ph._x !== drag.ox || ph._w !== drag.ow) { w.after(ph); ph._x = drag.ox; ph._w = drag.ow; changed = true; }
        setSwap(hit);
      } else {
        setSwap(null);
        const nx = Math.max(0, Math.min(n - ph._w, hit._px));
        if (ph._x !== nx) { ph._x = nx; changed = true; }
        if (y <= r.top + edge) { if (ph.nextElementSibling !== hit) { hit.before(ph); changed = true; } }
        else if (ph.previousElementSibling !== hit) { hit.after(ph); changed = true; }
      }
    } else {
      setSwap(null);
      const br = B.el.getBoundingClientRect(), step = B.colW + (B.o.gap || 16);
      const nx = n === 1 ? 0 : Math.max(0, Math.min(n - ph._w, Math.round((x - drag.dx - br.left) / step)));
      const before = others.find((v) => { const r = spot(B, v); return v._px < nx + ph._w && nx < v._px + v._pw && y < r.top + r.h / 2; });
      if (ph._x !== nx) { ph._x = nx; changed = true; }
      if (before) { if (ph.nextElementSibling !== before) { before.before(ph); changed = true; } }
      else if (B.el.lastElementChild !== ph) { B.el.appendChild(ph); changed = true; }
    }
    if (changed) B.layout();
  }
  function onMove(e) { if (!drag) return; drag.x = e.clientX; drag.y = e.clientY; if (drag.kind === 'move') place(); else sizeMove(); }
  function autoScroll() {
    if (!drag) return;
    const top = 110, edge = 90, y = drag.y, h = window.innerHeight;
    const v = trash.over(drag.x, y) && drag.kind === 'move' ? 0 : y < top ? -Math.min(18, (top - y) / 4) : y > h - edge ? Math.min(18, (y - (h - edge)) / 4) : 0;
    if (v) { window.scrollBy(0, v); if (drag.kind === 'move') place(); else sizeMove(); }
    drag.raf = requestAnimationFrame(autoScroll);
  }
  function onUp() {
    if (!drag) return;
    const {B, w, ph, kind} = drag; cancelAnimationFrame(drag.raf);
    w.removeEventListener('pointermove', onMove); w.removeEventListener('pointerup', onUp); w.removeEventListener('pointercancel', onUp);
    if (kind === 'size') { const d = drag; drag = null; w.classList.remove('mv-sizing'); const t = w.querySelector('.mv-tag'); if (t) t.remove(); B.setH(w.dataset.mv, d.h); B.save(); B.layout(); say(`${nm(w.dataset.mv)}: ${w._pw} column${w._pw > 1 ? 's' : ''} wide.`); return; }
    const tab = drag.tab, tabOk = drag.tabOk;
    clearTimeout(drag.peekT); hotTab(null);
    if (tab && tabOk) { const key = tabKey(tab), label = tab.textContent.trim(); drag.navWas = null; ph.remove(); drag = null; sendTo(B, w, key, label); return; }
    unpeek();
    const bin = trash.over(drag.x, drag.y), t = bin ? null : drag.swap;
    setSwap(null);
    if (t) {
      // swap: the other box takes the dragged box's spot (order, column, width) and the dragged box takes its spot
      const mark = document.createComment(''), tx = t._px, tw = t._pw;
      t.before(mark); ph.replaceWith(t); mark.replaceWith(w);
      t._x = Math.min(drag.ox, B.n - Math.min(B.n, drag.ow)); t._w = drag.ow; w._x = tx; w._w = tw;
    } else { w._x = ph._x; w._w = ph._w; ph.replaceWith(w); }
    w.classList.remove('mv-drag', 'mv-bin', 'mv-totab'); w.style.position = ''; w.style.width = ''; w.style.transformOrigin = ''; drag = null;
    if (bin) { trash.over(-99, -99); B.remove(w); return; }
    B.save(); B.layout();
    say(t ? `${nm(w.dataset.mv)} and ${nm(t.dataset.mv)} swapped places.` : `${nm(w.dataset.mv)} moved.`);
  }
  function startSize(e, B, w) {
    e.preventDefault();
    const c = B.cardOf(w), r = w.getBoundingClientRect();
    drag = {B, w, kind: 'size', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, h0: c.offsetHeight, left: r.left, raf: 0, h: c.offsetHeight};
    w.classList.add('mv-sizing'); w.insertAdjacentHTML('beforeend', '<span class="mv-tag" aria-hidden="true"></span>');
    const h = e.target.closest('.mv-rs'); try { h.setPointerCapture(e.pointerId); } catch (err) {}
    const mv = (ev) => onMove(ev), up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); onUp(); };
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    drag.raf = requestAnimationFrame(autoScroll);
  }
  function sizeMove() {
    const {B, w} = drag, c = B.cardOf(w), n = B.n, g = B.o.gap || 16, step = B.colW + g;
    const left = w.getBoundingClientRect().left;
    let nw = Math.max(1, Math.min(n, Math.round((drag.x - left + g) / step)));
    const nx = Math.min(w._px, n - nw);
    const h = Math.max(80, Math.round(drag.h0 + (drag.y - drag.y0)));
    drag.h = h; c.style.height = h + 'px'; c.classList.add('mv-tall');
    const fit = w.querySelector('.mv-fit'); if (fit) fit.hidden = false;
    w._w = nw; w._x = nx; B.layout();
    const t = w.querySelector('.mv-tag'); if (t) t.textContent = `${w._pw} column${w._pw > 1 ? 's' : ''} wide · ${h} px tall`;
  }

  // ======================= clicks and keys =======================
  function boardOf(el) { const h = el.closest('[data-board]'); return h ? boards[h.dataset.board] : null; }
  function onClick(e) {
    const b = e.target.closest('[data-mvact]'); if (!b) return;
    const B = boardOf(b); if (!B) return;
    const a = b.dataset.mvact, w = b.closest('.mv-box');
    if (a === 'toggle') { if (B.moving) B.off(); else B.on(); b.focus(); }
    else if (a === 'reset') { B.reset(); const t = B.o.tools && B.o.tools.querySelector('[data-mvact="reset"]'); if (t && !t.hidden) t.focus(); }
    else if (a === 'move' && B.moving) B.moveBy(w, b.dataset.dir);
    else if (a === 'del' && B.moving) { const vis = B.wraps().filter(B.shown), i = vis.indexOf(w), nx = vis[i + 1] || vis[i - 1]; B.remove(w); const f = nx || B.o.tools.querySelector('[data-mvact="toggle"]'); f.focus(); }
    else if (a === 'back' && B.moving) B.back(b.dataset.id);
    else if (a === 'fit' && B.moving) B.fit(w);
  }
  function onKey(e) {
    if (e.key === 'Escape' && active && !drag) { const B = active; B.off(); const t = B.o.tools && B.o.tools.querySelector('[data-mvact="toggle"]'); if (t) t.focus(); return; }
    const bx = e.target.classList && e.target.classList.contains('mv-box') ? e.target : null;
    if (bx && active && !drag && bx.parentElement === active.el) {
      const dir = {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'}[e.key];
      if (dir) { e.preventDefault(); active.moveBy(bx, dir); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); const vis = active.wraps().filter(active.shown), i = vis.indexOf(bx), nx = vis[i + 1] || vis[i - 1]; active.remove(bx); (nx || active.o.tools.querySelector('[data-mvact="toggle"]')).focus(); return; }
      if (e.key === 'f' || e.key === 'F') { e.preventDefault(); active.fit(bx); bx.focus(); return; }
      return;
    }
    const h = e.target.closest && e.target.closest('.mv-rs'); if (!h || !active) return;
    const w = h.closest('.mv-box'), d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -40], ArrowDown: [0, 40]}[e.key]; if (!d) return;
    e.preventDefault(); active.size(w, d[0], d[1]); h.focus();
  }

  // ======================= the pages =======================
  // each page: its boxes (by element id) with the names shown on their bars; n = columns on a wide screen;
  // fixed = things that keep their place and can't be moved (a row of links); def = starting columns/widths where the
  // page's own layout doesn't say
  const PAGES = {
    tasks: {page: 'tasks-page', boxes: {'pl-todo': 'To-do', 'pl-up': 'Coming up'}},
    planner: {page: 'planner-page', boxes: {'pl-week': 'Month', 'pl-sched': 'Schedule', 'pl-dayto': 'To-dos'}},
    work: {page: 'work-page', boxes: {'wk-todo': 'Work to-dos', 'wk-notes': 'Work notes'}},
    forge: {page: 'forge-page', boxes: {'fx-week': 'This week', 'fx-quest': 'Today’s workout', 'fx-nums': 'Your numbers',
      'fx-stretch': 'Stretch', 'fg-plan': 'Your plan & workouts', 'fg-runs': 'Run/walk build-up'}, fixed: ['fx-more']},
    meals: {page: 'meals-page', boxes: {'mp-totals': 'Day totals', 'mp-meals': 'Meals', 'mp-prep': 'Meal prep', 'mp-grocery': 'Grocery list', 'mp-foods': 'My foods'}},
    supps: {page: 'supps-page', boxes: {'sp-list': 'Trackers', 'sp-edit': 'Your supplements'}},
    money: {page: 'money-page', boxes: {'mn-sum': 'This month', 'mn-add': 'Add spending', 'mn-list': 'Spending list', 'mn-cats': 'Categories', 'mn-bills': 'Bills'}},
    goals: {page: 'goals-page', boxes: {'gl-journal': 'Journal', 'gl-past': 'Past entries', 'gl-goals': 'Goals'}},
    health: {page: 'health-page', boxes: {'hl-sync': 'Apple Health sync', 'hl-setup': 'Set up the sync', 'hl-tiles': 'Today’s numbers', 'hl-charts': 'Charts', 'hl-manual': 'Type it in'}},
    camp: {page: 'camp-page', boxes: {'cp-shine': 'Sleep goal', 'cp-sleep': 'Sleep', 'cp-week': 'Last 7 days', 'cp-goals': 'Goal'}}
  };
  const GRID = '.fx-grid, .hd-grid, .rt-wrap';
  const wide = window.matchMedia('(min-width: 900px)');

  // the page's own layout, read from its HTML: boxes in a two-column grid keep their column, the rest go full width
  function derive(cfg, page) {
    const n = cfg.n || 2, order = [], box = {}, isItem = (id) => cfg.boxes[id] || (cfg.fixed || []).includes(id);
    const add = (id, x, w) => { if (!isItem(id) || order.includes(id)) return; order.push(id); box[id] = (cfg.def && cfg.def[id]) || {x, w}; };
    [...page.children].forEach((el) => {
      if (isItem(el.id)) return add(el.id, 0, n);
      if (!el.matches(GRID)) return;
      const cols = [...el.children].filter((c) => c.classList.contains('fx-col'));
      if (cols.length) cols.forEach((c, ci) => [...c.children].forEach((ch) => add(ch.id, Math.min(ci, n - 1), 1)));
      else [...el.children].forEach((ch, i) => add(ch.id, i % 2, 1));
    });
    return {order, box};
  }
  function setupPage(key) {
    const cfg = PAGES[key], page = $(cfg.page); if (!page || page.querySelector('.mv-board')) return;
    const defs = derive(cfg, page);
    // the toolbar under the page title
    const head = page.querySelector(':scope > .fx-head, :scope > .hd-top');
    const t = document.createElement('div'); t.className = 'td-tools mv-tools';
    t.innerHTML = `<p class="td-mvhint" hidden>Drag a box to move it, drag its bottom-right corner to stretch it, drop it on a tab to move it to that page, or drop it on the trash to remove it. Your layout is saved on this device.</p>
      <button type="button" class="td-tool" data-mvact="reset" hidden>Reset layout</button>
      <button type="button" class="td-tool mv-quiet" data-mvact="toggle" aria-pressed="false" title="Move boxes">${MOVE}<span class="mv-lbl">Move boxes</span></button>
      <p class="mv-gonelist" hidden></p>`;
    if (head) head.after(t); else page.prepend(t);
    // the board goes where the first box was; every box moves into it inside its own wrapper
    const first = defs.order.map($).find(Boolean); if (!first) return;
    let anchor = first; while (anchor.parentElement !== page) anchor = anchor.parentElement;
    const el = document.createElement('div'); anchor.before(el);
    defs.order.forEach((id) => { const b = $(id); if (!b) return; const w = document.createElement('div'); w.className = 'mv-box'; w.dataset.mv = id; el.appendChild(w); w.appendChild(b); });
    page.querySelectorAll(GRID).forEach((g) => { if (!g.querySelector('[id]')) g.remove(); });
    const B = Board({key, el, tools: t, page, names: cfg.boxes, fixed: cfg.fixed, gap: 16,
      cols: () => (wide.matches ? cfg.n || 2 : 1),
      defaults: (n) => (n === (cfg.n || 2) ? {order: defs.order.slice(), box: JSON.parse(JSON.stringify(defs.box))} : {order: defs.order.slice(), box: {}})});
    B.refresh();
  }

  function start() {
    // one time (Dec 22 2026): Fitness boxes were merged, so put the Fitness page back to its standard layout
    // and bring home any Fitness box that had been moved to another tab or removed
    norm();
    if (!LAY.S.fit1) {
      delete LAY.S.grid.forge; delete LAY.S.gone.forge;
      Object.keys(LAY.S.where).forEach((id) => { if (/^(fx|fg)-/.test(id) || LAY.S.where[id] === 'forge') delete LAY.S.where[id]; });
      LAY.S.fit1 = 1; LAY.save();
    }
    // one time (Dec 22 2026, asked): bring the Water box (the glass) back to Today, in its standard spot,
    // if it had been removed or moved to another tab
    if (!LAY.S.water1) {
      const id = 'td-water';
      if (LAY.S.gone.today) { LAY.S.gone.today = LAY.S.gone.today.filter((x) => x !== id); if (!LAY.S.gone.today.length) delete LAY.S.gone.today; }
      delete LAY.S.where[id];
      const g = LAY.S.grid.today;
      if (g) Object.keys(g).forEach((n) => { const L = g[n]; if (L && Array.isArray(L.order)) { L.order = L.order.filter((x) => x !== id); if (L.box) delete L.box[id]; } });
      if (g && g.h) delete g.h[id];
      LAY.S.water1 = 1; LAY.save();
    }
    Object.keys(PAGES).forEach(setupPage);
    placeAll();
    // pop-ups that belong to a page (Food's "Add food", Fitness's workout screen) live at the top level, so they open
    // from a box on any tab; they keep their page's look and their clicks still go to their page
    [['mp-ov', 'meals-page'], ['fx-focus', 'forge-page']].forEach(([id, pid]) => {
      const el = $(id), pg = $(pid); if (!el || !pg) return;
      const host = document.createElement('div'); host.className = 'mv-ovhost ' + LOOK.filter((c) => pg.classList.contains(c)).join(' '); host.dataset.home = pid;
      document.body.appendChild(host); host.appendChild(el);
    });
    // a box visiting another page: clicks, typing and forms inside it go to its own page's code
    // <details> open/close doesn't bubble: catch it on the way down
    document.addEventListener('toggle', (e) => {
      const w = e.target && e.target.closest && e.target.closest('[data-home]'); if (!w) return;
      const home = $(w.dataset.home); if (!home || home.contains(w)) return;
      ((home._lkL && home._lkL.toggle) || []).forEach((fn) => fn.call(home, e));
    }, true);
    ['click', 'change', 'input', 'submit', 'keydown', 'keyup', 'focusin', 'focusout', 'dblclick'].forEach((type) => document.addEventListener(type, (e) => {
      const w = e.target && e.target.closest && e.target.closest('[data-home]'); if (!w) return;
      const home = $(w.dataset.home); if (!home || home.contains(w)) return;
      ((home._lkL && home._lkL[type]) || []).forEach((fn) => fn.call(home, e));
      // a tick or a saved form there can change what this page shows (the same supplements, to-dos…): redraw it too
      if (type === 'change' || type === 'submit' || type === 'click') {
        clearTimeout(fwdT); fwdT = setTimeout(() => { const cur = Object.keys(boards).find((k) => boards[k].o.page && !boards[k].o.page.hidden); if (cur && pageIdOf(cur) !== w.dataset.home) (LK._pg[cur] || []).forEach((fn) => { try { fn(); } catch (err) {} }); }, 30);
      }
    }));
    document.addEventListener('click', onClick);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('dblclick', (e) => { const h = e.target.closest && e.target.closest('.mv-rs'); if (h && active) active.fit(h.closest('.mv-box')); });
    document.addEventListener('keydown', onKey);
    window.addEventListener('lk:page', (e) => {
      // boxes visiting this page: their own pages draw them
      const homes = new Set(Object.keys(HOME).filter((id) => dest(id) === e.detail && HOME[id] !== e.detail).map((id) => HOME[id]));
      homes.forEach((k) => (LK._pg[k] || []).forEach((fn) => { try { fn(); } catch (err) {} }));
      if (active && !(active.o.page && !active.o.page.hidden)) active.off(true);
      // a page that has just been shown: lay its boxes out now that they have a size
      requestAnimationFrame(() => Object.values(boards).forEach((B) => { if (B.o.page && !B.o.page.hidden) B.layout(); }));
    });
    wide.addEventListener('change', () => Object.values(boards).forEach((B) => B.refresh()));
  }
  LK.mover = {store: LAY, pages: PAGES, trash, goneOf, setGone, BIN, board: Board, boards, busy: () => !!drag, active: () => active, place: placeAll, visiting, refreshHome, boardHolding, dest, home: HOME};
  LK.register('layout', LAY, fresh, () => { norm(); location.reload(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
