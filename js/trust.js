/*
 * trust.js — the Trust tab (#trust, Dec 22 2026): weight lost as a gold bar filling with molten gold.
 * 0% = 7-day average 230 lb (start, Jan 1 2027), 100% = 200 lb (goal). Each visit the gold pours in from 0 to today's level
 * while the number counts up and the bar fills. Reads the 7-day average from dash.data('rolling'); stores nothing.
 * #trust?demo=40 shows a sample level (for previews). Five other looks were previewed (hourglass, watch, vault, pen, scale; owner chose this).
 */
(function () {
  const START = 230, GOAL = 200, SPAN = START - GOAL;
  const MS = [[0, 'Getting started'], [25, 'A quarter of the way'], [50, 'Halfway there'], [75, 'Three quarters done'], [100, 'Goal reached']];
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;

  function latest() {
    try {
      const R = dash.data('rolling'); if (R.status !== 'ok' || !R.data) return null;
      const today = LK.today();
      const rows = R.data.filter((r) => r.weight_7d != null && r.date <= today).sort((a, b) => (a.date < b.date ? -1 : 1));
      return rows.length ? rows[rows.length - 1] : null;
    } catch (e) { return null; }
  }
  function level() {
    const m = /[?&]demo=(\d+(?:\.\d+)?)/.exec(location.hash);
    if (m) { const p = clamp(+m[1] / 100, 0, 1); return {p, w: START - p * SPAN, demo: true}; }
    const r = latest(); if (!r) return {p: 0, w: null};
    return {p: clamp((START - r.weight_7d) / SPAN, 0, 1), w: r.weight_7d, date: r.date};
  }
  const stage = (pct) => { let s = MS[0][1]; MS.forEach(([v, t]) => { if (pct >= v) s = t; }); return s; };
  const lb = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');

  const GOLD = `<linearGradient id="tr-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6E3B4"/><stop offset=".5" stop-color="#D4B172"/><stop offset="1" stop-color="#9C7634"/></linearGradient>`;

  function ingotSVG() {
    return `<svg class="tr-vis tr-wide" viewBox="0 0 300 220" aria-hidden="true"><defs>${GOLD}
        <linearGradient id="tr-gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3DCA4"/><stop offset=".55" stop-color="#C9A061"/><stop offset="1" stop-color="#8C672C"/></linearGradient>
        <linearGradient id="tr-gt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBEBC6"/><stop offset="1" stop-color="#DDBC7C"/></linearGradient>
        <linearGradient id="tr-sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <clipPath id="tr-cf"><polygon points="24,186 276,186 244,88 56,88"/></clipPath><clipPath id="tr-ct"><polygon points="56,88 244,88 226,60 74,60"/></clipPath>
        <clipPath id="tr-cm"><path id="tr-mclip"/></clipPath></defs>
      <polygon points="24,186 276,186 244,88 56,88" fill="rgba(255,255,255,.05)"/><polygon points="56,88 244,88 226,60 74,60" fill="rgba(255,255,255,.08)"/>
      <g clip-path="url(#tr-cm)"><rect x="0" y="0" width="300" height="220" fill="url(#tr-gf)" clip-path="url(#tr-cf)"/><rect x="0" y="0" width="300" height="220" fill="url(#tr-gt)" clip-path="url(#tr-ct)"/>
        <rect id="tr-shine2" x="-60" y="40" width="46" height="170" fill="url(#tr-sh)" transform="skewX(-18)" clip-path="url(#tr-cf)"/>
        <text x="150" y="152" text-anchor="middle" class="tr-stamp in">200</text><text x="150" y="172" text-anchor="middle" class="tr-st2 in">FINE · LB</text></g>
      <text x="150" y="152" text-anchor="middle" class="tr-stamp">200</text><text x="150" y="172" text-anchor="middle" class="tr-st2">FINE · LB</text>
      <polygon points="24,186 276,186 244,88 56,88" fill="none" stroke="rgba(227,203,154,.7)" stroke-width="1.3"/><polygon points="56,88 244,88 226,60 74,60" fill="none" stroke="rgba(227,203,154,.7)" stroke-width="1.3"/>
      <line id="tr-pour" x1="0" x2="0" y1="0" y2="0" stroke="url(#tr-gold)" stroke-width="4" stroke-linecap="round"/></svg>`;
  }
  const ingotPaint = (p, c) => {
    const e = 24 + 252 * p, t = c.now / 260;
    let d = 'M0,40 ';
    for (let y = 50; y <= 200; y += 10) d += `L${(e + (p > 0 && p < 1 ? 3 * Math.sin(y / 11 + t) : 0)).toFixed(1)},${y} `;
    $('tr-mclip').setAttribute('d', p <= 0 ? 'M0,0' : d + 'L0,200 Z');
    $('tr-shine2').setAttribute('x', (c.flowing ? ((c.now / 6) % (e + 80)) - 60 : -100).toFixed(1));
    const po = $('tr-pour'); const show = c.flowing && p < 1;
    po.setAttribute('x1', e.toFixed(1)); po.setAttribute('x2', e.toFixed(1)); po.setAttribute('y1', show ? '0' : '0'); po.setAttribute('y2', show ? '70' : '0');
  };

  function render() {
    const host = $('trust-page'); if (!host) return;
    cancelAnimationFrame(raf);
    const L = level(), target = L.p, pct = Math.round(target * 1000) / 10;
    const lost = target * SPAN, togo = SPAN - lost;
    host.querySelector('.tr-body').innerHTML = `
      <section class="tr-hero${target >= 1 ? ' done' : ''}" aria-labelledby="tr-h">
        <div class="tr-glasswrap">${ingotSVG()}</div>
        <div class="tr-side">
          <p class="tr-k">Weight lost · ${START} → ${GOAL} lb</p>
          <h2 class="tr-pct" id="tr-h"><span id="tr-num">0</span><small>%</small></h2>
          <p class="tr-stage" id="tr-stage">${stage(0)}</p>
          <div class="tr-bar" role="progressbar" aria-label="Weight lost toward the goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
            <i id="tr-fill"></i>${[25, 50, 75].map((v) => `<b style="left:${v}%"></b>`).join('')}
          </div>
          <div class="tr-scale"><span>0%</span><span>25</span><span>50</span><span>75</span><span>100%</span></div>
          <div class="tr-stats">
            <div><small>Lost</small><strong>${lb(lost)}<em> lb</em></strong></div>
            <div><small>To go</small><strong>${lb(togo)}<em> lb</em></strong></div>
            <div><small>7-day average</small><strong>${L.w == null ? '—' : lb(L.w)}<em> lb</em></strong></div>
          </div>
          ${L.w == null && !L.demo ? '<p class="tr-note">Log your weight in Progress &amp; weight → Log a day (or sync it from Apple Health) and the gold starts to pour in.</p>' : ''}
        </div>
      </section>
      <section class="fx-card tr-ms" aria-labelledby="tr-ms-h">
        <h2 class="fx-h2" id="tr-ms-h">Milestones</h2>
        <ol>${MS.map(([v, t]) => `<li class="${pct >= v && (v > 0 || pct > 0) ? 'on' : ''}"><span class="tr-dot" aria-hidden="true"></span><b>${v}%</b><span>${t}</span><small>${lb(START - SPAN * v / 100)} lb</small></li>`).join('')}</ol>
      </section>`;
    run(target, {paint: ingotPaint});
  }

  function run(target, V) {
    const num = $('tr-num'), fill = $('tr-fill'), st = $('tr-stage');
    const show = (p, c) => { const v = Math.round(p * 1000) / 10; num.textContent = v % 1 ? v.toFixed(1) : String(v); fill.style.width = (p * 100) + '%'; st.textContent = stage(v); return V.paint(p, c); };
    const end = () => { if (V.done) V.done(target); if (target >= 1) document.querySelector('.tr-hero')?.classList.add('glow'); };
    if (still() || target <= 0) { show(target, {now: 0, flowing: false, k: 1}); end(); return; }
    const dur = 1400 + 1800 * target, t0 = performance.now();
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), p = target * ease(k), flowing = k < 1;
      const g = show(p, {now, flowing, k});
      if (flowing) raf = requestAnimationFrame(step);
      else end();
    };
    raf = requestAnimationFrame(step);
  }

  window.addEventListener('lk:page', (e) => { if (e.detail === 'trust') render(); else cancelAnimationFrame(raf); });
  window.LK = window.LK || {}; LK.trust = {render, level};
})();
