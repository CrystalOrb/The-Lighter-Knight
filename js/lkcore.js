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
  // ---- boxes that visit another page (drag a box onto a tab, Dec 22 2026) ----
  // A box keeps working on another page: the listeners each page puts on its own section (#x-page) are remembered here,
  // a page's listeners skip events from boxes that belong to another page, and mover.js hands those events to the
  // box's own page (LK.fwd). Box wrappers carry data-home = the id of the page they belong to.
  const addEL = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, opt) {
    if (this instanceof Element && /-page$/.test(this.id || '') && typeof fn === 'function') {
      const el = this, L = (el._lkL = el._lkL || {});
      (L[type] = L[type] || []).push(fn);
      const wrapped = function (e) {
        const w = e.target && e.target.closest && e.target.closest('.mv-box[data-home]');
        if (w && w.dataset.home !== el.id) return; // a visiting box: its own page handles it
        return fn.call(this, e);
      };
      fn._lkW = wrapped;
      return addEL.call(this, type, wrapped, opt);
    }
    return addEL.call(this, type, fn, opt);
  };
  const remEL = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.removeEventListener = function (type, fn, opt) { return remEL.call(this, type, (fn && fn._lkW) || fn, opt); };
  LK._pg = LK._pg || {};
  LK._glassPrev = LK._glassPrev || {};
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
    onPage(name, fn) { (LK._pg[name] = LK._pg[name] || []).push(fn); window.addEventListener('lk:page', (e) => { if (e.detail === name) fn(); }); },
    // is this page on screen, or is one of its boxes on the page that is? (pages skip redraws while hidden)
    live: (page) => !!page && (!page.hidden || !!(LK.mover && LK.mover.visiting && LK.mover.visiting(page.id))),
    current: () => (document.querySelector('.lk-sub.active') || {}).id || 'journey-page',
    // a drinking glass that fills with water (frac 0..1). key keeps ids unique and remembers the last level,
    // so after a re-render LK.glassFill(scope) animates the water from the old level to the new one.
    glass(key, frac, w, h) {
      const f = Math.max(0, Math.min(1, frac || 0)), BOT = 124, TOP = 16, y = BOT - f * (BOT - TOP);
      const prev = LK._glassPrev[key] == null ? y : LK._glassPrev[key];
      LK._glassPrev[key] = y;
      const id = 'lkg-' + key, wave = 'M0 6 Q12.5 0 25 6 T50 6 T75 6 T100 6 T125 6 T150 6 T175 6 T200 6 V160 H0 Z';
      const marks = [0.25, 0.5, 0.75].map((m) => { const my = BOT - m * (BOT - TOP), half = 37 - (BOT - my) * 0.0786; return `<line x1="${50 - half + 3}" x2="${50 - half + 11}" y1="${my}" y2="${my}"/>`; }).join('');
      return `<svg class="lk-glass${f > 0 ? ' wet' : ''}${f >= 1 ? ' full' : ''}" width="${w}" height="${h}" viewBox="0 0 100 140" aria-hidden="true">
        <defs><clipPath id="${id}-c"><path d="M14.5 12 L22.5 122 Q23 126 27 126 L73 126 Q77 126 77.5 122 L85.5 12 Z"/></clipPath>
          <linearGradient id="${id}-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A8D3E2"/><stop offset="1" stop-color="#4F8FA6"/></linearGradient></defs>
        <path class="lk-glass-back" d="M14.5 12 L22.5 122 Q23 126 27 126 L73 126 Q77 126 77.5 122 L85.5 12 Z"/>
        <g clip-path="url(#${id}-c)"><g class="lk-water" data-y="${y.toFixed(2)}" style="transform:translateY(${prev.toFixed(2)}px)">
          <path class="lk-wave b" d="${wave}" fill="#7DB4C8" opacity=".55" transform="translate(-50 -3)"/>
          <path class="lk-wave" d="${wave}" fill="url(#${id}-w)"/>
          <circle class="lk-bub" cx="38" cy="96" r="2.2"/><circle class="lk-bub d2" cx="58" cy="108" r="1.6"/><circle class="lk-bub d3" cx="47" cy="118" r="2.6"/>
        </g></g>
        <g class="lk-marks">${marks}</g>
        <path class="lk-glass-edge" d="M8 8 L18 124 Q19 132 26 132 L74 132 Q81 132 82 124 L92 8"/>
        <path class="lk-glass-base" d="M21 126 Q22 130 27 130 L73 130 Q78 130 79 126"/>
        <path class="lk-glass-shine" d="M17 18 L23.5 104"/>
      </svg>`;
    },
    glassFill(scope) {
      const els = (scope || document).querySelectorAll('.lk-water[data-y]');
      requestAnimationFrame(() => requestAnimationFrame(() => els.forEach((g) => { g.style.transform = `translateY(${g.dataset.y}px)`; })));
    },
    ring(size, r, sw, frac, color, track) {
      const c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac || 0)), h = size / 2;
      return `<circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${track}" stroke-width="${sw}"/>` +
        `<circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - f)).toFixed(1)}" transform="rotate(-90 ${h} ${h})"${f <= 0 ? ' stroke-opacity="0"' : ''}/>`;
    },
    // re-render while keeping keyboard focus on the same control (matched by id or data-* attributes)
    keep(scope, fn) {
      const a = document.activeElement; let k = null;
      const away = a && a.closest && scope.id && a.closest(`.mv-box[data-home="${scope.id}"]`);
      if (a && a !== document.body && (scope.contains(a) || away)) {
        if (a.id) k = '#' + CSS.escape(a.id);
        else if (a.dataset) k = Object.keys(a.dataset).map((x) => `[data-${x.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}="${CSS.escape(a.dataset[x])}"]`).join('') || null;
      }
      fn();
      if (k) { const t = scope.querySelector(k) || (away && document.querySelector(k)); if (t && t !== document.activeElement) t.focus({preventScroll: true}); }
    },
    toast(text) {
      let t = document.getElementById('lk-toast');
      if (!t) { t = document.createElement('div'); t.id = 'lk-toast'; t.className = 'lk-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
      t.textContent = text; t.classList.add('on');
      clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 3200);
    },
    // write fields into the day log (merged with what's there)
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

// ---- the background scene follows the time of day (Dec 22 2026): html[data-tod] = morning, midday, afternoon, evening or night ----
(function () {
  const phase = (h) => (h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 14 ? 'midday' : h >= 14 && h < 17 ? 'afternoon' : h >= 17 && h < 20 ? 'evening' : 'night');
  const set = () => { const p = phase(new Date().getHours()); if (document.documentElement.dataset.tod !== p) document.documentElement.dataset.tod = p; };
  set();
  setInterval(set, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) set(); });
})();

// ---- each menu section has its own accent colour in the modern theme (Dec 22 2026): html[data-acc] = day, body, money, gn or settings ----
(function () {
  const GRP = { today: 'day', tasks: 'day', planner: 'day', work: 'day', forge: 'body', journey: 'body', meals: 'body', camp: 'body', supps: 'body', health: 'body',
    trust: 'body', money: 'money', goals: 'gn', notes: 'gn', settings: 'settings' };
  window.addEventListener('lk:page', (e) => { document.documentElement.dataset.acc = GRP[e.detail] || 'day'; });
})();
