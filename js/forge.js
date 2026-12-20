/*
 * forge.js — "The Forge" page (#forge): your workouts.
 * - Weekly plan: which weekday is lift, run or rest (lift 3, run 3, rest 1 by default; editable).
 * - Lift days alternate Workout A and B. Each exercise has sets with weight, reps and a done tick,
 *   plus what you did last time so you know what to beat.
 * - Run days follow a run/walk build-up that grows week by week from Jan 1, 2027.
 * - A short stretch routine after every session and a longer one on rest days.
 * - "Finish & log" writes the lift or run into The Journey's day log, which moves the knight (30% of progress).
 * Saved in localStorage key lighter-knight.forge.v1.
 */
(function () {
  const KEY = 'lighter-knight.forge.v1';
  const START = '2027-01-01';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const todayISO = () => iso(new Date());
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const KIND = {lift: 'Lift', run: 'Run', rest: 'Rest'};
  const longDate = (s) => parse(s).toLocaleDateString(undefined, {weekday: 'long', month: 'long', day: 'numeric'});
  const shortDate = (s) => parse(s).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
  const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : null; };

  // ---- starting plan (beginner-friendly gym lifts; edit them on the page) ----
  const ex = (name, sets, reps, bw) => ({id: 'x-' + name.toLowerCase().replace(/[^a-z]+/g, '-'), name, sets, reps, bw: !!bw});
  const isBW = (e) => !!e.bw || /\d\s*s(ec)?\b/i.test(e.reps); // timed holds and bodyweight moves have no weight box
  const WORKOUTS = () => ({
    A: {name: 'Workout A', ex: [ex('Goblet squat', 3, '10'), ex('Dumbbell bench press', 3, '10'), ex('Seated cable row', 3, '12'), ex('Romanian deadlift', 3, '10'), ex('Plank', 3, '30 s', true)]},
    B: {name: 'Workout B', ex: [ex('Leg press', 3, '12'), ex('Overhead press', 3, '10'), ex('Lat pulldown', 3, '12'), ex('Walking lunges', 3, '10 each leg'), ex('Dead bug', 3, '10', true)]}
  });
  // run/walk build-up: [run minutes, walk minutes, rounds]
  const RUNPLAN = [[1, 2, 8], [1.5, 2, 7], [2, 2, 6], [3, 2, 5], [4, 1.5, 4], [5, 1.5, 4], [7, 1, 3], [9, 1, 3], [12, 1, 2], [15, 1, 2], [20, 0, 1], [25, 0, 1], [30, 0, 1]];
  const STRETCH = {
    lift: {name: 'After lifting · about 5 min', items: [['Hip flexor lunge stretch', '30 s each side'], ['Hamstring stretch', '30 s each side'], ['Doorway chest stretch', '30 s'], ['Overhead lat stretch', '30 s each side'], ["Child's pose", '45 s']]},
    run: {name: 'After running · about 5 min', items: [['Standing calf stretch', '30 s each side'], ['Standing quad stretch', '30 s each side'], ['Hamstring stretch', '30 s each side'], ['Figure-4 glute stretch', '30 s each side'], ['Hip flexor lunge stretch', '30 s each side']]},
    rest: {name: 'Rest-day mobility · about 10 min', items: [['Cat-cow', '10 slow reps'], ["World's greatest stretch", '5 each side'], ['Pigeon pose', '45 s each side'], ['Thoracic rotations', '8 each side'], ['Couch stretch', '45 s each side'], ['Deep squat hold', '45 s'], ["Child's pose", '60 s']]}
  };

  const fresh = () => ({schedule: ['rest', 'lift', 'run', 'lift', 'run', 'lift', 'run'], workouts: WORKOUTS(), sessions: {}});
  let S;
  try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { S = fresh(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  let day = todayISO();
  let editPlan = false;

  // ---- helpers ----
  const planKind = (d) => S.schedule[parse(d).getDay()];
  const sess = (d) => S.sessions[d] || null;
  const kindOf = (d) => (sess(d) && sess(d).kind) || planKind(d);
  const ensure = (d) => { if (!S.sessions[d]) S.sessions[d] = {kind: planKind(d), sets: {}, stretch: {}, run: {}}; return S.sessions[d]; };
  const weekNo = (d) => Math.max(1, Math.floor((parse(d) - parse(START)) / 864e5 / 7) + 1);
  const runFor = (d) => { const w = weekNo(d); const [r, wk, n] = RUNPLAN[Math.min(w, RUNPLAN.length) - 1]; return {w, r, wk, n, total: Math.round((r + wk) * n - (wk && n ? 0 : 0))}; };
  const runText = ({r, wk, n}) => (wk ? `Run ${r} min, walk ${wk} min × ${n}` : `Run ${r} min without stopping`);
  // lift days alternate A/B: A-B-A one week, B-A-B the next (counted from the plan start)
  const liftLetter = (d) => {
    const s = sess(d); if (s && s.w) return s.w;
    const start = parse(START); let n = 0;
    const end = parse(d);
    if (end < start) { const dd = new Date(end); let k = 0; for (let i = 0; i < 7; i++) { if (S.schedule[dd.getDay()] === 'lift') k++; dd.setDate(dd.getDate() - 1); } return k % 2 ? 'A' : 'B'; }
    for (const x = new Date(start); x < end; x.setDate(x.getDate() + 1)) if (S.schedule[x.getDay()] === 'lift') n++;
    return n % 2 ? 'B' : 'A';
  };
  const logRow = (d) => { try { const L = dash.data('log'); return L.status === 'ok' ? L.data.find((r) => r.date === d) || null : null; } catch (e) { return null; } };
  const loggedKinds = (d) => { const r = logRow(d); const w = (r && r.workout) || ''; return {lift: /lift/i.test(w), run: /run/i.test(w), rest: /rest/i.test(w)}; };
  const lastTime = (exId, before) => {
    const dates = Object.keys(S.sessions).filter((d) => d < before).sort().reverse();
    for (const d of dates) { const sets = (S.sessions[d].sets || {})[exId]; if (sets && sets.some((x) => x.d)) return {d, sets: sets.filter((x) => x.d)}; }
    return null;
  };
  const setsLine = (sets) => {
    const ws = sets.map((x) => x.w).filter((w) => w != null && w !== '');
    const same = ws.length && ws.every((w) => w === ws[0]);
    return (same ? `${ws[0]} lb × ` : '') + sets.map((x) => (same ? '' : (x.w != null && x.w !== '' ? x.w + ' lb × ' : '')) + (x.r || '—')).join(', ');
  };

  // ---- rendering ----
  function render() {
    const d = $('fg-date'); if (d) d.value = day;
    renderWeek(); renderSession(); renderPlan(); renderRuns();
  }

  function renderWeek() {
    const el = $('fg-week'); if (!el) return;
    const dt = parse(day); const mon = addDays(day, -((dt.getDay() + 6) % 7));
    let done = 0, planned = 0;
    const cells = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i), k = kindOf(d), lk = loggedKinds(d);
      if (k !== 'rest') planned++;
      const ok = k === 'rest' ? false : lk[k];
      if (ok) done++;
      cells.push(`<button type="button" class="fg-day k-${k}${d === day ? ' sel' : ''}${d === todayISO() ? ' today' : ''}${ok ? ' done' : ''}" data-act="pick-day" data-d="${d}" aria-pressed="${d === day}" aria-label="${DOW_LONG[parse(d).getDay()]} ${shortDate(d)}: ${KIND[k]}${ok ? ', done' : ''}">
        <small>${DOW[parse(d).getDay()]}</small><b>${parse(d).getDate()}</b><span>${ok ? '✓' : KIND[k]}</span></button>`);
    }
    el.innerHTML = `<div class="mp-sec-h"><h2 class="hd-h">This week</h2><span class="mp-sub">${done} of ${planned} sessions done</span></div>
      <div class="fg-strip">${cells.join('')}</div>`;
  }

  function renderSession() {
    const el = $('fg-session'); if (!el) return;
    const k = kindOf(day), s = sess(day) || {sets: {}, stretch: {}, run: {}}, lk = loggedKinds(day);
    const chips = ['lift', 'run', 'rest'].map((x) => `<button type="button" class="hd-chip" data-act="kind" data-k="${x}" aria-pressed="${k === x}">${KIND[x]}</button>`).join('');
    let body = '';
    if (k === 'lift') {
      const L = liftLetter(day), W = S.workouts[L];
      body = `<div class="hd-chips fg-ab" role="group" aria-label="Which workout">${['A', 'B'].map((x) => `<button type="button" class="hd-chip" data-act="ab" data-w="${x}" aria-pressed="${L === x}">${esc(S.workouts[x].name)}</button>`).join('')}</div>
        ${W.ex.length ? '' : '<p class="mp-empty">No exercises yet. Add some under Edit workouts below.</p>'}
        <ol class="fg-exlist">${W.ex.map((e) => exHTML(e, s)).join('')}</ol>`;
    } else if (k === 'run') {
      const R = runFor(day), done = (s.run && s.run.rounds) || [];
      const nDone = done.filter(Boolean).length;
      body = `<p class="fg-runplan"><b>Week ${R.w}${R.w > RUNPLAN.length ? '' : ' of ' + RUNPLAN.length}</b> of the run/walk build-up${day < START ? ' (practice: the plan starts Jan 1)' : ''}.</p>
        <p class="fg-runtxt">${runText(R)}</p>
        <p class="mp-sub">Start with a 5-minute brisk walk to warm up. Go at a pace where you could still talk.</p>
        <div class="fg-rounds" role="group" aria-label="Rounds done">${Array.from({length: R.n}, (_, i) => `<button type="button" class="hd-chip" data-act="round" data-i="${i}" aria-pressed="${!!done[i]}">${R.n > 1 ? 'Round ' + (i + 1) : 'Done'}</button>`).join('')}</div>
        ${R.n > 1 ? `<p class="mp-sub">${nDone} of ${R.n} rounds done</p>` : ''}
        <div class="fg-runnums"><label class="hd-field"><span>Total minutes</span><input class="hd-in" id="fg-run-min" type="number" inputmode="decimal" min="0" max="300" step="1" value="${s.run && s.run.min != null ? s.run.min : ''}"></label>
          <label class="hd-field"><span>Miles <span class="hd-hint">(optional)</span></span><input class="hd-in" id="fg-run-mi" type="number" inputmode="decimal" min="0" max="50" step="0.01" value="${s.run && s.run.mi != null ? s.run.mi : ''}"></label></div>`;
    } else {
      body = `<p class="fg-runtxt">Rest day.</p><p class="mp-sub">Recovery is part of the plan. Do the mobility routine below, and an easy walk counts toward your steps.</p>`;
    }
    const st = STRETCH[k], sd = s.stretch || {};
    const sDone = st.items.filter((_, i) => sd[k + i]).length;
    const stretch = `<div class="fg-stretch"><div class="mp-sec-h"><h3 class="mp-sub fg-h3">${k === 'rest' ? 'Mobility' : 'Stretch'}: ${st.name}</h3><span class="mp-sub">${sDone} of ${st.items.length}</span></div>
      <ul class="mp-checks">${st.items.map(([n, t], i) => `<li><label class="mp-check"><input type="checkbox" data-stretch="${k + i}" ${sd[k + i] ? 'checked' : ''}><span>${esc(n)}</span></label><small>${esc(t)}</small></li>`).join('')}</ul></div>`;
    const logged = k !== 'rest' && lk[k];
    const finish = k === 'rest' ? '' : `<div class="hd-actions fg-finish">
        ${logged ? `<span class="fg-logged">✓ ${KIND[k]} logged to The Journey</span><button type="button" class="hd-btn ghost" data-act="unlog">Remove from log</button>`
                 : `<button type="button" class="hd-btn" data-act="log">Finish &amp; log ${k === 'lift' ? 'lift' : 'run'}</button>`}
        <span class="hd-msg ok" id="fg-msg" role="status"></span></div>`;
    el.innerHTML = `<div class="mp-sec-h"><h2 class="hd-h">${esc(longDate(day))}</h2><span class="mp-sub">Plan: ${KIND[planKind(day)]}</span></div>
      <div class="hd-chips fg-kinds" role="group" aria-label="Session type">${chips}</div>
      ${body}${finish}${stretch}`;
  }

  function exHTML(e, s) {
    const sets = (s.sets || {})[e.id] || [];
    const last = lastTime(e.id, day);
    const lastW = last ? last.sets.map((x) => x.w) : [];
    const bw = isBW(e);
    const rows = Array.from({length: e.sets}, (_, i) => {
      const v = sets[i] || {};
      const w = v.w != null ? v.w : (lastW[i] != null ? lastW[i] : (lastW[lastW.length - 1] != null ? lastW[lastW.length - 1] : ''));
      return `<li class="fg-set${v.d ? ' done' : ''}${bw ? ' bw' : ''}"><span class="fg-setn">Set ${i + 1}</span>
        ${bw ? '' : `<label class="fg-num"><span class="hd-sr">${esc(e.name)} set ${i + 1} weight in pounds</span><input class="hd-in" type="number" inputmode="decimal" min="0" max="2000" step="2.5" data-ex="${e.id}" data-i="${i}" data-f="w" value="${esc(w)}"><small>lb</small></label>`}
        <label class="fg-num"><span class="hd-sr">${esc(e.name)} set ${i + 1} reps</span><input class="hd-in" type="number" inputmode="numeric" min="0" max="500" step="1" data-ex="${e.id}" data-i="${i}" data-f="r" value="${esc(v.r != null ? v.r : (parseInt(e.reps, 10) || ''))}"><small>${/s\b/.test(e.reps) ? 'sec' : 'reps'}</small></label>
        <button type="button" class="fg-tick" data-act="tick" data-ex="${e.id}" data-i="${i}" aria-pressed="${!!v.d}" aria-label="Set ${i + 1} done">✓</button></li>`;
    }).join('');
    return `<li class="fg-ex"><div class="fg-ex-h"><b>${esc(e.name)}</b><span class="mp-sub">${e.sets} × ${esc(e.reps)}</span></div>
      <p class="mp-sub fg-last">${last ? `Last time (${shortDate(last.d)}): ${esc(bw ? last.sets.map((x) => x.r || '—').join(', ') + (/s\b/.test(e.reps) ? ' sec' : ' reps') : setsLine(last.sets))}` : (bw ? 'First time: go steady, good form beats speed.' : 'First time: pick a weight you could lift a few more times than the target.')}</p>
      <ol class="fg-sets">${rows}</ol></li>`;
  }

  function renderPlan() {
    const el = $('fg-plan'); if (!el) return;
    const order = [1, 2, 3, 4, 5, 6, 0];
    const c = {lift: 0, run: 0, rest: 0}; S.schedule.forEach((k) => c[k]++);
    const wk = (L) => `<div class="fg-wk"><h3 class="mp-sub fg-h3">${esc(S.workouts[L].name)}</h3>
      <ul class="mp-foodlist">${S.workouts[L].ex.map((e) => `<li><div><b>${esc(e.name)}</b><small>${e.sets} × ${esc(e.reps)}</small></div>${editPlan ? `<span class="mp-row-btns"><button type="button" data-act="ex-rm" data-w="${L}" data-id="${e.id}" aria-label="Remove ${esc(e.name)}">Remove</button></span>` : ''}</li>`).join('') || '<li class="mp-empty">No exercises.</li>'}</ul>
      ${editPlan ? `<form class="fg-addex" data-w="${L}"><label class="hd-field">Exercise<input class="hd-in" name="n" maxlength="40" required></label>
        <label class="hd-field">Sets<input class="hd-in" name="s" type="number" inputmode="numeric" min="1" max="10" value="3"></label>
        <label class="hd-field">Reps<input class="hd-in" name="r" maxlength="16" value="10"></label>
        <label class="mp-check fg-bwchk"><input type="checkbox" name="bw"><span>No weight (bodyweight or timed)</span></label>
        <button class="hd-btn ghost" type="submit">Add to ${esc(S.workouts[L].name)}</button></form>` : ''}</div>`;
    el.innerHTML = `<div class="mp-sec-h"><h2 class="hd-h">Your plan</h2><button type="button" class="hd-btn ghost" data-act="edit-plan" aria-pressed="${editPlan}">${editPlan ? 'Done editing' : 'Edit workouts'}</button></div>
      <p class="mp-sub">Each week: ${c.lift} lift · ${c.run} run · ${c.rest} rest. Lift days take turns between Workout A and B.</p>
      <div class="fg-sched">${order.map((i) => `<label class="hd-field"><span>${DOW[i]}</span><select class="hd-in" data-sched="${i}">${['lift', 'run', 'rest'].map((k) => `<option value="${k}" ${S.schedule[i] === k ? 'selected' : ''}>${KIND[k]}</option>`).join('')}</select></label>`).join('')}</div>
      <div class="hd-grid fg-wks">${wk('A')}${wk('B')}</div>`;
  }

  function renderRuns() {
    const el = $('fg-runs'); if (!el) return;
    const cur = weekNo(day);
    el.innerHTML = `<details><summary><h2 class="hd-h">Run/walk build-up</h2><span class="mp-sub">Week ${Math.min(cur, RUNPLAN.length)} of ${RUNPLAN.length} · tap to see all</span></summary>
      <ol class="fg-runlist">${RUNPLAN.map((r, i) => `<li class="${i + 1 === Math.min(cur, RUNPLAN.length) ? 'cur' : ''}"><b>Week ${i + 1}${i === RUNPLAN.length - 1 ? '+' : ''}</b><span>${runText({r: r[0], wk: r[1], n: r[2]})}</span></li>`).join('')}</ol>
      <p class="mp-sub">If a week feels hard, repeat it. The plan moves on by date, but you can stay on an easier week by doing its run/walk instead.</p></details>`;
  }

  // ---- write the lift or run into The Journey's day log ----
  async function setLogged(on) {
    const k = kindOf(day), msg = () => $('fg-msg');
    const prev = Object.assign({}, logRow(day) || {});
    delete prev.id;
    const kinds = new Set(String(prev.workout || '').split('+').filter(Boolean));
    if (on) { kinds.add(k); kinds.delete('rest'); } else kinds.delete(k);
    const order = ['lift', 'run', 'rest'];
    const merged = Object.assign({}, prev, {date: day});
    if (kinds.size) merged.workout = order.filter((x) => kinds.has(x)).join('+'); else delete merged.workout;
    if (k === 'run') {
      const s = ensure(day);
      if (on) { if (s.run.min != null) merged.run_min = s.run.min; else if (merged.run_min == null) merged.run_min = runFor(day).total; if (s.run.mi != null) merged.run_mi = s.run.mi; }
      else { delete merged.run_min; delete merged.run_mi; }
    }
    try {
      const db = await lkUse('db');
      await db.doc('data/health/days/' + day).set(merged);
      ensure(day).logged = on; save(); render();
      const m = msg(); if (m) m.textContent = on ? `Logged. The knight is one session closer to the sword.` : 'Removed from your log.';
    } catch (e) { const m = msg(); if (m) { m.className = 'hd-msg bad'; m.textContent = 'That wasn’t saved. Try again.'; } }
  }

  // ---- events ----
  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'day-prev') { day = addDays(day, -1); render(); }
    else if (a === 'day-next') { day = addDays(day, 1); render(); }
    else if (a === 'day-today') { day = todayISO(); render(); }
    else if (a === 'pick-day') { day = b.dataset.d; render(); }
    else if (a === 'kind') { const s = ensure(day); s.kind = b.dataset.k; save(); render(); }
    else if (a === 'ab') { const s = ensure(day); s.w = b.dataset.w; save(); renderSession(); }
    else if (a === 'tick') {
      const s = ensure(day); const id = b.dataset.ex, i = +b.dataset.i;
      s.w = liftLetter(day); s.sets[id] = s.sets[id] || [];
      const row = b.closest('.fg-set');
      const v = s.sets[id][i] = Object.assign({}, s.sets[id][i] || {});
      const wi = row.querySelector('[data-f="w"]'); v.w = wi ? num(wi.value) : null; v.r = num(row.querySelector('[data-f="r"]').value); v.d = !v.d;
      save(); b.setAttribute('aria-pressed', String(v.d)); row.classList.toggle('done', v.d);
    }
    else if (a === 'round') {
      const s = ensure(day); const R = runFor(day); s.run.rounds = s.run.rounds || [];
      s.run.rounds[+b.dataset.i] = !s.run.rounds[+b.dataset.i];
      if (s.run.min == null && s.run.rounds.filter(Boolean).length === R.n) s.run.min = R.total;
      save(); renderSession();
    }
    else if (a === 'log') setLogged(true);
    else if (a === 'unlog') setLogged(false);
    else if (a === 'edit-plan') { editPlan = !editPlan; renderPlan(); }
    else if (a === 'ex-rm') { const W = S.workouts[b.dataset.w]; W.ex = W.ex.filter((x) => x.id !== b.dataset.id); save(); renderPlan(); renderSession(); }
  }
  function onChange(e) {
    const t = e.target;
    if (t.id === 'fg-date' && t.value) { day = t.value; render(); }
    else if (t.dataset.sched != null) { S.schedule[+t.dataset.sched] = t.value; save(); render(); }
    else if (t.dataset.stretch) { const s = ensure(day); s.stretch[t.dataset.stretch] = t.checked; save(); renderSession(); }
    else if (t.dataset.ex) {
      const s = ensure(day); const id = t.dataset.ex, i = +t.dataset.i; s.w = liftLetter(day);
      s.sets[id] = s.sets[id] || []; const v = s.sets[id][i] = Object.assign({}, s.sets[id][i] || {});
      v[t.dataset.f] = num(t.value); save();
    }
    else if (t.id === 'fg-run-min' || t.id === 'fg-run-mi') { const s = ensure(day); s.run[t.id === 'fg-run-min' ? 'min' : 'mi'] = num(t.value); save(); }
  }
  function onSubmit(e) {
    const f = e.target.closest('.fg-addex'); if (!f) return;
    e.preventDefault();
    const n = f.n.value.trim(); if (!n) return;
    const W = S.workouts[f.dataset.w];
    W.ex.push({id: 'x-' + uid(), name: n, sets: Math.max(1, Math.min(10, parseInt(f.s.value, 10) || 3)), reps: f.r.value.trim() || '10', bw: f.bw.checked});
    save(); renderPlan(); renderSession();
    const again = document.querySelector(`.fg-addex[data-w="${f.dataset.w}"] input[name="n"]`); if (again) again.focus();
  }

  function start() {
    const page = $('forge-page'); if (!page) return;
    page.addEventListener('click', onClick);
    page.addEventListener('change', onChange);
    page.addEventListener('submit', onSubmit);
    window.addEventListener('lk:page', (e) => { if (e.detail === 'forge') render(); });
  }
  window.lighterKnight = Object.assign(window.lighterKnight || {}, {
    exportForge: () => JSON.stringify(S, null, 2),
    importForge: (text) => { S = Object.assign(fresh(), JSON.parse(text) || {}); save(); render(); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
