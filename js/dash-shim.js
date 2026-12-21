/*
 * dash-shim.js — a tiny stand-in for the dashboard runtime this page was built on inside Claude.
 * It provides the same small API the page code uses:
 *   dash.data(id), dash.calc(id, {inputs, fn}), dash.draw(name, fn | {mount, update, unmount}), dash.setLink(name)
 *   lkUse('db') -> { doc(path).set(obj), doc(path).delete() }   (saved in localStorage)
 * The only real data source is "log": your daily entries.
 */
(function () {
  const KEY = 'lighter-knight.days.v1';
  const listeners = new Set();
  let version = 0;

  function loadDays() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const seed = {};
    (window.SEED_DAYS || []).forEach((r) => { seed[r.date] = r; });
    try { localStorage.setItem(KEY, JSON.stringify(seed)); } catch (e) {}
    return seed;
  }
  let days = loadDays();
  function saveDays() { try { localStorage.setItem(KEY, JSON.stringify(days)); } catch (e) {} }
  function changed() { version++; calcCache.clear(); scheduleDraw(); }

  // ---- data + calcs ----
  const calcs = new Map();
  const calcCache = new Map();
  function rowsOf(id) {
    if (id === 'log') return Object.keys(days).sort().map((d) => Object.assign({id: d}, days[d]));
    return [];
  }
  function data(id) {
    if (calcs.has(id)) {
      if (!calcCache.has(id)) {
        const c = calcs.get(id);
        let out = null;
        try { out = c.fn(...c.inputs.map((i) => { const d = data(i); return d.data == null ? [] : d.data; })); }
        catch (e) { console.error('calc', id, e); return {status: 'error', data: null, message: String(e)}; }
        calcCache.set(id, out);
      }
      return {status: 'ok', data: calcCache.get(id), refreshing: false, truncated: false};
    }
    const rows = rowsOf(id);
    rows.columns = ['date', 'weight_lb', 'steps', 'active_cal', 'total_cal', 'calories_eaten', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'workout', 'run_min', 'run_mi'];
    return {status: 'ok', data: rows, refreshing: false, truncated: false};
  }
  function calc(id, spec) { calcs.set(id, spec); }

  // ---- drawings ----
  const draws = new Map();
  const states = new WeakMap();
  let pending = false, started = false;
  function scheduleDraw() { if (!started || pending) return; pending = true; requestAnimationFrame(() => { pending = false; runAll(); }); }
  function runOne(name) {
    const spec = draws.get(name); if (!spec) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      // skip charts that aren't on screen (hidden page): any click used to redraw them all in the background (Dec 21 2026)
      if (el.closest('[hidden]') || !el.getClientRects().length) return;
      try {
        if (typeof spec === 'function') spec(el);
        else {
          let st = states.get(el);
          if (!st) { el.replaceChildren(); st = {made: spec.mount ? spec.mount(el) : null}; states.set(el, st); }
          if (spec.update) spec.update(el, st.made);
        }
      } catch (e) { console.error('draw', name, e); }
    });
  }
  function runAll() { draws.forEach((_, name) => runOne(name)); }
  function draw(name, spec) { if (spec === undefined) { runOne(name); return; } draws.set(name, spec); scheduleDraw(); }

  window.dash = {
    data, calc, draw,
    onData: (fn) => { listeners.add(fn); fn(); },
    loader: () => {},
    colors: ['#C2A46A', '#6F8A5B', '#B5683F', '#8A7397', '#7A8794'],
    params: () => ({}), setParams: () => {}, resetParams: () => {},
    refresh: () => changed(),
    setLink: (name) => { try { history.replaceState(null, '', '#' + name); } catch (e) {} }
  };

  // ---- storage the page writes to ----
  const db = {
    doc(path) {
      const date = String(path).split('/').pop();
      return {
        async set(obj) { days[date] = Object.assign({}, obj, {date}); saveDays(); changed(); },
        async delete() { delete days[date]; saveDays(); changed(); }
      };
    }
  };
  window.lkUse = async (name) => { if (name === 'db') return db; if (name === 'user') return {id: async () => 'me'}; throw new Error('Not available: ' + name); };

  // Backup helpers (call from the browser console, or wire to buttons):
  window.lighterKnight = {
    exportJSON() { return JSON.stringify(Object.values(days), null, 2); },
    importJSON(text) { const arr = JSON.parse(text); days = {}; arr.forEach((r) => { if (r && r.date) days[r.date] = r; }); saveDays(); changed(); }
  };

  function start() {
    started = true;
    runAll();
    listeners.forEach((fn) => { try { fn(); } catch (e) {} });
    window.addEventListener('resize', scheduleDraw);
    window.addEventListener('lk:page', scheduleDraw);
    // a chart that comes on screen (page or chart tab opened) draws then; only a change of width counts, so drawing can't loop
    const wide = new WeakMap(), ro = new ResizeObserver((es) => {
      let go = false;
      es.forEach((e) => { const w = Math.round(e.contentRect.width); if (w && w !== wide.get(e.target)) go = true; wide.set(e.target, w); });
      if (go) scheduleDraw();
    });
    document.querySelectorAll('[data-draw]').forEach((el) => ro.observe(el));
    new MutationObserver(scheduleDraw).observe(document.body, {attributes: true, attributeFilter: ['hidden'], subtree: true});
  }
  window.addEventListener('DOMContentLoaded', start);
})();
