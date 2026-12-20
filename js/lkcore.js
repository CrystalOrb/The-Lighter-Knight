/*
 * lkcore.js — small shared toolkit for the daily life dashboard's tabs (Today, Planner, Health, Habits, Money,
 * Goals & journal, Notes). Dates, safe HTML, saving to this device (localStorage), and a registry so the
 * Backup page can save and restore every tab in one file.
 */
(function () {
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const LK = window.LK = window.LK || {};
  Object.assign(LK, {
    $: (id) => document.getElementById(id),
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
    uid: () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7),
    pad, iso, parse,
    today: () => iso(new Date()),
    addDays: (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); },
    month: (s) => String(s).slice(0, 7),
    fmt: (s, o) => parse(s).toLocaleDateString(undefined, o || {month: 'short', day: 'numeric'}),
    num: (v) => { const n = parseFloat(v); return isFinite(n) ? n : null; },
    usd: (v) => '$' + (Math.round((v || 0) * 100) / 100).toLocaleString(undefined, {minimumFractionDigits: (v || 0) % 1 ? 2 : 0, maximumFractionDigits: 2}),
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    data: LK.data || {},
    // a saved store: {S, save()}; S is replaced on restore
    store(key, fresh) {
      const st = {S: null, save() { try { localStorage.setItem(key, JSON.stringify(st.S)); } catch (e) {} }};
      try { st.S = Object.assign(fresh(), JSON.parse(localStorage.getItem(key) || 'null') || {}); } catch (e) { st.S = fresh(); }
      return st;
    },
    // let the Backup page save/restore a tab
    register(name, st, fresh, after) {
      LK.data[name] = {export: () => st.S, import: (obj) => { st.S = Object.assign(fresh(), obj || {}); st.save(); if (after) after(); }};
    },
    onPage(name, fn) { window.addEventListener('lk:page', (e) => { if (e.detail === name) fn(); }); },
    current: () => (document.querySelector('.lk-sub.active') || {}).id || 'journey-page',
    ring(size, r, sw, frac, color, track) {
      const c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac || 0)), h = size / 2;
      return `<circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${track}" stroke-width="${sw}"/>` +
        `<circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - f)).toFixed(1)}" transform="rotate(-90 ${h} ${h})"${f <= 0 ? ' stroke-opacity="0"' : ''}/>`;
    },
    // re-render while keeping keyboard focus on the same control (matched by id or data-* attributes)
    keep(scope, fn) {
      const a = document.activeElement; let k = null;
      if (a && a !== document.body && scope.contains(a)) {
        if (a.id) k = '#' + CSS.escape(a.id);
        else if (a.dataset) k = Object.keys(a.dataset).map((x) => `[data-${x.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}="${CSS.escape(a.dataset[x])}"]`).join('') || null;
      }
      fn();
      if (k) { const t = scope.querySelector(k); if (t && t !== document.activeElement) t.focus({preventScroll: true}); }
    },
    toast(text) {
      let t = document.getElementById('lk-toast');
      if (!t) { t = document.createElement('div'); t.id = 'lk-toast'; t.className = 'lk-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
      t.textContent = text; t.classList.add('on');
      clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 3200);
    },
    // write fields into The Journey's day log (merged with what's there)
    async logDay(date, fields, opts) {
      let prev = {};
      try { const L = dash.data('log'); if (L.status === 'ok') prev = Object.assign({}, L.data.find((r) => r.date === date) || {}); } catch (e) {}
      delete prev.id;
      const merged = Object.assign({}, prev, {date});
      for (const k in fields) { if (fields[k] == null) continue; if (opts && opts.keep && opts.keep.includes(k) && prev[k] != null && prev[k] !== '') continue; merged[k] = fields[k]; }
      const db = await lkUse('db');
      await db.doc('data/health/days/' + date).set(merged);
    }
  });
})();
