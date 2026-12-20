/*
 * health.js — the Health tab (#health): steps, sleep, resting heart rate, active calories and weight,
 * with goals and 14-day charts.
 * Apple Watch / Apple Health: a web app can't read Apple Health directly, so an Apple Shortcut called
 * "Lighter Health" reads today's numbers and copies one line of text, like
 *   LK|steps=12034|sleep=7 hr 25 min|rhr=61|active=540|weight=229.4
 * "Sync from Apple Health" runs the Shortcut; "Paste health data" reads that line back in.
 * The same line also works in the address (#health?steps=12034&sleep=7.4), or typed in by hand.
 * Synced steps, active calories and weight also go into The Journey's day log (weight only if you hadn't entered one).
 * Saved in localStorage key lk.health.v1.
 */
(function () {
  const {$, esc, today, addDays, fmt, parse} = LK;
  const SHORTCUT = 'Lighter Health';
  const fresh = () => ({goals: {steps: 15500, sleep: 7.5, active: 600}, days: {}});
  const st = LK.store('lk.health.v1', fresh);
  st.S.goals = Object.assign(fresh().goals, st.S.goals || {});
  let day = today(), pasteOpen = false, lastMsg = '';
  const F = [
    {k: 'steps', label: 'Steps', unit: '', icon: '👟', fmt: (v) => Math.round(v).toLocaleString()},
    {k: 'sleep', label: 'Sleep', unit: 'h', icon: '🌙', fmt: (v) => `${Math.floor(v)} h ${String(Math.round((v % 1) * 60)).padStart(2, '0')} min`},
    {k: 'rhr', label: 'Resting heart rate', unit: 'bpm', icon: '❤️', fmt: (v) => Math.round(v) + ' bpm'},
    {k: 'active', label: 'Active calories', unit: 'cal', icon: '🔥', fmt: (v) => Math.round(v).toLocaleString() + ' cal'},
    {k: 'weight', label: 'Weight', unit: 'lb', icon: '⚖️', fmt: (v) => (Math.round(v * 10) / 10) + ' lb'}
  ];
  const rec = (d) => st.S.days[d] || {};

  // ---- reading the Shortcut's text ----
  const ALIAS = {steps: 'steps', step: 'steps', stepcount: 'steps', sleep: 'sleep', asleep: 'sleep', rhr: 'rhr', resting: 'rhr', restingheartrate: 'rhr', hr: 'rhr', heart: 'rhr',
    active: 'active', activeenergy: 'active', activecal: 'active', calories: 'active', move: 'active', weight: 'weight', bodymass: 'weight', date: 'date'};
  function sleepHours(raw) {
    const s = String(raw).toLowerCase();
    const h = s.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/), m = s.match(/(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes)\b/);
    if (h || m) return (h ? +h[1] : 0) + (m ? +m[1] / 60 : 0);
    const c = s.match(/^(\d+):(\d{2})/); if (c) return +c[1] + +c[2] / 60;
    const n = parseFloat(s); if (!isFinite(n)) return null;
    return n > 1440 ? n / 3600 : n > 24 ? n / 60 : n; // seconds, minutes or hours
  }
  function parseLine(text) {
    const out = {}; const s = String(text || '').trim(); if (!s) return out;
    if (s[0] === '{') { try { const o = JSON.parse(s); Object.keys(o).forEach((k) => { out[k.toLowerCase()] = o[k]; }); } catch (e) {} }
    else s.replace(/^LK\s*[|:]?/i, '').split(/[|&;\n]/.test(s.replace(/^LK\s*[|:]?/i, '')) ? /[|&;\n]+/ : /,(?!\d{3}\b)/).forEach((part) => { const m = part.match(/^\s*([a-z ]+?)\s*[=:]\s*(.+?)\s*$/i); if (m) out[m[1].toLowerCase().replace(/\s+/g, '')] = m[2]; });
    const r = {};
    for (const k in out) {
      const key = ALIAS[k]; if (!key) continue;
      if (key === 'date') { if (/^\d{4}-\d{2}-\d{2}$/.test(out[k])) r.date = out[k]; continue; }
      const v = key === 'sleep' ? sleepHours(out[k]) : parseFloat(String(out[k]).replace(/,/g, ''));
      if (v != null && isFinite(v) && v >= 0) r[key] = Math.round(v * 100) / 100;
    }
    return r;
  }
  async function ingest(vals, src) {
    const d = vals.date || today(); delete vals.date;
    const keys = Object.keys(vals); if (!keys.length) return null;
    st.S.days[d] = Object.assign({}, rec(d), vals, {src: src || 'Apple Health', at: Date.now()});
    st.save();
    try { await LK.logDay(d, {steps: vals.steps != null ? Math.round(vals.steps) : null, active_cal: vals.active != null ? Math.round(vals.active) : null, weight_lb: vals.weight != null ? vals.weight : null}, {keep: ['weight_lb']}); } catch (e) {}
    lastMsg = `Saved for ${d === today() ? 'today' : fmt(d)}: ` + keys.map((k) => { const f = F.find((x) => x.k === k); return f ? `${f.label.toLowerCase()} ${f.fmt(vals[k])}` : ''; }).filter(Boolean).join(', ') + '.';
    return {d, keys};
  }

  // ---- charts: 14 days of bars ----
  function bars(key, goal, color) {
    const days = Array.from({length: 14}, (_, i) => addDays(day, i - 13));
    const vals = days.map((d) => rec(d)[key]);
    const max = Math.max(goal || 0, ...vals.filter((v) => v != null)) || 1;
    const W = 280, H = 90, bw = W / 14;
    const g = goal ? `<line x1="0" x2="${W}" y1="${(H - goal / max * H).toFixed(1)}" y2="${(H - goal / max * H).toFixed(1)}" stroke="#E9E2D3" stroke-dasharray="4 4" stroke-width="1.5"/>` : '';
    return `<svg viewBox="0 0 ${W} ${H + 16}" class="hl-bars" role="img" aria-label="${esc(F.find((f) => f.k === key).label)}, last 14 days">${g}${vals.map((v, i) => v == null ? '' : `<rect x="${(i * bw + 2).toFixed(1)}" y="${(H - v / max * H).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${Math.max(1, v / max * H).toFixed(1)}" rx="3" fill="${goal && v >= goal ? '#A9C08A' : color}"/>`).join('')}
      ${days.map((d, i) => (i % 2 ? '' : `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H + 13}" text-anchor="middle">${parse(d).getDate()}</text>`)).join('')}</svg>`;
  }

  function render() {
    const page = $('health-page'); if (!page || page.hidden) return;
    LK.keep(page, () => {
      const r = rec(day), g = st.S.goals, isT = day === today();
      $('hl-eyebrow').textContent = fmt(day, {weekday: 'long', month: 'long', day: 'numeric'});
      $('hl-date').value = day;
      $('hl-sync').innerHTML = `<p class="fx-qk"><span aria-hidden="true">⌚ </span>Apple Watch &amp; Health</p>
        <h2 class="fx-qt">${r.at ? 'Synced ' + new Date(r.at).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'}) : isT ? 'Not synced yet today' : 'No data for this day'}</h2>
        <p class="fx-qm">Tap Sync to run your “${SHORTCUT}” Shortcut. When it's done, come back here and tap Paste.</p>
        <div class="hl-sync-btns"><a class="fx-btn fx-big" href="shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}" data-act="ran">1 · Sync from Apple Health</a>
          <button type="button" class="fx-btn fx-big alt" data-act="paste">2 · Paste health data</button></div>
        ${pasteOpen ? `<label class="fx-field hl-paste">Paste the text from the Shortcut here<textarea class="fx-in" id="hl-paste-t" rows="2" placeholder="LK|steps=12034|sleep=7 hr 25 min|rhr=61|active=540|weight=229.4"></textarea></label><button type="button" class="fx-ghost" data-act="save-paste">Save</button>` : ''}
        <p class="fx-msg" role="status">${esc(lastMsg)}</p>`;
      $('hl-tiles').innerHTML = F.map((f) => {
        const v = r[f.k], goal = g[f.k];
        const frac = v != null && goal ? v / goal : 0;
        return `<div class="fx-stat hl-tile"><span class="hl-ic" aria-hidden="true">${f.icon}</span><small>${f.label}</small><b>${v != null ? esc(f.fmt(v)) : '—'}</b>
          ${goal ? `<div class="hl-bar" role="img" aria-label="${Math.round(frac * 100)}% of goal"><i style="width:${Math.min(100, frac * 100).toFixed(0)}%" class="${frac >= 1 ? 'ok' : ''}"></i></div><small>Goal ${f.k === 'sleep' ? goal + ' h' : goal.toLocaleString()}</small>` : ''}</div>`;
      }).join('');
      $('hl-charts').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Last 14 days</h2><span class="fx-sub">green = goal hit · dashed line = goal</span></div>
        <div class="hl-chartgrid"><div><h3 class="fx-mini">Steps</h3>${bars('steps', g.steps, '#E9875A')}</div><div><h3 class="fx-mini">Sleep (hours)</h3>${bars('sleep', g.sleep, '#9C86AE')}</div>
        <div><h3 class="fx-mini">Active calories</h3>${bars('active', g.active, '#E9E2D3')}</div><div><h3 class="fx-mini">Resting heart rate</h3>${bars('rhr', 0, '#C77B6B')}</div></div>`;
      $('hl-manual').innerHTML = `<details><summary><h2 class="fx-h2">Type numbers in yourself</h2><span class="fx-sub">for ${isT ? 'today' : esc(fmt(day))}</span></summary>
        <form class="hl-form" id="hl-form">${F.map((f) => `<label class="fx-field">${f.label}${f.k === 'sleep' ? ' (hours)' : f.unit ? ` (${f.unit})` : ''}<input class="fx-in" name="${f.k}" type="number" inputmode="decimal" min="0" step="${f.k === 'sleep' || f.k === 'weight' ? '0.1' : '1'}" value="${r[f.k] != null ? r[f.k] : ''}"></label>`).join('')}
        <button class="fx-btn" type="submit">Save</button></form>
        <h3 class="fx-mini hl-gh">Goals</h3><div class="hl-form">
          <label class="fx-field">Steps a day<input class="fx-in" data-goal="steps" type="number" inputmode="numeric" min="1000" step="500" value="${g.steps}"></label>
          <label class="fx-field">Sleep (hours)<input class="fx-in" data-goal="sleep" type="number" inputmode="decimal" min="4" max="12" step="0.25" value="${g.sleep}"></label>
          <label class="fx-field">Active calories<input class="fx-in" data-goal="active" type="number" inputmode="numeric" min="50" step="25" value="${g.active}"></label></div></details>`;
    });
  }

  async function paste() {
    let text = '';
    try { if (navigator.clipboard && navigator.clipboard.readText) text = await navigator.clipboard.readText(); } catch (e) { text = ''; }
    const vals = parseLine(text);
    if (Object.keys(vals).filter((k) => k !== 'date').length) { await ingest(vals); pasteOpen = false; render(); LK.toast('Apple Health data saved'); return; }
    pasteOpen = true; lastMsg = text ? 'That text didn’t look like health numbers. Paste it below to check.' : 'Couldn’t read the clipboard. Paste the text below instead.';
    render(); const t = $('hl-paste-t'); if (t) t.focus();
  }

  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'prev') { day = addDays(day, -1); lastMsg = ''; render(); }
    else if (a === 'next') { day = addDays(day, 1); lastMsg = ''; render(); }
    else if (a === 'today') { day = today(); lastMsg = ''; render(); }
    else if (a === 'paste') paste();
    else if (a === 'save-paste') { const vals = parseLine(($('hl-paste-t') || {}).value); if (!Object.keys(vals).length) { lastMsg = 'No numbers found in that text.'; render(); return; } ingest(vals).then(() => { pasteOpen = false; render(); }); }
  }
  function onChange(e) {
    const t = e.target;
    if (t.id === 'hl-date' && t.value) { day = t.value; render(); }
    else if (t.dataset.goal) { const v = parseFloat(t.value); if (v > 0) { st.S.goals[t.dataset.goal] = v; st.save(); render(); } }
  }
  function onSubmit(e) {
    if (e.target.id !== 'hl-form') return; e.preventDefault();
    const f = e.target, vals = {date: day};
    F.forEach((x) => { const v = parseFloat(f[x.k].value); if (isFinite(v) && v >= 0) vals[x.k] = v; });
    ingest(vals, 'typed in').then(() => render());
  }
  // Shortcut or link opened the app with numbers in the address: #health?steps=…&sleep=…
  async function fromHash() {
    const h = location.hash; const i = h.indexOf('?'); if (!h.startsWith('#health') || i < 0) return;
    const vals = parseLine(h.slice(i + 1).replace(/&/g, '|').replace(/\+/g, ' ').split('|').map(decodeURIComponent).join('|'));
    history.replaceState(null, '', '#health');
    if (Object.keys(vals).filter((k) => k !== 'date').length) { await ingest(vals); LK.toast('Apple Health data saved'); render(); }
  }

  // used by the counters on Workout & Health → Habits: set one number for a day (steps also go into the day log)
  function setVal(d, k, v) {
    d = d || today(); const r = st.S.days[d] = Object.assign({}, st.S.days[d] || {});
    if (v == null || !isFinite(v)) delete r[k]; else r[k] = v;
    st.save(); render();
    if (k === 'steps') { try { LK.logDay(d, {steps: v == null ? null : Math.round(v)}); } catch (e) {} }
  }
  LK.health = {set: setVal, day: (d) => rec(d || today()), goals: () => st.S.goals, sleep: (d) => (rec(d).sleep != null ? rec(d).sleep : null), fields: F, shortcut: SHORTCUT, paste};
  LK.register('health', st, fresh, render);
  function start() {
    const p = $('health-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('change', onChange); p.addEventListener('submit', onSubmit);
    LK.onPage('health', () => { fromHash(); render(); });
    fromHash();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
