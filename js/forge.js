/*
 * forge.js — "The Forge" page (#forge): your workouts, in the bone + brown + sage style.
 * Overview: today's workout card (Start workout), this week's rings (lift / run / stretch), day streak,
 *   pounds lifted this week, personal records, a week strip, the latest record, today's exercises and a cool-down stretch.
 * Focus mode (full screen): one exercise at a time with big weight and reps, set pills, a rest timer after each set,
 *   and "Set done". Run days get a run/walk interval timer instead.
 * Plan: which weekday is lift, run or rest, and the exercises in Workout A and B (editable, under "Your plan & workouts").
 * "Finish & log" writes the lift or run into the day log, which counts toward overall progress (30%).
 * Saved in localStorage key lighter-knight.forge.v1 (same format as before, so old entries carry over).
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
  const longDate = (s) => parse(s).toLocaleDateString(undefined, {weekday: 'long', month: 'short', day: 'numeric'});
  const shortDate = (s) => parse(s).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
  const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : null; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mmss = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${pad(t % 60)}`; };
  const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };

  // ---- starting plan (beginner-friendly gym lifts; edit them on the page) ----
  const ex = (name, sets, reps, bw) => ({id: 'x-' + name.toLowerCase().replace(/[^a-z]+/g, '-'), name, sets, reps, bw: !!bw});
  const isTimed = (e) => /\d\s*s(ec)?\b/i.test(e.reps);
  const isBW = (e) => !!e.bw || isTimed(e); // timed holds and bodyweight moves have no weight box
  const target = (e) => parseInt(e.reps, 10) || 0;
  // Workout A and B start as blank rows to fill in on the page (Dec 22 2026: the starter exercises were cleared on request)
  const blankEx = () => ({id: 'x-' + uid(), name: '', sets: 3, reps: '10', bw: false});
  const blanks = (n) => Array.from({length: n}, blankEx);
  const WORKOUTS = () => ({A: {name: 'Workout A', ex: blanks(5)}, B: {name: 'Workout B', ex: blanks(5)}});
  // run/walk build-up: [run minutes, walk minutes, rounds]
  const RUNPLAN = [[1, 2, 8], [1.5, 2, 7], [2, 2, 6], [3, 2, 5], [4, 1.5, 4], [5, 1.5, 4], [7, 1, 3], [9, 1, 3], [12, 1, 2], [15, 1, 2], [20, 0, 1], [25, 0, 1], [30, 0, 1]];
  const STRETCH = {
    lift: {name: 'After lifting · about 5 min', items: [['Hip flexor lunge stretch', '30 s each side'], ['Hamstring stretch', '30 s each side'], ['Doorway chest stretch', '30 s'], ['Overhead lat stretch', '30 s each side'], ["Child's pose", '45 s']]},
    run: {name: 'After running · about 5 min', items: [['Standing calf stretch', '30 s each side'], ['Standing quad stretch', '30 s each side'], ['Hamstring stretch', '30 s each side'], ['Figure-4 glute stretch', '30 s each side'], ['Hip flexor lunge stretch', '30 s each side']]},
    rest: {name: 'Rest-day mobility · about 10 min', items: [['Cat-cow', '10 slow reps'], ["World's greatest stretch", '5 each side'], ['Pigeon pose', '45 s each side'], ['Thoracic rotations', '8 each side'], ['Couch stretch', '45 s each side'], ['Deep squat hold', '45 s'], ["Child's pose", '60 s']]}
  };
  const REST_SEC = (e) => (isBW(e) ? 60 : 90);
  const COL = {track: '#4C4640', gold: '#E9E2D3', ember: '#FFC2A3', sage: '#A9C08A', sageOnBone: '#5F7A48', goldOnBone: '#3A3226', boneTrack: '#C6BCAB'};

  // week split (Sun..Sat): Mon lift, Tue run, Wed REST, Thu lift, Fri run, Sat lift, Sun run (owner asked Dec 22 2026: rest on Wednesday, not Sunday)
  const SPLIT = () => ['lift', 'lift', 'run', 'lift', 'rest', 'run', 'lift'];
  // each lift day has its own workout (owner asked Dec 22 2026): Mon A, Thu B, Sat A, Sun B (weekday 0 = Sunday)
  // Thursday became the rest day and Workout B moved to Wednesday (owner asked Dec 22 2026)
  const LETTERS = () => ({0: 'B', 1: 'A', 3: 'B', 6: 'A'});
  const fresh = () => ({schedule: SPLIT(), workouts: WORKOUTS(), sessions: {}});
  let S;
  try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { S = fresh(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  // one-time: clear the old starter exercises, leaving blank rows (past logs keep their own names)
  if (!S.blankEx) {
    ['A', 'B'].forEach((L) => { const n = Math.max(5, S.workouts[L].ex.length); S.workouts[L].ex.forEach((e) => { Object.values(S.sessions || {}).forEach((ss) => { if (ss.sets && ss.sets[e.id]) { ss.names = ss.names || {}; ss.names[e.id] = ss.names[e.id] || e.name; } }); }); S.workouts[L].ex = blanks(n); });
    S.blankEx = 1; save();
  }
  // one-time: move every device to the Wednesday-rest split
  if (!S.wedRest) { S.schedule = SPLIT(); S.wedRest = 1; save(); }
  // one-time: Mon Lift A, Tue Run, Wed Rest, Thu Lift B, Fri Run, Sat Lift A, Sun Lift B
  if (!S.split2) { S.schedule = SPLIT(); S.letters = LETTERS(); S.split2 = 1; save(); }
  if (!S.letters) S.letters = LETTERS();
  // one-time: Wed Lift B, Thu Rest
  if (!S.thuRest) { S.schedule = SPLIT(); S.letters = LETTERS(); S.thuRest = 1; save(); }
  // one-time (Dec 22 2026): a day keeps its saved A/B letter only if sets were actually finished; otherwise it follows the new split
  // (Monday Dec 21 had kept 'B' from the old rotation because a weight had been typed on the workout screen)
  if (!S.split3) { Object.values(S.sessions || {}).forEach((ss) => { if (ss && ss.w && !Object.values(ss.sets || {}).some((row) => (row || []).some((x) => x && x.d))) delete ss.w; }); S.split3 = 1; save(); }
  // the workout as it is done: only rows with a name filled in
  const wo = (L) => ({name: S.workouts[L].name, ex: S.workouts[L].ex.filter((e) => e.name.trim())});

  let day = todayISO();
  let planOpen = false, runsOpen = false;
  const F = {open: false, i: 0, set: 0, restEnd: 0, restDur: 0, restOver: false, timer: 0, opener: null};
  const RT = {day: null, p: 0, end: 0, left: null, running: false};
  let MSG = {text: '', bad: false};

  // ---- helpers ----
  const planKind = (d) => S.schedule[parse(d).getDay()];
  const sess = (d) => S.sessions[d] || null;
  // a day's type: the weekly split, unless the type was switched by hand for that day (kindSet), or it is a past day
  // where something was actually done (Dec 22 2026: opening a day used to lock in the old split's type, e.g. Thursday stayed Run)
  const active = (s) => !!s && (Object.values(s.sets || {}).some((row) => (row || []).some((x) => x && x.d)) || Object.values(s.stretch || {}).some(Boolean)
    || (s.run && (s.run.min || s.run.mi || (s.run.rounds && s.run.rounds.some(Boolean)))) || s.logged);
  const kindOf = (d) => { const s = sess(d); if (s && s.kind && (s.kindSet || (d < todayISO() && active(s)))) return s.kind; return planKind(d); };
  const ensure = (d) => { const s = S.sessions[d] || (S.sessions[d] = {kind: kindOf(d)}); s.sets = s.sets || {}; s.stretch = s.stretch || {}; s.run = s.run || {}; return s; };
  const weekNo = (d) => Math.max(1, Math.floor((parse(d) - parse(START)) / 864e5 / 7) + 1);
  const runFor = (d) => { const w = weekNo(d); const [r, wk, n] = RUNPLAN[Math.min(w, RUNPLAN.length) - 1]; return {w, r, wk, n, total: Math.round((r + wk) * n)}; };
  const runText = ({r, wk, n}) => (wk ? `Run ${r} min, walk ${wk} min × ${n}` : `Run ${r} min without stopping`);
  // lift days alternate A/B: A-B-A one week, B-A-B the next (counted from the plan start)
  const liftLetter = (d) => {
    const s = sess(d); if (s && s.w) return s.w;
    const fixed = S.letters && S.letters[parse(d).getDay()]; if (fixed) return fixed;
    const start = parse(START); let n = 0;
    const end = parse(d);
    // before the start date: count lift days from that day up to the start, so A and B keep alternating backwards too (Dec 21 2026)
    if (end < start) { let k = 0; for (const x = new Date(end); x < start; x.setDate(x.getDate() + 1)) if (S.schedule[x.getDay()] === 'lift') k++; return k % 2 ? 'B' : 'A'; }
    for (const x = new Date(start); x < end; x.setDate(x.getDate() + 1)) if (S.schedule[x.getDay()] === 'lift') n++;
    return n % 2 ? 'B' : 'A';
  };
  const logRow = (d) => { try { const L = dash.data('log'); return L.status === 'ok' ? L.data.find((r) => r.date === d) || null : null; } catch (e) { return null; } };
  const loggedKinds = (d) => { const r = logRow(d); const w = (r && r.workout) || ''; return {lift: /lift/i.test(w), run: /run/i.test(w), rest: /rest/i.test(w)}; };
  const doneSets = (s, id) => ((s && s.sets && s.sets[id]) || []).filter((x) => x && x.d);
  const nDone = (s, e) => ((s && s.sets && s.sets[e.id]) || []).slice(0, e.sets).filter((x) => x && x.d).length;
  const exName = (id, s) => {
    for (const L of ['A', 'B']) { const e = S.workouts[L].ex.find((x) => x.id === id); if (e) return e.name; }
    if (s && s.names && s.names[id]) return s.names[id];
    for (const k in S.sessions) { const n = S.sessions[k].names; if (n && n[id]) return n[id]; }
    return id.replace(/^x-/, '').replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  };
  const lastTime = (exId, before) => {
    const dates = Object.keys(S.sessions).filter((d) => d < before).sort().reverse();
    for (const d of dates) { const sets = doneSets(S.sessions[d], exId); if (sets.length) return {d, sets}; }
    return null;
  };
  const setsLine = (sets, e) => {
    if (e && isBW(e)) return sets.map((x) => x.r || '—').join(', ') + (isTimed(e) ? ' sec' : ' reps');
    const ws = sets.map((x) => x.w).filter((w) => w != null && w !== '');
    const same = ws.length && ws.every((w) => w === ws[0]);
    return (same ? `${ws[0]} lb × ` : '') + sets.map((x) => (same ? '' : (x.w != null && x.w !== '' ? x.w + ' lb × ' : '')) + (x.r || '—')).join(', ');
  };
  const weekDates = (d) => { const mon = addDays(d, -((parse(d).getDay() + 6) % 7)); return Array.from({length: 7}, (_, i) => addDays(mon, i)); };
  const stretchDone = (d) => { const s = sess(d), k = kindOf(d); if (!s || !s.stretch) return false; return STRETCH[k].items.every((_, i) => s.stretch[k + i]); };
  const volume = (d) => { const s = sess(d); if (!s || !s.sets) return 0; let v = 0; for (const id in s.sets) for (const x of doneSets(s, id)) if (x.w > 0 && x.r > 0) v += x.w * x.r; return v; };
  const bestBefore = (id, d) => { let b = null; for (const k in S.sessions) if (k < d) for (const x of doneSets(S.sessions[k], id)) if (x.w > 0 && (b == null || x.w > b)) b = x.w; return b; };
  const prsOn = (d) => {
    const s = sess(d); if (!s || !s.sets) return [];
    const out = [];
    for (const id in s.sets) {
      const ds = doneSets(s, id).filter((x) => x.w > 0); if (!ds.length) continue;
      const top = ds.reduce((a, b) => (b.w > a.w || (b.w === a.w && (b.r || 0) > (a.r || 0)) ? b : a));
      const prev = bestBefore(id, d);
      if (prev != null && top.w > prev) out.push({d, id, name: exName(id, s), w: top.w, r: top.r, diff: top.w - prev});
    }
    return out.sort((a, b) => b.diff - a.diff);
  };
  const latestPR = (upTo) => { for (const d of Object.keys(S.sessions).filter((x) => x <= upTo).sort().reverse()) { const p = prsOn(d); if (p.length) return p[0]; } return null; };
  // streak: lift/run days in a row that were logged; rest days don't break it, and today doesn't count against you until it's over
  const streak = () => {
    let n = 0, d = todayISO();
    for (let i = 0; i < 400; i++, d = addDays(d, -1)) {
      const lk = loggedKinds(d);
      if (lk.lift || lk.run) { n++; continue; }
      if (kindOf(d) === 'rest' || d === todayISO()) continue;
      break;
    }
    return n;
  };
  const fmtLb = (v) => (v >= 10000 ? (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : Math.round(v).toLocaleString());
  const ring = (size, r, sw, frac, color, track) => {
    const c = 2 * Math.PI * r, f = clamp(frac || 0, 0, 1), h = size / 2;
    return `<circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${track}" stroke-width="${sw}"/>` +
      `<circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - f)).toFixed(1)}" transform="rotate(-90 ${h} ${h})"${f <= 0 ? ' stroke-opacity="0"' : ''}/>`;
  };

  // ---- overview ----
  function render() {
    const d = $('fg-date'); if (d) d.value = day;
    renderHead(); renderQuest(); renderRings(); renderStats(); renderWeek(); renderRecord(); renderList(); renderStretch(); renderPlan(); renderRuns();
    if (F.open) renderFocus();
  }

  function renderHead() {
    const k = kindOf(day), lk = loggedKinds(day), t = todayISO();
    $('fx-eyebrow').textContent = `${longDate(day)} · Fitness`;
    $('fx-title').textContent = day === t ? (k === 'rest' ? 'Rest and recover' : lk[k] ? 'Nice work today' : 'Ready to train')
      : day < t ? 'Looking back' : 'Looking ahead';
  }

  function renderQuest() {
    const el = $('fx-quest'); if (!el) return;
    const k = kindOf(day), s = sess(day), lk = loggedKinds(day), t = todayISO();
    const logged = k !== 'rest' && lk[k];
    const eyebrow = day === t ? "Today's workout" : day < t ? `Workout · ${shortDate(day)}` : `Coming up · ${shortDate(day)}`;
    let title, meta, main = '', ab = '';
    if (k === 'lift') {
      const L = liftLetter(day), W = wo(L);
      const total = W.ex.reduce((a, e) => a + e.sets, 0), done = W.ex.reduce((a, e) => a + nDone(s, e), 0);
      title = W.name;
      meta = `${W.ex.length} exercises · ${total} sets · ~${Math.max(10, Math.round(total * 10 / 3 / 5) * 5)} min` + (done ? ` · ${done} of ${total} sets done` : '');
      main = `<button type="button" class="fx-btn fx-big" data-act="f-open">${done ? 'Continue workout' : day === t ? 'Start workout' : 'Open this workout'}</button>`;
      ab = `<div class="fx-row" role="group" aria-label="Which workout">${['A', 'B'].map((x) => `<button type="button" class="fx-chip" data-act="ab" data-w="${x}" aria-pressed="${L === x}">${esc(S.workouts[x].name)}</button>`).join('')}</div>`;
    } else if (k === 'run') {
      const R = runFor(day), rd = ((s && s.run && s.run.rounds) || []).filter(Boolean).length;
      title = `Run & walk · week ${Math.min(R.w, RUNPLAN.length)}`;
      meta = `${runText(R)} · about ${R.total} min` + (rd ? ` · ${rd} of ${R.n} rounds done` : '') + (day < START ? ' · practice (plan starts Jan 1)' : '');
      main = `<button type="button" class="fx-btn fx-big" data-act="f-open">${rd ? 'Continue the run' : day === t ? 'Begin the run' : 'Open this run'}</button>`;
    } else {
      title = 'Rest day';
      meta = 'Recovery is part of the plan. Do the mobility routine, and an easy walk counts toward your steps.';
      main = `<button type="button" class="fx-btn fx-big" data-act="go-stretch">Start mobility</button>`;
    }
    if (logged) main = `<p class="fx-logged">✓ ${KIND[k]} logged to your progress</p><div class="fx-row"><button type="button" class="fx-ghost" data-act="f-open">Review</button><button type="button" class="fx-ghost" data-act="unlog">Remove from log</button></div>`;
    const quick = (k !== 'rest' && !logged) ? `<button type="button" class="fx-link" data-act="log">Already done? Just log the ${k}</button>` : '';
    // the session list (exercises or run rounds) lives inside this box (Dec 22 2026: the two boxes were merged)
    const lst = $('fx-list'); if (lst) lst.remove();
    el.innerHTML = `<p class="fx-qk">${eyebrow}</p>
      <h2 class="fx-qt">${esc(title)}</h2><p class="fx-qm">${esc(meta)}</p>
      ${main}${quick}
      <p class="fx-msg${MSG.bad ? ' bad' : ''}" id="fg-msg" role="status">${esc(MSG.text)}</p>
      <div class="fx-change"><div class="fx-row" role="group" aria-label="Session type">${['lift', 'run', 'rest'].map((x) => `<button type="button" class="fx-chip" data-act="kind" data-k="${x}" aria-pressed="${k === x}">${KIND[x]}</button>`).join('')}</div>${ab}</div>`;
    const ch = el.querySelector('.fx-change'); if (lst) el.insertBefore(lst, ch);
  }

  function renderRings() {
    const el = $('fx-rings'); if (!el) return;
    const wd = weekDates(day);
    // third ring = rest days (Dec 22 2026: was Stretch x/7, which stayed at 0 once the stretch box was put away)
    const c = {lift: [0, 0], run: [0, 0], rest: [0, 0]};
    wd.forEach((d) => { const k = kindOf(d), lk = loggedKinds(d); if (c[k]) c[k][1]++; if (lk.lift) c.lift[0]++; if (lk.run) c.run[0]++; if (k === 'rest' && restDone(d)) c.rest[0]++; });
    const fr = (a) => (a[1] ? a[0] / a[1] : 0);
    el.innerHTML = `<svg class="fx-ringsvg" width="116" height="116" viewBox="0 0 116 116" aria-hidden="true">
        ${ring(116, 50, 11, fr(c.lift), COL.gold, COL.track)}${ring(116, 36, 11, fr(c.run), COL.ember, COL.track)}${ring(116, 22, 11, fr(c.rest), COL.sage, COL.track)}</svg>
      <div><h2 class="fx-mini">This week</h2>
      <ul class="fx-leg"><li class="l1">Lift <b>${c.lift[0]}/${c.lift[1]}</b></li><li class="l2">Run <b>${c.run[0]}/${c.run[1]}</b></li><li class="l3">Rest <b>${c.rest[0]}/${c.rest[1]}</b></li></ul></div>`;
  }

  function renderStats() {
    const el = $('fx-stats'); if (!el) return;
    const wd = weekDates(day);
    const lb = wd.reduce((a, d) => a + volume(d), 0);
    const prs = wd.reduce((a, d) => a + prsOn(d).length, 0);
    el.innerHTML = `<div class="fx-stat"><b><span aria-hidden="true">🔥</span> ${streak()}</b><small>Day streak</small></div>
      <div class="fx-stat"><b>${fmtLb(lb)}</b><small>lb this week</small></div>
      <div class="fx-stat"><b>${prs}</b><small>Personal records</small></div>`;
  }

  // ---- this week's plan as a check-off list (Dec 2026): tick each day as you finish it ----
  // lift/run days tick by logging the session in the day log (the same as "Finish & log"); rest days tick on their own
  const restDone = (d) => (S.checks && S.checks[d] != null ? !!S.checks[d] : stretchDone(d));
  const dayDone = (d) => { const k = kindOf(d); return k === 'rest' ? restDone(d) : !!loggedKinds(d)[k]; };
  const planLine = (d) => {
    const k = kindOf(d);
    if (k === 'lift') return S.workouts[liftLetter(d)].name;
    if (k === 'run') { const R = runFor(d); return `Run & walk · ${runText(R)}`; }
    return 'Rest · mobility and an easy walk';
  };
  function renderWeek() {
    const el = $('fx-week'); if (!el) return;
    const t = todayISO(), wk = weekDates(day), n = wk.filter(dayDone).length;
    el.innerHTML = `<div class="fx-h"><h2 class="fx-h2" id="fx-wk-h">This week</h2>
        <span class="wc-nav"><span class="fx-sub">${n} of 7 done</span><button type="button" class="fx-round sm" data-act="wk-prev" aria-label="Previous week">‹</button>
        <span class="wc-range">${shortDate(wk[0])} – ${shortDate(wk[6])}</span><button type="button" class="fx-round sm" data-act="wk-next" aria-label="Next week">›</button></span></div>
      <ul class="wc-strip" aria-labelledby="fx-wk-h">${wk.map((d) => {
        // one small tile per day (Dec 22 2026: the 7 tall rows were too much); tap a tile to open that day, tick the circle when done
        const k = kindOf(d), ok = dayDone(d), name = `${DOW_LONG[parse(d).getDay()]} ${shortDate(d)}`;
        const short = k === 'lift' ? `Lift ${liftLetter(d)}` : KIND[k];
        return `<li class="wc-tile${ok ? ' on' : ''}${d === t ? ' today' : ''}${d === day ? ' sel' : ''}">
          <button type="button" class="wc-tbtn" data-act="pick-day" data-d="${d}" aria-pressed="${d === day}" aria-label="${esc(name)}${d === t ? ', today' : ''}: ${esc(planLine(d))}"><b>${DOW[parse(d).getDay()]}</b><small>${parse(d).getDate()}</small><span class="wc-k k-${k}">${esc(short)}</span></button>
          <label class="lk-circ"><input type="checkbox" data-wkcheck="${d}" ${ok ? 'checked' : ''}><span aria-hidden="true"></span><span class="hd-sr">${esc(name)}, ${KIND[k]} done</span></label></li>`;
      }).join('')}</ul>`;
  }

  function renderRecord() {
    const el = $('fx-record'); if (!el) return;
    const p = latestPR(day);
    if (!p) { el.innerHTML = `<div class="fx-pr none"><div class="fx-pr-i" aria-hidden="true">🏆</div><div><h2 class="fx-pr-h">No records yet</h2><p>Lift more than your best from an earlier session to set one.</p></div></div>`; return; }
    const recent = (parse(day) - parse(p.d)) / 864e5 <= 7;
    el.innerHTML = `<div class="fx-pr"><div class="fx-pr-i" aria-hidden="true">🏆</div><div><h2 class="fx-pr-h">${recent ? 'New personal record' : 'Latest record'}</h2>
      <p>${esc(p.name)} · ${p.w} lb${p.r ? ' × ' + p.r : ''} (+${p.diff} lb)${recent ? '' : ' · ' + shortDate(p.d)}</p></div></div>`;
  }

  function renderList() {
    const el = $('fx-list'); if (!el) return;
    const k = kindOf(day), s = sess(day);
    if (k === 'rest') { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    if (k === 'lift') {
      const L = liftLetter(day), W = wo(L);
      const total = W.ex.reduce((a, e) => a + e.sets, 0), done = W.ex.reduce((a, e) => a + nDone(s, e), 0);
      el.innerHTML = `<div class="fx-h"><h3 class="fx-mini">Exercises</h3><span class="fx-sub">${done} of ${total} sets</span></div>
        ${W.ex.length ? '' : '<p class="fx-sub">No exercises yet. Add some under Your plan &amp; workouts.</p>'}
        <ul class="fx-exl">${W.ex.map((e, j) => {
          const n = nDone(s, e), mine = ((s && s.sets && s.sets[e.id]) || []).filter((x) => x && x.w != null);
          const last = lastTime(e.id, day);
          const w = isBW(e) ? null : (mine.length ? mine[mine.length - 1].w : last ? last.sets[last.sets.length - 1].w : null);
          return `<li><button type="button" class="fx-exrow" data-act="f-open" data-i="${j}" aria-label="${esc(e.name)}, ${e.sets} × ${esc(e.reps)}${w != null ? ', ' + w + ' lb' : ''}, ${n} of ${e.sets} sets done. Open in focus mode">
            <span class="n">${esc(e.name)}</span><small>${e.sets} × ${esc(e.reps)}${w != null ? ' · ' + w + ' lb' : ''}</small>
            <span class="fx-pips" aria-hidden="true">${Array.from({length: e.sets}, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></button></li>`;
        }).join('')}</ul>`;
    } else {
      const R = runFor(day), rd = (s && s.run && s.run.rounds) || [];
      el.innerHTML = `<div class="fx-h"><h3 class="fx-mini">Rounds</h3><span class="fx-sub">${rd.filter(Boolean).length} of ${R.n} rounds</span></div>
        <p class="fx-sub fx-tight">Warm up with a 5-minute brisk walk. Go at a pace where you could still talk. Tick rounds here if you ran without the timer.</p>
        <div class="fx-row" role="group" aria-label="Rounds done">${Array.from({length: R.n}, (_, i) => `<button type="button" class="fx-chip" data-act="round" data-i="${i}" aria-pressed="${!!rd[i]}">${R.n > 1 ? 'Round ' + (i + 1) : 'Done'}</button>`).join('')}</div>
        <div class="fx-fields"><label class="fx-field"><span>Total minutes</span><input class="fx-in" data-run="min" type="number" inputmode="decimal" min="0" max="300" step="1" value="${s && s.run && s.run.min != null ? s.run.min : ''}" placeholder="${R.total}"></label>
          <label class="fx-field"><span>Miles (optional)</span><input class="fx-in" data-run="mi" type="number" inputmode="decimal" min="0" max="50" step="0.01" value="${s && s.run && s.run.mi != null ? s.run.mi : ''}"></label></div>`;
    }
  }

  function renderStretch() {
    const el = $('fx-stretch'); if (!el) return;
    const k = kindOf(day), st = STRETCH[k], sd = (sess(day) && sess(day).stretch) || {};
    const n = st.items.filter((_, i) => sd[k + i]).length;
    el.innerHTML = `<div class="fx-h"><h2 class="fx-h2">${k === 'rest' ? 'Mobility' : 'Cool-down stretch'}</h2><span class="fx-sub">${n} of ${st.items.length}</span></div>
      <p class="fx-sub fx-tight">${esc(st.name)}</p>
      <ul class="fx-checks">${st.items.map(([nm, t], i) => `<li><label class="fx-check"><input type="checkbox" data-stretch="${k + i}" ${sd[k + i] ? 'checked' : ''}><span>${esc(nm)}</span></label><small>${esc(t)}</small></li>`).join('')}</ul>`;
  }

  function renderPlan() {
    const el = $('fg-plan'); if (!el) return;
    const order = [1, 2, 3, 4, 5, 6, 0];
    const c = {lift: 0, run: 0, rest: 0}; S.schedule.forEach((k) => c[k]++);
    const wk = (L) => `<div class="fx-wk"><h3 id="fx-wk-${L}">${esc(S.workouts[L].name)}</h3>
      <ol class="fx-exrows" aria-labelledby="fx-wk-${L}">${S.workouts[L].ex.map((e, i) => `<li class="fx-prow">
        <label class="fx-field fx-exn"><span class="hd-sr">${esc(S.workouts[L].name)} exercise ${i + 1}</span><input class="fx-in" data-exf="name" data-w="${L}" data-id="${e.id}" maxlength="40" placeholder="Exercise ${i + 1}" value="${esc(e.name)}"></label>
        <label class="fx-field fx-exs"><span>Sets</span><input class="fx-in" data-exf="sets" data-w="${L}" data-id="${e.id}" type="number" inputmode="numeric" min="1" max="10" value="${e.sets}"></label>
        <label class="fx-field fx-exr"><span>Reps</span><input class="fx-in" data-exf="reps" data-w="${L}" data-id="${e.id}" maxlength="16" value="${esc(e.reps)}"></label>
        <label class="fx-check fx-exb"><input type="checkbox" data-exf="bw" data-w="${L}" data-id="${e.id}" ${e.bw ? 'checked' : ''}><span>No weight</span></label>
        <button type="button" class="fx-ghost sm fx-exx" data-act="ex-rm" data-w="${L}" data-id="${e.id}" aria-label="Remove ${e.name ? esc(e.name) : 'row ' + (i + 1)} from ${esc(S.workouts[L].name)}">×</button></li>`).join('')}</ol>
      <button type="button" class="fx-ghost sm" data-act="ex-add" data-w="${L}">+ Add a row</button></div>`;
    // always open, and shows ONLY the picked day's plan (owner asked Dec 22 2026): lift day = that day's workout (A or B) to fill in,
    // run day = that day's run/walk, rest day = rest. The weekly split sits at the bottom.
    const k = kindOf(day), dn = `${DOW_LONG[parse(day).getDay()]} ${shortDate(day)}`, isT = day === todayISO();
    const nextOf = (kind) => { for (let i = 1; i <= 7; i++) { const x = parse(day); x.setDate(x.getDate() + i); const d = iso(x); if (kindOf(d) === kind) return d; } return null; };
    let body = '';
    if (k === 'lift') {
      const L = liftLetter(day), nx = nextOf('lift');
      body = `<p class="fx-sub">Each lift day has its own workout (set in the weekly split below).${nx ? ` Next lift: ${DOW_LONG[parse(nx).getDay()]}, ${esc(S.workouts[liftLetter(nx)].name)}.` : ''}</p>
        <div class="fx-h"><span class="fx-sub">Type a name in each blank. Empty rows are skipped.</span></div>
        <div class="fx-wks fx-one">${wk(L)}</div>`;
    } else if (k === 'run') {
      const R = runFor(day), cur = Math.min(R.w, RUNPLAN.length), sx = sess(day), rr = (sx && sx.run) || {}, nx = RUNPLAN[cur] || null;
      const steps = []; for (let i = 0; i < R.n; i++) { steps.push(`<li class="dp-run">Run <b>${R.r}</b> min</li>`); if (R.wk && i < R.n - 1) steps.push(`<li class="dp-walk">Walk <b>${R.wk}</b> min</li>`); }
      body = `<div class="dp-tiles">
          <div class="dp-tile"><span>Build-up</span><b>Week ${cur}</b><small>of ${RUNPLAN.length}</small></div>
          <div class="dp-tile"><span>Today's run</span><b>${R.total} min</b><small>${esc(runText(R))}</small></div>
          <div class="dp-tile"><span>Logged</span><b>${rr.min != null && rr.min !== '' ? esc(String(rr.min)) + ' min' : '—'}</b><small>${rr.mi != null && rr.mi !== '' ? esc(String(rr.mi)) + ' mi' : 'no miles yet'}</small></div>
        </div>
        <h3 class="dp-h3">The run, step by step</h3><ol class="dp-steps">${steps.join('')}</ol>
        <p class="fx-sub">${nx ? `Next week: ${esc(runText({r: nx[0], wk: nx[1], n: nx[2]}))}. ` : ''}Warm up with a 5 minute walk first. If it feels hard, repeat an easier week.</p>`;
    } else {
      const nx = nextOf('lift');
      body = `<div class="dp-rest"><b>Rest day</b><p>No lifting or running today. Let your body recover: sleep well, drink your water, and an easy walk is fine.
        The rest-day mobility list is in the Cool-down box.</p></div>${nx ? `<p class="fx-sub">Next up: ${DOW_LONG[parse(nx).getDay()]}, ${esc(S.workouts[liftLetter(nx)].name)}.</p>` : ''}`;
    }
    el.innerHTML = `<div class="fx-h fx-planhead"><h2 class="fx-h2">Your plan &amp; workouts</h2><span class="dp-chip dp-${k}">${isT ? 'Today · ' : ''}${esc(dn)} · ${k === 'lift' ? esc(S.workouts[liftLetter(day)].name) : k === 'run' ? 'Run day' : 'Rest day'}</span></div>
      ${body}
      <div class="dp-split"><h3 class="dp-h3">Weekly split <span class="fx-sub">${c.lift} lift · ${c.run} run · ${c.rest} rest</span></h3>
      <div class="fx-sched">${order.map((i) => `<label class="fx-field${parse(day).getDay() === i ? ' dp-on' : ''}"><span>${DOW[i]}</span><select class="fx-in" data-sched="${i}">${[['liftA', 'Lift A'], ['liftB', 'Lift B'], ['run', KIND.run], ['rest', KIND.rest]].map(([v, t]) => `<option value="${v}" ${(S.schedule[i] === 'lift' ? 'lift' + ((S.letters && S.letters[i]) || 'A') : S.schedule[i]) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`).join('')}</div></div>`;
  }

  function renderRuns() {
    const el = $('fg-runs'); if (!el) return;
    const cur = Math.min(weekNo(day), RUNPLAN.length);
    el.innerHTML = `<details${runsOpen ? ' open' : ''}><summary><h2 class="fx-h2">Run/walk build-up</h2><span class="fx-sub">Week ${cur} of ${RUNPLAN.length}</span></summary>
      <ol class="fx-runl">${RUNPLAN.map((r, i) => `<li class="${i + 1 === cur ? 'cur' : ''}"><b>Week ${i + 1}${i === RUNPLAN.length - 1 ? '+' : ''}</b><span>${runText({r: r[0], wk: r[1], n: r[2]})}</span></li>`).join('')}</ol>
      <p class="fx-sub">If a week feels hard, repeat it. The plan moves on by date, but you can stay on an easier week by doing its run/walk instead.</p></details>`;
  }

  // ---- focus mode ----
  const curWorkout = () => wo(liftLetter(day));
  const firstOpenSet = (s, e) => { for (let i = 0; i < e.sets; i++) { const v = s.sets[e.id] && s.sets[e.id][i]; if (!v || !v.d) return i; } return e.sets - 1; };
  const exDone = (s, e) => nDone(s, e) >= e.sets;
  function draft(s, e, i) {
    const row = (s.sets[e.id] || []), v = row[i] || {};
    let w = v.w;
    if (w == null) for (let j = i - 1; j >= 0; j--) if (row[j] && row[j].w != null) { w = row[j].w; break; }
    if (w == null) { const last = lastTime(e.id, day); if (last) { const ls = last.sets; w = (ls[i] || ls[ls.length - 1]).w; } }
    let r = v.r; if (r == null) r = target(e) || null;
    return {w: w == null ? '' : w, r: r == null ? '' : r};
  }
  function phases() {
    const R = runFor(day), out = [];
    for (let i = 0; i < R.n; i++) { out.push({t: 'Run', min: R.r, round: i}); if (R.wk && i < R.n - 1) out.push({t: 'Walk', min: R.wk, round: i}); }
    return out;
  }
  const setInert = (on) => document.querySelectorAll('.hd-nav, .ap-side, .ap-top, .ap-bar, #forge-page > :not(#fx-focus), .lk-sub.active:not(#forge-page)').forEach((el) => { el.inert = on; });

  function openFocus(i, opener) {
    const s = ensure(day), k = kindOf(day);
    F.opener = opener || null;
    if (k === 'lift') {
      const W = curWorkout(); if (!W.ex.length) return;
      F.i = i != null ? clamp(i, 0, W.ex.length - 1) : Math.max(0, W.ex.findIndex((e) => !exDone(s, e)));
      F.set = firstOpenSet(s, W.ex[F.i]); F.restOver = false;
    } else if (k === 'run') {
      if (RT.day !== day) { const rd = s.run.rounds || []; const ph = phases(); let p = ph.findIndex((x) => x.t === 'Run' && !rd[x.round]); if (p < 0) p = ph.length; Object.assign(RT, {day, p, end: 0, left: null, running: false}); }
    } else return;
    F.open = true;
    document.documentElement.classList.add('fx-lock');
    setInert(true);
    renderFocus();
    const m = $('fx-main') || document.querySelector('#fx-focus button'); if (m) m.focus();
    if (!F.timer) F.timer = setInterval(tick, 250);
  }
  function closeFocus() {
    F.open = false;
    clearInterval(F.timer); F.timer = 0;
    document.documentElement.classList.remove('fx-lock');
    setInert(false);
    const el = $('fx-f-body'); if (el) el.innerHTML = '';
    $('fx-focus').hidden = true;
    render();
    const back = (F.opener && document.contains(F.opener)) ? F.opener : document.querySelector('#fx-quest button');
    if (back) back.focus();
  }

  function renderFocus() {
    const box = $('fx-focus'), el = $('fx-f-body'); if (!box || !el) return;
    box.hidden = false;
    el.innerHTML = kindOf(day) === 'run' ? runFocusHTML() : liftFocusHTML();
    tick(true);
  }

  const clockHTML = (s) => `<span class="fx-clock" id="fx-clock" aria-hidden="true">${s.t0 ? mmss(Date.now() - s.t0) : ''}</span>`;
  const closeBtn = '<button type="button" class="fx-round" data-act="f-close" aria-label="Close focus mode">✕</button>';

  function liftFocusHTML() {
    const s = ensure(day), W = curWorkout();
    if (!W.ex.length) return `<div class="fx-f-bar">${closeBtn}<span id="fx-f-name">${esc(W.name)}</span><span></span></div><p>No exercises yet.</p>`;
    F.i = clamp(F.i, 0, W.ex.length - 1);
    const e = W.ex[F.i]; F.set = clamp(F.set, 0, e.sets - 1);
    const bw = isBW(e), timed = isTimed(e), unit = timed ? 'sec' : 'reps';
    const row = s.sets[e.id] || [];
    const cur = draft(s, e, F.set), curDone = !!(row[F.set] && row[F.set].d);
    const last = lastTime(e.id, day);
    const ready = !bw && last && last.sets.length >= e.sets && target(e) > 0 && last.sets.every((x) => (x.r || 0) >= target(e));
    const allDone = W.ex.every((x) => exDone(s, x));
    const nextIdx = W.ex.findIndex((x, j) => j !== F.i && !exDone(s, x));
    const logged = loggedKinds(day).lift;
    let main;
    if (!curDone && !exDone(s, e)) main = `<button type="button" class="fx-btn fx-big" id="fx-main" data-act="f-strike">Set ${F.set + 1} done · ${cur.r === '' ? '' : cur.r + ' '}${unit}</button>`;
    else if (!allDone && nextIdx >= 0) main = `<button type="button" class="fx-btn fx-big" id="fx-main" data-act="f-goto" data-i="${nextIdx}">Next: ${esc(W.ex[nextIdx].name)} ›</button>`;
    else main = logged ? `<p class="fx-f-done">✓ Workout logged</p><button type="button" class="fx-btn fx-big" id="fx-main" data-act="f-close">Back to Fitness</button>`
      : `<button type="button" class="fx-btn fx-big" id="fx-main" data-act="f-finish">Finish &amp; log workout</button>`;
    const bigNum = bw
      ? `<div class="fx-w"><button type="button" class="fx-pm" data-act="f-r" data-d="${timed ? -5 : -1}" aria-label="${timed ? '5 seconds less' : 'One rep less'}">−</button>
          <label class="fx-numwrap"><span class="hd-sr">${timed ? 'Seconds' : 'Reps'} for set ${F.set + 1}</span><input class="fx-num" id="fx-r" type="number" inputmode="numeric" min="0" max="999" step="1" value="${esc(cur.r)}"></label><span class="fx-unit">${unit}</span>
          <button type="button" class="fx-pm" data-act="f-r" data-d="${timed ? 5 : 1}" aria-label="${timed ? '5 seconds more' : 'One rep more'}">+</button></div>`
      : `<div class="fx-w"><button type="button" class="fx-pm" data-act="f-w" data-d="-5" aria-label="5 pounds less">−</button>
          <label class="fx-numwrap"><span class="hd-sr">Weight in pounds for set ${F.set + 1}</span><input class="fx-num" id="fx-w" type="number" inputmode="decimal" min="0" max="2000" step="2.5" value="${esc(cur.w)}" placeholder="0"></label><span class="fx-unit">lb</span>
          <button type="button" class="fx-pm" data-act="f-w" data-d="5" aria-label="5 pounds more">+</button></div>
        <div class="fx-reps"><span aria-hidden="true">Reps</span><button type="button" class="fx-pm sm" data-act="f-r" data-d="-1" aria-label="One rep less">−</button>
          <label><span class="hd-sr">Reps for set ${F.set + 1}</span><input class="fx-num sm" id="fx-r" type="number" inputmode="numeric" min="0" max="500" step="1" value="${esc(cur.r)}"></label>
          <button type="button" class="fx-pm sm" data-act="f-r" data-d="1" aria-label="One rep more">+</button></div>`;
    const pills = Array.from({length: e.sets}, (_, i) => { const ok = !!(row[i] && row[i].d); return `<button type="button" class="fx-sb${ok ? ' ok' : ''}${i === F.set ? ' cur' : ''}" data-act="f-set" data-i="${i}" aria-pressed="${ok}" aria-label="Set ${i + 1}${ok ? ', done. Tap to redo' : i === F.set ? ', current set' : ''}">Set ${i + 1}${ok ? ' ✓' : ''}</button>`; }).join('');
    const resting = F.restEnd > Date.now();
    const rest = resting
      ? `<div class="fx-timer" aria-hidden="true"><svg width="170" height="170" viewBox="0 0 170 170" id="fx-tr">${ring(170, 74, 11, 1, COL.sageOnBone, COL.boneTrack)}</svg><b id="fx-rest-t">${mmss(F.restEnd - Date.now())}</b><small>REST</small></div>
         <div class="fx-row fx-center"><button type="button" class="fx-pill" data-act="f-rest-add">+30 s</button><button type="button" class="fx-pill" data-act="f-rest-skip">Skip rest</button></div>`
      : `<p class="fx-rest-idle">${F.restOver ? '<b>Rest done.</b> Back to it!' : `A ${REST_SEC(e)}-second rest timer starts when you finish a set.`}</p>`;
    return `<div class="fx-f-bar">${closeBtn}<span>${esc(W.name)}</span>${clockHTML(s)}</div>
      <div class="fx-seg" aria-hidden="true">${W.ex.map((x, j) => `<i class="${exDone(s, x) ? 'on' : ''}${j === F.i ? ' cur' : ''}"></i>`).join('')}</div>
      <div class="fx-f-ex"><button type="button" class="fx-round" data-act="f-goto" data-i="${F.i - 1}" aria-label="Previous exercise" ${F.i === 0 ? 'disabled' : ''}>‹</button>
        <div><small>Exercise ${F.i + 1} of ${W.ex.length}</small><h2 id="fx-f-name">${esc(e.name)}</h2></div>
        <button type="button" class="fx-round" data-act="f-goto" data-i="${F.i + 1}" aria-label="Next exercise" ${F.i === W.ex.length - 1 ? 'disabled' : ''}>›</button></div>
      <p class="fx-f-last">${last ? `Last time: ${esc(setsLine(last.sets, e))}` : bw ? 'First time: go steady. Good form beats speed.' : 'First time: pick a weight you could lift a few more times than the target.'} · <b>Goal: ${target(e) ? Array(e.sets).fill(target(e)).join(', ') + (timed ? ' sec' : '') : esc(e.reps)}</b></p>
      ${ready ? '<p class="fx-ready">You hit every rep last time. Ready to add 5 lb?</p>' : ''}
      <div class="fx-wcard">${bigNum}<div class="fx-sets" role="group" aria-label="Sets">${pills}</div></div>
      <div class="fx-rest" id="fx-rest">${rest}</div>
      ${main}`;
  }

  function runFocusHTML() {
    const s = ensure(day), R = runFor(day), ph = phases(), rd = s.run.rounds || [];
    const logged = loggedKinds(day).run;
    const bar = `<div class="fx-f-bar">${closeBtn}<span>Run &amp; walk · week ${Math.min(R.w, RUNPLAN.length)}</span>${clockHTML(s)}</div>
      <div class="fx-seg" aria-hidden="true">${Array.from({length: R.n}, (_, i) => `<i class="${rd[i] ? 'on' : ''}${ph[RT.p] && ph[RT.p].round === i ? ' cur' : ''}"></i>`).join('')}</div>`;
    if (RT.p >= ph.length) {
      return bar + `<div class="fx-f-ex one"><div><small>All ${R.n} round${R.n > 1 ? 's' : ''} done</small><h2 id="fx-f-name">Run complete</h2></div></div>
        <p class="fx-f-last">Walk easy for a few minutes, then do the cool-down stretch.</p>
        <div class="fx-wcard"><div class="fx-fields">
          <label class="fx-field"><span>Total minutes</span><input class="fx-in" data-run="min" type="number" inputmode="decimal" min="0" max="300" step="1" value="${s.run.min != null ? s.run.min : R.total}"></label>
          <label class="fx-field"><span>Miles (optional)</span><input class="fx-in" data-run="mi" type="number" inputmode="decimal" min="0" max="50" step="0.01" value="${s.run.mi != null ? s.run.mi : ''}"></label></div></div>
        ${logged ? `<p class="fx-f-done">✓ Run logged to your progress</p><button type="button" class="fx-btn fx-big" id="fx-main" data-act="f-close">Back to Fitness</button>`
                 : `<button type="button" class="fx-btn fx-big" id="fx-main" data-act="f-finish">Finish &amp; log the run</button>`}
        <div class="fx-row fx-center"><button type="button" class="fx-pill" data-act="run-restart">Start the timer again</button></div>`;
    }
    const p = ph[RT.p], next = ph[RT.p + 1];
    const left = RT.running ? RT.end - Date.now() : (RT.left != null ? RT.left : p.min * 60000);
    const started = RT.running || RT.left != null;
    return bar + `<div class="fx-f-ex one"><div><small>Round ${p.round + 1} of ${R.n}</small><h2 id="fx-f-name">${p.t}</h2></div></div>
      <p class="fx-f-last">${RT.p === 0 && !started ? 'Warm up first with a 5-minute brisk walk. ' : ''}${next ? `Next: ${next.t.toLowerCase()} ${next.min} min` : 'Last run of the day!'}</p>
      <div class="fx-rest"><div class="fx-timer big" aria-hidden="true"><svg width="220" height="220" viewBox="0 0 220 220" id="fx-tr">${ring(220, 96, 13, left / (p.min * 60000), p.t === 'Run' ? COL.sageOnBone : COL.goldOnBone, COL.boneTrack)}</svg><b id="fx-rest-t">${mmss(left)}</b><small>${p.t.toUpperCase()}</small></div></div>
      <button type="button" class="fx-btn fx-big" id="fx-main" data-act="run-toggle">${RT.running ? 'Pause' : started ? 'Resume' : `Start: ${p.t.toLowerCase()} ${p.min} min`}</button>
      <div class="fx-row fx-center"><button type="button" class="fx-pill" data-act="run-skip">Skip to next ›</button></div>`;
  }

  // timer tick: updates numbers in place; re-renders only when a timer finishes
  function tick(paintOnly) {
    if (!F.open) return;
    const s = sess(day), now = Date.now();
    const clk = $('fx-clock'); if (clk && s && s.t0) clk.textContent = mmss(now - s.t0);
    const t = $('fx-rest-t'), tr = $('fx-tr');
    const setRing = (frac) => { const c = tr && tr.querySelectorAll('circle')[1]; if (!c) return; const len = parseFloat(c.getAttribute('stroke-dasharray')); c.setAttribute('stroke-dashoffset', (len * (1 - clamp(frac, 0, 1))).toFixed(1)); c.setAttribute('stroke-opacity', frac > 0 ? '1' : '0'); };
    if (kindOf(day) === 'run') {
      const p = phases()[RT.p]; if (!p || !RT.running) return;
      const left = RT.end - now;
      if (left <= 0) { if (paintOnly !== true) refresh(() => advanceRun(true)); return; }
      if (t) t.textContent = mmss(left); setRing(left / (p.min * 60000));
      return;
    }
    if (F.restEnd) {
      const left = F.restEnd - now;
      if (left <= 0) {
        if (paintOnly === true) return;
        F.restEnd = 0; F.restOver = true; buzz([200, 100, 200]); announce('Rest done. Next set.');
        refresh(renderFocus); return;
      }
      if (t) t.textContent = mmss(left); setRing(left / (F.restDur * 1000));
    }
  }
  function advanceRun(auto) {
    const s = ensure(day), ph = phases(), p = ph[RT.p];
    if (p && p.t === 'Run' && auto) { s.run.rounds = s.run.rounds || []; s.run.rounds[p.round] = true; }
    RT.p++;
    const n = ph[RT.p];
    if (n) {
      if (RT.running) RT.end = Date.now() + n.min * 60000; else RT.left = null;
      buzz(n.t === 'Run' ? [300, 100, 300] : [200]);
      announce(`${n.t} ${n.min} minute${n.min === 1 ? '' : 's'}.`);
    } else {
      RT.running = false; RT.left = null;
      if (s.run.min == null) s.run.min = runFor(day).total;
      buzz([300, 120, 300, 120, 300]); announce('All rounds done. Well run!');
    }
    save(); render();
  }
  function announce(text) { const l = $('fx-live'); if (!l) return; l.textContent = ''; setTimeout(() => { l.textContent = text; }, 50); }

  // re-render while keeping keyboard focus on the same control
  function keyOf(el) {
    if (!el || !el.dataset) return null;
    if (el.id) return '#' + el.id;
    const d = el.dataset;
    if (d.act) return `[data-act="${d.act}"]` + ['i', 'd', 'k', 'w'].map((x) => (d[x] != null ? `[data-${x}="${d[x]}"]` : '')).join('');
    if (d.stretch) return `[data-stretch="${d.stretch}"]`;
    if (d.wkcheck) return `[data-wkcheck="${d.wkcheck}"]`;
    if (d.sched) return `[data-sched="${d.sched}"]`;
    if (d.run) return `[data-run="${d.run}"]`;
    return null;
  }
  function refresh(fn) {
    const k = keyOf(document.activeElement); fn();
    const scope = F.open ? $('fx-focus') : $('forge-page');
    let t = k && scope.querySelector(k);
    if (t && t.disabled) t = null;
    if (!t && F.open) t = $('fx-main') || scope.querySelector('button');
    if (t && t !== document.activeElement) t.focus({preventScroll: true});
  }

  // ---- write the lift or run into the day log ----
  async function setLogged(on, d) {
    d = d || day;
    const k = kindOf(d);
    const prev = Object.assign({}, logRow(d) || {});
    delete prev.id;
    const kinds = new Set(String(prev.workout || '').split('+').filter(Boolean));
    if (on) { kinds.add(k); kinds.delete('rest'); } else kinds.delete(k);
    const order = ['lift', 'run', 'rest'];
    const merged = Object.assign({}, prev, {date: d});
    if (kinds.size) merged.workout = order.filter((x) => kinds.has(x)).join('+'); else delete merged.workout;
    if (k === 'run') {
      const s = ensure(d);
      if (on) { if (s.run.min != null) merged.run_min = s.run.min; else if (merged.run_min == null) merged.run_min = runFor(d).total; if (s.run.mi != null) merged.run_mi = s.run.mi; }
      else { delete merged.run_min; delete merged.run_mi; }
    }
    try {
      const db = await lkUse('db');
      await db.doc('data/health/days/' + d).set(merged);
      ensure(d).logged = on; save();
      MSG = {text: on ? 'Logged. One session closer to your goal.' : 'Removed from your log.', bad: false};
      refresh(render); return true;
    } catch (e) { MSG = {text: 'That wasn’t saved. Try again.', bad: true}; refresh(render); return false; }
  }

  // ---- focus-mode actions ----
  function liftCtx() { const s = ensure(day), W = curWorkout(), e = W.ex[F.i]; return {s, W, e}; }
  function saveDraft(field, value) {
    const {s, e} = liftCtx(); if (!e) return;
    s.sets[e.id] = s.sets[e.id] || [];
    const v = s.sets[e.id][F.set] = Object.assign({}, s.sets[e.id][F.set] || {});
    v[field] = value; s.w = liftLetter(day); (s.names = s.names || {})[e.id] = e.name; save();
  }
  function relabel(r) { const m = $('fx-main'); if (m && m.dataset.act === 'f-strike') m.textContent = m.textContent.replace(/· .*$/, `· ${r == null ? '' : r + ' '}${/sec$/.test(m.textContent) ? 'sec' : 'reps'}`); }
  function strike() {
    const {s, W, e} = liftCtx(); if (!e) return;
    const wi = $('fx-w'), ri = $('fx-r');
    s.sets[e.id] = s.sets[e.id] || [];
    s.sets[e.id][F.set] = {w: wi ? num(wi.value) : null, r: ri ? num(ri.value) : null, d: true};
    s.w = liftLetter(day); (s.names = s.names || {})[e.id] = e.name;
    if (!s.t0) s.t0 = Date.now();
    save();
    F.set = firstOpenSet(s, e); F.restOver = false;
    if (!W.ex.every((x) => exDone(s, x))) { F.restDur = REST_SEC(e); F.restEnd = Date.now() + F.restDur * 1000; } else F.restEnd = 0;
    buzz(30);
    refresh(render);
  }

  // ---- events ----
  async function onClick(ev) {
    const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act;
    const newDay = (d) => { day = d; MSG = {text: '', bad: false}; refresh(render); };
    if (a === 'day-prev') newDay(addDays(day, -1));
    else if (a === 'day-next') newDay(addDays(day, 1));
    else if (a === 'day-today') newDay(todayISO());
    else if (a === 'pick-day') newDay(b.dataset.d);
    else if (a === 'wk-prev' || a === 'wk-next') newDay(addDays(day, a === 'wk-prev' ? -7 : 7));
    else if (a === 'kind') { const s = ensure(day); s.kind = b.dataset.k; s.kindSet = 1; save(); refresh(render); }
    else if (a === 'ab') { const s = ensure(day); s.w = b.dataset.w; save(); refresh(render); }
    else if (a === 'round') {
      const s = ensure(day); const R = runFor(day); s.run.rounds = s.run.rounds || [];
      s.run.rounds[+b.dataset.i] = !s.run.rounds[+b.dataset.i];
      if (s.run.min == null && s.run.rounds.filter(Boolean).length === R.n) s.run.min = R.total;
      RT.day = null; save(); refresh(render);
    }
    else if (a === 'log') setLogged(true);
    else if (a === 'unlog') setLogged(false);
    else if (a === 'go-stretch') { const c = document.querySelector('#fx-stretch input'); if (c) { c.scrollIntoView({behavior: 'smooth', block: 'center'}); c.focus({preventScroll: true}); } }
    else if (a === 'ex-rm') { const W = S.workouts[b.dataset.w], at = W.ex.findIndex((x) => x.id === b.dataset.id); W.ex = W.ex.filter((x) => x.id !== b.dataset.id); save(); render(); const rows = document.querySelectorAll(`[data-exf="name"][data-w="${b.dataset.w}"]`); const f = rows[Math.min(at, rows.length - 1)] || document.querySelector(`[data-act="ex-add"][data-w="${b.dataset.w}"]`); if (f) f.focus(); }
    else if (a === 'ex-add') { const W = S.workouts[b.dataset.w]; W.ex.push(blankEx()); save(); render(); const rows = document.querySelectorAll(`[data-exf="name"][data-w="${b.dataset.w}"]`); if (rows.length) rows[rows.length - 1].focus(); }
    // focus mode
    else if (a === 'f-open') openFocus(b.dataset.i != null ? +b.dataset.i : null, b);
    else if (a === 'f-close') closeFocus();
    else if (a === 'f-goto') { const s = ensure(day), W = curWorkout(); F.i = clamp(+b.dataset.i, 0, W.ex.length - 1); F.set = firstOpenSet(s, W.ex[F.i]); F.restOver = false; refresh(renderFocus); }
    else if (a === 'f-set') {
      const {s, e} = liftCtx(); const i = +b.dataset.i; const v = s.sets[e.id] && s.sets[e.id][i];
      if (v && v.d) { v.d = false; save(); }
      F.set = i; refresh(render);
    }
    else if (a === 'f-w' || a === 'f-r') {
      const inp = $(a === 'f-w' ? 'fx-w' : 'fx-r'); if (!inp) return;
      const v = Math.max(0, (num(inp.value) || 0) + Number(b.dataset.d));
      inp.value = v; saveDraft(a === 'f-w' ? 'w' : 'r', v);
      if (a === 'f-r') relabel(v);
    }
    else if (a === 'f-strike') strike();
    else if (a === 'f-rest-add') { F.restEnd += 30000; F.restDur += 30; tick(true); }
    else if (a === 'f-rest-skip') { F.restEnd = 0; F.restOver = false; refresh(renderFocus); }
    else if (a === 'f-finish') { const ok = await setLogged(true); if (ok) closeFocus(); }
    else if (a === 'run-toggle') {
      const p = phases()[RT.p]; if (!p) return;
      const s = ensure(day); if (!s.t0) { s.t0 = Date.now(); save(); }
      if (RT.running) { RT.left = Math.max(0, RT.end - Date.now()); RT.running = false; }
      else { RT.end = Date.now() + (RT.left != null ? RT.left : p.min * 60000); RT.running = true; }
      refresh(renderFocus);
    }
    else if (a === 'run-skip') refresh(() => advanceRun(false));
    else if (a === 'run-restart') { Object.assign(RT, {day, p: 0, end: 0, left: null, running: false}); refresh(renderFocus); }
  }
  function onInput(ev) {
    const t = ev.target;
    if (t.id === 'fx-w') saveDraft('w', num(t.value));
    else if (t.id === 'fx-r') { saveDraft('r', num(t.value)); relabel(num(t.value)); }
  }
  function onChange(ev) {
    const t = ev.target;
    if (t.id === 'fg-date' && t.value) { day = t.value; MSG = {text: '', bad: false}; render(); }
    else if (t.dataset.exf) {
      const e = S.workouts[t.dataset.w].ex.find((x) => x.id === t.dataset.id); if (!e) return;
      const f = t.dataset.exf;
      if (f === 'name') e.name = t.value.trim().slice(0, 40);
      else if (f === 'sets') e.sets = Math.max(1, Math.min(10, parseInt(t.value, 10) || 3));
      else if (f === 'reps') e.reps = t.value.trim() || '10';
      else if (f === 'bw') e.bw = t.checked;
      save();
      // redraw everything but the rows being typed in, so Tab keeps moving to the next blank
      renderHead(); renderQuest(); renderRings(); renderStats(); renderWeek(); renderRecord(); renderList();
      if (f === 'name') { const x = t.closest('.fx-prow') && t.closest('.fx-prow').querySelector('.fx-exx'); if (x) x.setAttribute('aria-label', `Remove ${e.name || 'this row'} from ${S.workouts[t.dataset.w].name}`); }
    }
    else if (t.dataset.sched != null) { const i = +t.dataset.sched, v = t.value; S.letters = S.letters || {}; if (v === 'liftA' || v === 'liftB') { S.schedule[i] = 'lift'; S.letters[i] = v.slice(-1); } else { S.schedule[i] = v; delete S.letters[i]; } save(); refresh(render); }
    else if (t.dataset.wkcheck) {
      const d = t.dataset.wkcheck, k = kindOf(d);
      if (k === 'rest') { S.checks = S.checks || {}; S.checks[d] = t.checked; save(); refresh(render); }
      else setLogged(t.checked, d);
    }
    else if (t.dataset.stretch) { const s = ensure(day); s.stretch[t.dataset.stretch] = t.checked; save(); refresh(render); }
    else if (t.dataset.run) { const s = ensure(day); s.run[t.dataset.run] = num(t.value); save(); }
  }
  function onKey(ev) {
    if (!F.open) return;
    if (ev.key === 'Escape') { ev.preventDefault(); closeFocus(); return; }
    if (ev.key !== 'Tab') return;
    const f = [...$('fx-focus').querySelectorAll('button:not([disabled]), input')].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }

  function start() {
    const page = $('forge-page'); if (!page) return;
    page.addEventListener('click', onClick);
    page.addEventListener('input', onInput);
    page.addEventListener('change', onChange);
    page.addEventListener('keydown', onKey);
    page.addEventListener('toggle', (e) => { if (e.target.closest('#fg-plan')) planOpen = e.target.open; if (e.target.closest('#fg-runs')) runsOpen = e.target.open; }, true);
    document.documentElement.classList.toggle('lk-forge', location.hash === '#forge');
    (LK._pg.forge = LK._pg.forge || []).push(render); // so a Fitness box moved to another tab gets drawn there
    window.addEventListener('lk:page', (e) => {
      const on = e.detail === 'forge';
      document.documentElement.classList.toggle('lk-forge', on);
      const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', '#5E5750');
      if (on) render(); else if (F.open) closeFocus();
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && F.open) tick(); });
  }
  // for the Today page: what today's workout is and whether it's logged
  window.LK = window.LK || {};
  LK.forge = {
    log: (on) => setLogged(on, todayISO()),
    // the plan for any day (the Calendar colours lift and run days): {kind: lift|run|rest, letter, name, logged}
    plan: (d) => { const k = kindOf(d), L = k === 'lift' ? liftLetter(d) : '', W = L && S.workouts[L]; return {kind: k, letter: L, name: W ? W.name : k === 'run' ? 'Run & walk' : 'Rest', logged: k !== 'rest' && !!loggedKinds(d)[k]}; }, // tick today's lift/run from the Today Reminders box
    today() {
      const d = todayISO(), k = kindOf(d), lk = loggedKinds(d), s = sess(d);
      let title = 'Rest day', meta = 'Mobility routine and an easy walk.';
      if (k === 'lift') { const W = wo(liftLetter(d)), total = W.ex.reduce((a, e) => a + e.sets, 0), done = W.ex.reduce((a, e) => a + nDone(s, e), 0); title = W.name; meta = `${W.ex.length} exercises · ${total} sets` + (done ? ` · ${done} done` : ''); }
      else if (k === 'run') { const R = runFor(d); title = `Run & walk · week ${Math.min(R.w, RUNPLAN.length)}`; meta = `${runText(R)} · about ${R.total} min`; }
      return {kind: k, title, meta, logged: k === 'rest' ? stretchDone(d) : !!lk[k], streak: streak()};
    }
  };
  window.lighterKnight = Object.assign(window.lighterKnight || {}, {
    exportForge: () => JSON.stringify(S, null, 2),
    importForge: (text) => { S = Object.assign(fresh(), JSON.parse(text) || {}); save(); render(); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
