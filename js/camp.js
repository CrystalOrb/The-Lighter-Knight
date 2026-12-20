/*
 * camp.js — "The Camp" page (#camp): sleep and water.
 * - Sleep: bedtime + wake time (hours worked out for you) and how rested you feel. Log it on the day you wake up.
 * - Water: quick buttons toward a daily goal.
 * - Today's goals card: shows whether the sleep and water goals were hit.
 * Saved in localStorage key lighter-knight.camp.v1.
 */
(function () {
  const KEY = 'lighter-knight.camp.v1';
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const todayISO = () => iso(new Date());
  const longDate = (s) => parse(s).toLocaleDateString(undefined, {weekday: 'long', month: 'long', day: 'numeric'});
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const RESTED = ['Wrecked', 'Tired', 'Okay', 'Good', 'Great'];

  const fresh = () => ({goals: {sleep: 7.5, water: 100}, days: {}});
  let S;
  try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { S = fresh(); }
  S.goals = Object.assign(fresh().goals, S.goals || {});
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  let day = todayISO();
  const rec = (d) => S.days[d] || {};
  const ensure = (d) => (S.days[d] = S.days[d] || {});
  const hoursOf = (r) => {
    if (!r.bed || !r.wake) return null;
    const [bh, bm] = r.bed.split(':').map(Number), [wh, wm] = r.wake.split(':').map(Number);
    let m = (wh * 60 + wm) - (bh * 60 + bm); if (m <= 0) m += 1440;
    return m / 60;
  };
  const hm = (h) => (h == null ? '—' : `${Math.floor(h)} h ${pad(Math.round((h % 1) * 60))} min`);
  // sleep hours for a day: the Camp entry, or else what the Health tab synced from the Apple Watch
  const sleepH = (d) => { const h = hoursOf(rec(d)); if (h != null) return h; const L = window.LK && LK.health; return L ? L.sleep(d) : null; };
  const sleepOK = (d) => { const h = sleepH(d); return h != null && h >= S.goals.sleep - 1e-6; };
  const waterOK = (d) => (rec(d).water || 0) >= S.goals.water;


  // ---- rendering ----
  function render() {
    const d = $('cp-date'); if (d) d.value = day;
    renderShine(); renderSleep(); renderWater(); renderWeek(); renderGoals();
  }
  function renderShine() {
    const el = $('cp-shine'); if (!el) return;
    const s = sleepOK(day), w = waterOK(day), lvl = (s ? 1 : 0) + (w ? 1 : 0), isToday = day === todayISO();
    const title = lvl === 2 ? 'Both goals hit' : lvl ? `${s ? 'Sleep' : 'Water'} goal hit` : (isToday ? 'Goals for today' : 'Goals not hit');
    el.className = 'hd-card cp-shine lvl' + lvl;
    el.innerHTML = `<div class="cp-shine-row"><div class="cp-gem" aria-hidden="true">${lvl === 2 ? '✓' : lvl ? '½' : '○'}</div><div>
        <h2 class="hd-h">${title}</h2>
        <p class="mp-sub">${isToday ? 'Today' : `On ${esc(longDate(day))}`}: ${S.goals.sleep} hours of sleep and ${S.goals.water} oz of water.</p></div></div>
      <div class="cp-badges"><span class="cp-badge${s ? ' ok' : ''}">${s ? '✓' : '○'} Sleep ${S.goals.sleep} h</span><span class="cp-badge${w ? ' ok' : ''}">${w ? '✓' : '○'} Water ${S.goals.water} oz</span></div>`;
  }
  function renderSleep() {
    const el = $('cp-sleep'); if (!el) return;
    const r = rec(day), h = hoursOf(r), pct = h == null ? 0 : Math.min(100, h / S.goals.sleep * 100);
    el.innerHTML = `<div class="mp-sec-h"><h2 class="hd-h">Sleep</h2><span class="mp-sub">Goal ${S.goals.sleep} h</span></div>
      <p class="mp-sub">Log last night's sleep on the day you wake up.</p>
      <div class="cp-times"><label class="hd-field">Went to bed<input class="hd-in" type="time" id="cp-bed" value="${r.bed || ''}"></label>
        <label class="hd-field">Woke up<input class="hd-in" type="time" id="cp-wake" value="${r.wake || ''}"></label></div>
      <div class="cp-big"><b>${hm(h)}</b>${h != null ? `<span class="mp-sub">${h >= S.goals.sleep ? 'Goal hit ✓' : `${hm(S.goals.sleep - h)} short of your goal`}</span>` : ''}</div>
      <div class="hd-bar cp-bar" role="meter" aria-label="Sleep toward goal" aria-valuemin="0" aria-valuemax="${S.goals.sleep}" aria-valuenow="${h == null ? 0 : h.toFixed(1)}"><div class="f" style="width:${pct}%"></div></div>
      <div class="cp-rested"><span class="mp-sub" id="cp-rested-l">How rested do you feel?</span>
        <div class="hd-chips" role="group" aria-labelledby="cp-rested-l">${RESTED.map((n, i) => `<button type="button" class="hd-chip" data-act="rested" data-q="${i + 1}" aria-pressed="${r.q === i + 1}">${n}</button>`).join('')}</div></div>
      ${r.bed || r.wake ? '<button type="button" class="hd-btn ghost cp-clear" data-act="sleep-clear">Clear sleep</button>' : ''}`;
  }
  // "Reset to 0" while there is water; right after a reset, "Undo" for a few seconds
  function undoBtn(d, cls, w) {
    const was = lastReset && lastReset.d === d ? lastReset.v : null;
    if (was != null) return `<button type="button" class="${cls} lk-undo" data-act="water-undo" aria-label="Undo reset, back to ${was} ounces">↶ Undo (${was} oz)</button><span class="hd-sr" role="status">Water reset to 0. Undo is available for a few seconds.</span>`;
    return w ? `<button type="button" class="${cls}" data-act="water-reset" aria-label="Reset water to 0 ounces">Reset to 0</button>` : '';
  }
  LK.waterUndoBtn = undoBtn;
  function renderWater() {
    const el = $('cp-water'); if (!el) return;
    const w = rec(day).water || 0, g = S.goals.water, pct = Math.min(100, w / g * 100);
    el.innerHTML = `<div class="mp-sec-h"><h2 class="hd-h">Water</h2><span class="mp-sub">Goal ${g} oz</span></div>
      <div class="cp-water-row">
        <div class="cp-glass" role="meter" aria-label="Water toward goal" aria-valuemin="0" aria-valuemax="${g}" aria-valuenow="${w}" aria-valuetext="${w} of ${g} ounces">${LK.glass('cp', w / g, 96, 134)}<span>${Math.round(pct)}%</span></div>
        <div><div class="cp-big"><b>${w} oz</b><span class="mp-sub">${w >= g ? 'Goal hit ✓' : `${g - w} oz to go`}</span></div>
          <div class="cp-add">${[[8, 'Glass'], [16, 'Bottle'], [24, 'Big bottle']].map(([oz, n]) => `<button type="button" class="hd-btn" data-act="water" data-oz="${oz}">+${oz} oz <small>${n}</small></button>`).join('')}
            <button type="button" class="hd-btn ghost" data-act="water" data-oz="-8" ${w ? '' : 'disabled'}>−8 oz</button>
            ${undoBtn(day, 'hd-btn ghost', w)}</div></div>
      </div>`;
    LK.glassFill(el);
  }
  function renderWeek() {
    const el = $('cp-week'); if (!el) return;
    const days = Array.from({length: 7}, (_, i) => addDays(day, i - 6));
    const maxH = Math.max(S.goals.sleep + 1, ...days.map((d) => hoursOf(rec(d)) || 0));
    const maxW = Math.max(S.goals.water * 1.2, ...days.map((d) => rec(d).water || 0));
    const col = (d) => {
      const h = hoursOf(rec(d)), w = rec(d).water || 0, lvl = (sleepOK(d) ? 1 : 0) + (waterOK(d) ? 1 : 0);
      return `<li${d === day ? ' class="sel"' : ''}><div class="cp-cols" aria-hidden="true"><i class="s" style="height:${(h || 0) / maxH * 100}%"></i><i class="w" style="height:${w / maxW * 100}%"></i></div>
        <b>${DOW[parse(d).getDay()]}</b><small>${lvl === 2 ? '✓✓' : lvl ? '✓' : '·'}</small>
        <span class="hd-sr">${DOW[parse(d).getDay()]}: sleep ${hm(h)}, water ${w} ounces${lvl ? ', ' + (lvl === 2 ? 'both goals hit' : 'one goal hit') : ''}</span></li>`;
    };
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
    const hs = days.map((d) => hoursOf(rec(d))).filter((x) => x != null), ws = days.map((d) => rec(d).water).filter((x) => x);
    el.innerHTML = `<div class="mp-sec-h"><h2 class="hd-h">Last 7 days</h2><span class="mp-sub cp-key"><i class="s"></i>Sleep <i class="w"></i>Water</span></div>
      <ul class="cp-chart">${days.map(col).join('')}</ul>
      <p class="mp-sub">Average sleep ${hm(avg(hs))} · average water ${ws.length ? Math.round(avg(ws)) + ' oz' : '—'} · ✓ = a goal hit that day</p>`;
  }
  function renderGoals() {
    const el = $('cp-goals'); if (!el) return;
    el.innerHTML = `<h2 class="hd-h">Goals</h2>
      <div class="cp-times"><label class="hd-field">Sleep goal (hours)<input class="hd-in" type="number" id="cp-g-sleep" inputmode="decimal" min="4" max="12" step="0.25" value="${S.goals.sleep}"></label>
        <label class="hd-field">Water goal (oz)<input class="hd-in" type="number" id="cp-g-water" inputmode="numeric" min="16" max="300" step="4" value="${S.goals.water}"></label></div>
      <p class="mp-sub">A common rule of thumb for water is about half your body weight in ounces; more on run days and hot days.</p>`;
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  // ---- events ----
  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'day-prev') { day = addDays(day, -1); render(); }
    else if (a === 'day-next') { day = addDays(day, 1); render(); }
    else if (a === 'day-today') { day = todayISO(); render(); }
    else if (a === 'water') { const r = ensure(day); r.water = Math.max(0, (r.water || 0) + +b.dataset.oz); save(); renderWater(); renderShine(); renderWeek(); }
    else if (a === 'water-reset') { resetWater(day); const u = document.querySelector('#cp-water [data-act="water-undo"]'); if (u) u.focus(); }
    else if (a === 'water-undo') { undoReset(); const r = document.querySelector('#cp-water [data-act="water-reset"]'); if (r) r.focus(); }
    else if (a === 'rested') { const r = ensure(day); r.q = r.q === +b.dataset.q ? null : +b.dataset.q; save(); renderSleep(); }
    else if (a === 'sleep-clear') { const r = ensure(day); delete r.bed; delete r.wake; delete r.q; save(); render(); }
  }
  function onChange(e) {
    const t = e.target;
    if (t.id === 'cp-date' && t.value) { day = t.value; render(); }
    else if (t.id === 'cp-bed' || t.id === 'cp-wake') { const r = ensure(day); r[t.id === 'cp-bed' ? 'bed' : 'wake'] = t.value || undefined; save(); renderSleep(); renderShine(); renderWeek(); const f = $(t.id); if (f) f.focus(); }
    else if (t.id === 'cp-g-sleep') { const v = parseFloat(t.value); if (v >= 4 && v <= 12) { S.goals.sleep = v; save(); render(); } }
    else if (t.id === 'cp-g-water') { const v = parseInt(t.value, 10); if (v >= 16 && v <= 300) { S.goals.water = v; save(); render(); } }
  }

  function start() {
    const page = $('camp-page');
    if (!page) return;
    page.addEventListener('click', onClick);
    page.addEventListener('change', onChange);
    window.addEventListener('lk:page', (e) => { if (e.detail === 'camp') render(); });
  }
  // ---- reset water to 0, with a short-lived undo (shared with the Today page) ----
  let lastReset = null, resetTimer = 0;
  function resetWater(d) {
    const r = ensure(d), prev = r.water || 0; if (!prev) return;
    r.water = 0; save(); lastReset = {d, v: prev};
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => { lastReset = null; refreshAll(); }, 8000);
    refreshAll();
  }
  function undoReset() {
    if (!lastReset) return; const r = ensure(lastReset.d); r.water = lastReset.v; save();
    lastReset = null; clearTimeout(resetTimer); refreshAll();
  }
  function refreshAll() {
    // if the Undo button had keyboard focus when it goes away, put focus on that box's first water button
    const a = document.activeElement, box = a && a.dataset && a.dataset.act === 'water-undo' ? a.closest('#cp-water, #td-water') : null;
    render(); window.dispatchEvent(new CustomEvent('lk:water'));
    if (box && !document.activeElement.closest('#cp-water, #td-water')) { const id = box.id, b = document.querySelector(`#${id} [data-act="water-reset"], #${id} [data-act="water"]`); if (b) b.focus(); }
  }
  window.LK = window.LK || {};
  LK.camp = {
    water: (d) => rec(d || todayISO()).water || 0,
    goals: () => S.goals,
    sleep: (d) => sleepH(d || todayISO()),
    addWater: (oz, d) => { const r = ensure(d || todayISO()); r.water = Math.max(0, (r.water || 0) + oz); save(); render(); return r.water; },
    resetWater: (d) => resetWater(d || todayISO()),
    undoReset,
    lastReset: (d) => (lastReset && lastReset.d === (d || todayISO()) ? lastReset.v : null),
    refresh: () => render()
  };
  window.lighterKnight = Object.assign(window.lighterKnight || {}, {
    exportCamp: () => JSON.stringify(S, null, 2),
    importCamp: (text) => { S = Object.assign(fresh(), JSON.parse(text) || {}); S.goals = Object.assign(fresh().goals, S.goals || {}); save(); render(); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
