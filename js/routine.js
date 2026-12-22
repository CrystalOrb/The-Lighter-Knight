/*
 * routine.js — the Daily list (Dec 2026). It was on Body → Habits too until that page was removed (Dec 22 2026);
 *   now it is drawn only on Today (#rt-today). The Habits-page code below is idle (its elements are gone).
 *   a big, long box with every half hour from 6:00 AM to 10:30 PM. Write what you do at each time (the list repeats every day)
 *   and tick the round check as you finish each one. The day (top right of the box) moves with ‹ ›.
 *   Beside it: counters for water (tap the glass for +8 oz), steps and miles ran, for the same day.
 * The same Daily list is also on Today (#rt-today, Dec 21 2026): one saved list, drawn in both places, so ticking or typing
 * in one shows in the other. Each copy has its own day (Today's copy goes back to today whenever Today opens).
 * Saved in localStorage key lk.routine.v1: {items: {'06:00': 'Stretch'}, done: {'2026-12-20': {'06:00': 1}}, miles: {'2026-12-20': 2.5}, hide: {'06:30': 1}}.
 * "Edit times" (Dec 22 2026): remove times you don't use (saved in hide; what was written there is kept) and add them back.
 * Water lives in The Camp (LK.camp), steps in Health (LK.health).
 */
(function () {
  const {$, esc, today, addDays, fmt} = LK;
  const fresh = () => ({items: {}, done: {}, miles: {}, hide: {}});
  const st = LK.store('lk.routine.v1', fresh);
  let day = today();      // the Habits page's day
  let tday = today();     // the day shown in Today's copy
  // the two copies of the Daily list: where they draw, the id prefix for their inputs, and their day
  const BOX = {
    habits: {id: 'rt-box', pfx: 'rt', get: () => day, set: (d) => { day = d; }, edit: false},
    today: {id: 'rt-today', pfx: 'rtt', get: () => tday, set: (d) => { tday = d; }, edit: false}
  };
  const which = (el) => (el.closest('#rt-today') ? BOX.today : BOX.habits);
  let saveT = 0;

  // every half hour, 6:00 AM to 10:30 PM
  const SLOTS = []; for (let m = 6 * 60; m <= 22 * 60 + 30; m += 30) SLOTS.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  const t12 = (s) => { const [h, m] = s.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const isDone = (d, s) => !!(st.S.done[d] && st.S.done[d][s]);
  const hidden = (s) => !!(st.S.hide && st.S.hide[s]);
  const shown = () => SLOTS.filter((s) => !hidden(s));
  const filled = () => shown().filter((s) => (st.S.items[s] || '').trim());
  function setHidden(s, on) {
    const h = st.S.hide = st.S.hide || {};
    if (on) h[s] = 1; else delete h[s];
    st.save();
  }
  const nowSlot = () => { const n = new Date(), m = n.getHours() * 60 + n.getMinutes(); let cur = null; for (const s of shown()) { const [h, mm] = s.split(':').map(Number); if (h * 60 + mm <= m) cur = s; } return cur; };
  function setDone(d, s, on) {
    const x = st.S.done[d] = st.S.done[d] || {};
    if (on) x[s] = 1; else delete x[s];
    if (!Object.keys(x).length) delete st.S.done[d];
    st.save();
  }
  const fmtMi = (v) => (Math.round((v || 0) * 100) / 100).toString();

  // ---- the big list ----
  function renderBox(B = BOX.habits) {
    const box = $(B.id); if (!box) return;
    const day = B.get(), P = B.pfx, onToday = B === BOX.today;
    const ol0 = box.querySelector('.rt-list'), st0 = ol0 ? ol0.scrollTop : null; // phones: the list scrolls inside its box; keep its place on redraw
    LK.keep(box, () => {
      const t = today(), f = filled(), n = f.filter((s) => isDone(day, s)).length, now = day === t ? nowSlot() : null;
      box.innerHTML = `<div class="rt-head"><div><h2 class="fx-h2" id="${P}-h">Daily list</h2><p class="fx-sub">${f.length ? `${n} of ${f.length} done` : 'Write what you do at each time. The list repeats every day.'}</p></div>
          <div class="rt-day"><button type="button" class="fx-round sm" data-act="rt-prev" aria-label="Previous day">‹</button>
            <p class="rt-date" aria-live="polite"><b>${esc(fmt(day, {weekday: 'long'}))}</b><span>${esc(fmt(day, {month: 'short', day: 'numeric', year: 'numeric'}))}</span></p>
            <button type="button" class="fx-round sm" data-act="rt-next" aria-label="Next day">›</button>
            ${day !== t ? '<button type="button" class="fx-ghost sm" data-act="rt-today">Today</button>' : ''}</div></div>
        <div class="rt-edbar">${B.edit ? `<p class="rt-edhint">Tap <b>Remove</b> on any time you don't use. Removed times keep what you wrote, so you can add them back.</p>${Object.keys(st.S.hide || {}).length ? '<button type="button" class="fx-ghost sm" data-act="rt-showall">Add all back</button>' : ''}<button type="button" class="fx-btn sm" data-act="rt-edit" aria-pressed="true">Done</button>` : `<button type="button" class="fx-ghost sm" data-act="rt-edit" aria-pressed="false">Edit times${Object.keys(st.S.hide || {}).length ? ` · ${Object.keys(st.S.hide).length} removed` : ''}</button>`}</div>
        ${f.length ? `<span class="td-pbar rt-bar" aria-hidden="true"><i class="ok" style="width:${(n / f.length * 100).toFixed(0)}%"></i></span>` : ''}
        <ol class="rt-list${B.edit ? ' rt-editing' : ''}">${B.edit ? SLOTS.map((s) => {
          const v = st.S.items[s] || '', off = hidden(s);
          return `<li class="rt-row rt-ed${off ? ' off' : ''}"><span class="rt-time">${t12(s)}</span><span class="rt-etxt">${v ? esc(v) : '—'}</span>
            <button type="button" class="fx-ghost sm rt-x" data-act="rt-hide" data-slot="${s}" aria-label="${off ? 'Add back' : 'Remove'} ${t12(s)}">${off ? '+ Add back' : 'Remove'}</button></li>`;
        }).join('') : shown().map((s) => {
          const v = st.S.items[s] || '', on = isDone(day, s);
          // on Today the round check comes first, on the left (asked for Dec 21 2026); on Habits it stays on the right
          const circ = `<label class="lk-circ"><input type="checkbox" data-rtcheck="${s}" ${on ? 'checked' : ''}><span aria-hidden="true"></span><span class="hd-sr">${t12(s)}${v ? ' ' + esc(v) : ''} done</span></label>`;
          return `<li class="rt-row${on ? ' on' : ''}${s === now ? ' now' : ''}${v ? '' : ' empty'}">${onToday ? circ : ''}<span class="rt-time">${t12(s)}</span>
            <label class="hd-sr" for="${P}-i-${s}">What at ${t12(s)}</label><input class="rt-in" id="${P}-i-${s}" data-rtitem="${s}" value="${esc(v)}" maxlength="80" placeholder="—" autocomplete="off">
            ${onToday ? '' : circ}</li>`;
        }).join('')}</ol>`;
    });
    const ol = box.querySelector('.rt-list');
    if (ol && ol.scrollHeight > ol.clientHeight + 4) {
      if (st0 != null && st0 > 0) ol.scrollTop = st0;
      else { const r = ol.querySelector('.rt-row.now'); if (r) ol.scrollTop = Math.max(0, r.offsetTop - 8); }
    }
  }

  // ---- counters beside it: water, steps, miles ran ----
  function renderSide() {
    const el = $('rt-side'); if (!el) return;
    LK.keep(el, () => {
      const C = LK.camp, H = LK.health;
      const w = C ? C.water(day) : 0, wg = C ? C.goals().water : 100, wf = Math.min(1, w / wg);
      const steps = H && H.day(day).steps != null ? Math.round(H.day(day).steps) : 0, sg = H ? H.goals().steps : 15500;
      const mi = st.S.miles[day] || 0;
      el.innerHTML = `<section class="fx-card rt-ct rt-water" aria-labelledby="rt-w-h"><div class="fx-h"><h2 class="fx-h2" id="rt-w-h">Water</h2><span class="fx-sub">${w >= wg ? 'Goal hit ✓' : `${wg - w} oz to go`}</span></div>
          <div class="lk-wc"><button type="button" class="rt-cup lk-wc-cup" data-act="rt-water" aria-label="Add 8 ounces of water. Now ${w} of ${wg} ounces">${LK.glass('rt', wf, 150, 210)}<span class="rt-plus" aria-hidden="true">+8 oz</span></button>
            <b class="td-big">${w} <small>of ${wg} oz</small></b><p class="fx-sub">Tap the glass to add 8 oz.</p>
            <div class="fx-row lk-wc-row">${w ? '<button type="button" class="fx-ghost sm" data-act="rt-water-minus" aria-label="Take away 8 ounces">−8 oz</button>' : ''}${LK.waterUndoBtn ? LK.waterUndoBtn(day, 'fx-ghost sm', w) : ''}</div></div></section>
        <section class="fx-card rt-ct" aria-labelledby="rt-s-h"><div class="fx-h"><h2 class="fx-h2" id="rt-s-h">Steps</h2><span class="fx-sub">goal ${sg.toLocaleString()}</span></div>
          <label class="hd-sr" for="rt-steps">Steps</label><input class="rt-num" id="rt-steps" type="number" inputmode="numeric" min="0" max="200000" step="100" value="${steps}">
          <span class="td-pbar" aria-hidden="true"><i class="ok" style="width:${Math.min(100, steps / sg * 100).toFixed(0)}%"></i></span>
          <div class="fx-row rt-steps"><button type="button" class="fx-ghost sm" data-act="rt-steps" data-n="-500" aria-label="Take away 500 steps">−500</button><button type="button" class="fx-ghost sm" data-act="rt-steps" data-n="500" aria-label="Add 500 steps">+500</button><button type="button" class="fx-btn sm" data-act="rt-steps" data-n="1000" aria-label="Add 1,000 steps">+1,000</button></div></section>
        <section class="fx-card rt-ct" aria-labelledby="rt-m-h"><div class="fx-h"><h2 class="fx-h2" id="rt-m-h">Miles ran</h2></div>
          <label class="hd-sr" for="rt-miles">Miles ran</label><input class="rt-num" id="rt-miles" type="number" inputmode="decimal" min="0" max="100" step="0.1" value="${fmtMi(mi)}">
          <div class="fx-row rt-steps"><button type="button" class="fx-ghost sm" data-act="rt-mi" data-n="-0.5" aria-label="Take away half a mile">−0.5</button><button type="button" class="fx-ghost sm" data-act="rt-mi" data-n="0.5" aria-label="Add half a mile">+0.5</button><button type="button" class="fx-btn sm" data-act="rt-mi" data-n="1" aria-label="Add 1 mile">+1 mi</button></div></section>`;
      LK.glassFill(el);
    });
  }
  // after typing in a time's box: update just the count and bar, so typing and moving between boxes isn't interrupted
  function updateCount(B = BOX.habits) {
    const box = $(B.id); if (!box) return;
    const day = B.get(), f = filled(), n = f.filter((s) => isDone(day, s)).length;
    const sub = box.querySelector('.rt-head .fx-sub'); if (sub) sub.textContent = f.length ? `${n} of ${f.length} done` : 'Write what you do at each time. The list repeats every day.';
    let bar = box.querySelector('.rt-bar');
    if (f.length && !bar) { box.querySelector('.rt-head').insertAdjacentHTML('afterend', '<span class="td-pbar rt-bar" aria-hidden="true"><i class="ok"></i></span>'); bar = box.querySelector('.rt-bar'); }
    if (!f.length && bar) bar.remove();
    else if (bar) bar.firstElementChild.style.width = (n / f.length * 100).toFixed(0) + '%';
  }
  function render() {
    const p = $('habits-page'); if (!LK.live(p)) return;
    renderBox(); renderSide();
  }

  // ---- the copy on Today: the same list, drawn into #rt-today ----
  function renderToday() {
    const page = $('today-page'); if (!LK.live(page)) return;
    renderBox(BOX.today);
  }

  function setMiles(d, v) {
    v = Math.max(0, Math.round((v || 0) * 100) / 100);
    if (v) st.S.miles[d] = v; else delete st.S.miles[d];
    st.save();
    try { LK.logDay(d, {run_mi: v || null}); } catch (e) {}
  }
  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, C = LK.camp, H = LK.health;
    if (a === 'rt-prev' || a === 'rt-next' || a === 'rt-today') {
      const B = which(b); B.set(a === 'rt-today' ? today() : addDays(B.get(), a === 'rt-prev' ? -1 : 1));
      renderBox(B); const f = $(B.id).querySelector(`[data-act="${a}"]`) || $(B.id).querySelector('[data-act="rt-prev"]'); if (f) f.focus();
      return;
    }
    if (a === 'rt-edit' || a === 'rt-hide' || a === 'rt-showall') {
      const B = which(b), box = $(B.id);
      if (a === 'rt-edit') { B.edit = !B.edit; const o = box.querySelector('.rt-list'); if (o) o.scrollTop = 0; } // edit opens at the top; Done goes back to the current time
      else if (a === 'rt-hide') setHidden(b.dataset.slot, !hidden(b.dataset.slot));
      else { st.S.hide = {}; st.save(); }
      const ol = box.querySelector('.rt-list'), keep = ol ? ol.scrollTop : 0;
      renderBox(B);
      const nl = box.querySelector('.rt-list'); if (nl && a === 'rt-hide') nl.scrollTop = keep;
      const f = a === 'rt-hide' ? box.querySelector(`[data-act="rt-hide"][data-slot="${b.dataset.slot}"]`) : box.querySelector('[data-act="rt-edit"]');
      if (f) f.focus();
      if (B === BOX.today) renderBox(BOX.habits); else renderToday();
      return;
    }
    if (a === 'rt-water' && C) { C.addWater(8, day); window.dispatchEvent(new CustomEvent('lk:water')); return; }
    else if (a === 'rt-water-minus' && C) { C.addWater(-8, day); window.dispatchEvent(new CustomEvent('lk:water')); return; }
    else if (a === 'water-reset' && C) { C.resetWater(day); window.dispatchEvent(new CustomEvent('lk:water')); const u = document.querySelector('#rt-side [data-act="water-undo"]'); if (u) u.focus(); return; }
    else if (a === 'water-undo' && C) { C.undoReset(); window.dispatchEvent(new CustomEvent('lk:water')); const r = document.querySelector('#rt-side [data-act="rt-water"]'); if (r) r.focus(); return; }
    else if (a === 'rt-steps' && H) { const cur = H.day(day).steps || 0; H.set(day, 'steps', Math.max(0, Math.round(cur + +b.dataset.n))); renderSide(); return; }
    else if (a === 'rt-mi') { setMiles(day, (st.S.miles[day] || 0) + +b.dataset.n); renderSide(); return; }
    else return;
    render();
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.rtcheck) {
      const B = which(t);
      setDone(B.get(), t.dataset.rtcheck, t.checked);
      renderBox(B);
    } else if (t.dataset.rtitem) { clearTimeout(saveT); st.save(); updateCount(which(t)); }
    else if (t.id === 'rt-steps' && LK.health) { const v = parseFloat(t.value); LK.health.set(day, 'steps', isFinite(v) && v > 0 ? Math.round(v) : null); renderSide(); }
    else if (t.id === 'rt-miles') { const v = parseFloat(t.value); setMiles(day, isFinite(v) ? v : 0); renderSide(); }
  }
  function onInput(e) {
    const t = e.target; if (!t.dataset.rtitem) return;
    const v = t.value.trim(); if (v) st.S.items[t.dataset.rtitem] = t.value; else delete st.S.items[t.dataset.rtitem];
    t.closest('.rt-row').classList.toggle('empty', !v);
    clearTimeout(saveT); saveT = setTimeout(() => st.save(), 400);
  }
  // Enter in a time's box jumps to the next time
  function onKey(e) {
    const t = e.target; if (e.key !== 'Enter' || !t.dataset.rtitem) return;
    e.preventDefault(); const L = shown(), i = L.indexOf(t.dataset.rtitem), n = L[i + 1] && $(which(t).pfx + '-i-' + L[i + 1]); if (n) n.focus(); else t.blur();
  }

  LK.routine = {renderToday, miles: (d) => st.S.miles[d || today()] || 0, setMiles: (d, v) => setMiles(d || today(), v), filled: () => filled().map((s) => ({time: s, text: st.S.items[s], done: isDone(today(), s)}))};
  LK.register('routine', st, fresh, () => { render(); renderToday(); });
  function start() {
    const p = $('habits-page');
    if (p) { p.addEventListener('click', onClick); p.addEventListener('change', onChange); p.addEventListener('input', onInput); p.addEventListener('keydown', onKey); }
    // the Daily list on Today is a box that today.js places in its grid, so listen on the Today page and act only inside that box
    const tp = $('today-page'), inBox = (fn) => (e) => { if (e.target.closest && e.target.closest('#rt-today')) fn(e); };
    if (tp) ['click', 'change', 'input', 'keydown'].forEach((t, i) => tp.addEventListener(t, inBox([onClick, onChange, onInput, onKey][i])));
    LK.onPage('today', () => { tday = today(); renderToday(); });
    // another window of the app changed the list: redraw whichever copy is showing
    window.addEventListener('storage', (e) => { if (e.key === 'lk.routine.v1') { try { st.S = Object.assign(fresh(), JSON.parse(e.newValue || '{}')); } catch (err) {} render(); renderToday(); } });
    LK.onPage('habits', render);
    window.addEventListener('lk:water', () => { if (LK.live($('habits-page'))) renderSide(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); renderToday(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
