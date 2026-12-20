/*
 * today.js — the Today home screen (#today): one glance at the whole day, pulled from the other tabs.
 * Workout (from the Workout tab), schedule and to-dos (Planner), habits, health (Apple Watch sync), water,
 * money this month, the journal mood and the top goal. Tapping things here changes them in their own tab too.
 * Nothing is stored by this file itself.
 */
(function () {
  const {$, esc, fmt, today, usd: money} = LK;
  const hello = () => { const h = new Date().getHours(); return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  const card = (id, title, link, linkText, body, cls) => `<article class="fx-card td-card ${cls || ''}" id="${id}" aria-labelledby="${id}-h">
      <div class="fx-h"><h2 class="fx-h2" id="${id}-h">${title}</h2>${link ? `<a class="fx-link td-more" href="#${link}">${linkText || 'Open'}<span class="hd-sr"> ${title}</span> ›</a>` : ''}</div>${body}</article>`;

  function workout() {
    const w = LK.forge ? LK.forge.today() : null;
    const pct = window.hdSum ? window.hdSum('summit_pct') : null;
    if (!w) return '';
    return `<article class="fx-quest td-quest" id="td-workout" aria-labelledby="td-workout-h">
      <p class="fx-qk">Today’s workout${w.streak ? ` · <span>${w.streak}-day streak</span>` : ''}</p>
      <h2 class="fx-qt" id="td-workout-h">${esc(w.title)}</h2><p class="fx-qm">${esc(w.meta)}</p>
      ${w.logged ? `<p class="fx-logged">✓ ${w.kind === 'rest' ? 'Mobility done' : 'Logged'}</p>` : `<a class="fx-btn fx-big" href="#forge">${w.kind === 'rest' ? 'Start mobility' : w.kind === 'run' ? 'Start the run' : 'Start the workout'}</a>`}
      ${pct != null ? `<a class="td-journey" href="#journey"><span>Overall progress</span><b>${pct}%</b><span class="td-pbar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></span></a>` : ''}
    </article>`;
  }
  function plan() {
    const P = LK.planner; if (!P) return '';
    const ev = P.events(), tk = P.tasks();
    const now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const body = `${ev.length ? `<ul class="pl-evs td-evs">${ev.map((e) => `<li class="${e.time && e.time < hm ? 'past' : ''}"><b>${P.time12(e.time)}</b><span>${esc(e.title)}</span></li>`).join('')}</ul>` : ''}
      ${tk.length ? `<ul class="fx-checks">${tk.map((x) => `<li><label class="fx-check"><input type="checkbox" data-task="${x.id}" ${x.done ? 'checked' : ''}><span>${esc(x.text)}</span></label></li>`).join('')}</ul>` : ''}
      ${!ev.length && !tk.length ? '<p class="fx-sub">Nothing planned yet.</p>' : ''}
      <form class="pl-add" id="td-task-form"><label class="fx-field pl-grow"><span class="hd-sr">Add a to-do for today</span><input class="fx-in" name="text" maxlength="120" required placeholder="Add a to-do for today"></label><button class="fx-ghost" type="submit">Add</button></form>`;
    const left = tk.filter((x) => !x.done).length;
    const hol = P.holidays ? P.holidays() : [];
    return card('td-plan', 'Today’s plan', 'planner', 'Planner', `${hol.length ? `<p class="td-hol">${hol.map((h) => esc(h.name) + (h.fed ? ' · federal holiday' : '')).join(' · ')}</p>` : ''}<p class="fx-sub td-count">${ev.length} event${ev.length === 1 ? '' : 's'} · ${left} to-do${left === 1 ? '' : 's'} left</p>` + body);
  }
  function habits() {
    const H = LK.habits; if (!H) return '';
    const list = H.list(), done = list.filter((h) => h.done).length;
    return card('td-habits', 'Habits', 'habits', 'Habits', `<p class="fx-sub td-count">${done} of ${list.length} done</p>
      <div class="td-habits">${list.map((h) => `<button type="button" class="td-hab" data-act="habit" data-id="${h.id}" aria-pressed="${h.done}"><span class="hb-ic" aria-hidden="true">${esc(h.icon)}</span><span>${esc(h.name)}</span><span class="td-tick" aria-hidden="true">${h.done ? '✓' : ''}</span></button>`).join('') || '<p class="fx-sub">No habits yet.</p>'}</div>`);
  }
  function health() {
    const L = LK.health; if (!L) return '';
    const r = L.day(), g = L.goals();
    const tile = (k, label, v, goal, f) => `<div class="td-stat"><small>${label}</small><b>${v != null ? f(v) : '—'}</b>${goal ? `<span class="td-pbar" aria-hidden="true"><i class="${v >= goal ? 'ok' : ''}" style="width:${v != null ? Math.min(100, v / goal * 100).toFixed(0) : 0}%"></i></span>` : ''}</div>`;
    const sl = r.sleep != null ? r.sleep : (LK.camp ? LK.camp.sleep() : null);
    return card('td-health', 'Health', 'health', 'Health', `<div class="td-stats">
        ${tile('steps', 'Steps', r.steps, g.steps, (v) => Math.round(v).toLocaleString())}
        ${tile('sleep', 'Sleep', sl, g.sleep, (v) => `${Math.floor(v)}h ${String(Math.round((v % 1) * 60)).padStart(2, '0')}m`)}
        ${tile('active', 'Active cal', r.active, g.active, (v) => Math.round(v).toLocaleString())}
        ${tile('rhr', 'Resting HR', r.rhr, 0, (v) => Math.round(v) + ' bpm')}</div>
      <div class="fx-row td-sync"><a class="fx-ghost" href="shortcuts://run-shortcut?name=${encodeURIComponent(L.shortcut)}">⌚ Sync</a><button type="button" class="fx-ghost" data-act="paste">Paste health data</button></div>
      <p class="fx-sub">${r.at ? 'Synced ' + new Date(r.at).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'}) : 'Not synced yet today'}</p>`);
  }
  function water() {
    const C = LK.camp; if (!C) return '';
    const w = C.water(), g = C.goals().water, f = Math.min(1, w / g);
    return card('td-water', 'Water', 'camp', 'Sleep & water', `<div class="td-water"><div class="td-glass" role="img" aria-label="Glass of water ${Math.round(f * 100)}% full: ${w} of ${g} ounces">${LK.glass('td', f, 76, 106)}</div>
      <div><b class="td-big">${w} <small>of ${g} oz</small></b><p class="fx-sub">${w >= g ? 'Goal hit ✓' : `${g - w} oz to go`}</p></div></div>
      <div class="fx-row"><button type="button" class="fx-btn" data-act="water" data-oz="16">+16 oz</button><button type="button" class="fx-ghost" data-act="water" data-oz="8">+8 oz</button>
        ${w ? '<button type="button" class="fx-ghost" data-act="water" data-oz="-8" aria-label="Take away 8 ounces">−8 oz</button>' : ''}${LK.waterUndoBtn ? LK.waterUndoBtn(today(), 'fx-ghost', w) : ''}</div>`);
  }
  function moneyCard() {
    const M = LK.money; if (!M) return '';
    const s = M.spent(), b = M.budget(), nb = M.nextBill();
    return card('td-money', 'Money', 'money', 'Money', `<b class="td-big">${money(s)} <small>${b ? 'of ' + money(b) : 'spent this month'}</small></b>
      ${b ? `<span class="td-pbar" aria-hidden="true"><i class="${s > b ? 'over' : 'ok'}" style="width:${Math.min(100, s / b * 100).toFixed(0)}%"></i></span><p class="fx-sub">${s > b ? money(s - b) + ' over budget' : money(b - s) + ' left this month'}</p>` : ''}
      <p class="fx-sub">${nb ? `Next bill: <b>${esc(nb.name)}</b> ${money(nb.amt)}, due the ${M.ordinal(nb.day)}` : 'No bills due'}</p>`);
  }
  function journal() {
    const G = LK.goals; if (!G) return '';
    const j = G.journal(), top = G.top();
    return card('td-journal', 'How’s today?', 'goals', 'Journal', `<div class="fx-row gl-moods td-moods" role="group" aria-label="Today’s mood">${G.moods.map(([e, n], i) => `<button type="button" class="gl-mood" data-act="mood" data-m="${i + 1}" aria-pressed="${j.mood === i + 1}"><span aria-hidden="true">${e}</span>${n}</button>`).join('')}</div>
      ${j.well ? `<p class="td-well">“${esc(j.well)}”</p>` : '<p class="fx-sub"><a class="fx-link" href="#goals">Write one thing that went well ›</a></p>'}
      ${top ? `<div class="td-goal"><small>Top goal</small><b>${esc(top.title)}</b><span class="td-pbar" aria-hidden="true"><i class="gold" style="width:${(top.pct * 100).toFixed(0)}%"></i></span>${top.next ? `<p class="fx-sub">Next step: ${esc(top.next)}</p>` : ''}</div>` : ''}`);
  }
  function notes() {
    const N = LK.notes; if (!N || !N.count()) return '';
    return card('td-notes', 'Recent notes', 'notes', 'Notes', `<ul class="td-notes">${N.recent(3).map((n) => `<li><a href="#notes" data-act="note" data-id="${n.id}"><b>${esc(n.title)}</b><small>${esc(n.when)}</small></a></li>`).join('')}</ul>`);
  }

  function render() {
    const page = $('today-page'); if (!page || page.hidden) return;
    LK.keep(page, () => {
      $('td-hello').textContent = hello();
      $('td-date').textContent = fmt(today(), {weekday: 'long', month: 'long', day: 'numeric'});
      $('td-grid').innerHTML = `<div class="td-col">${workout()}${plan()}${water()}</div><div class="td-col">${habits()}${health()}${moneyCard()}${journal()}${notes()}</div>`;
      LK.glassFill($('td-grid'));
    });
  }

  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'habit') { LK.habits.toggle(b.dataset.id); render(); }
    else if (a === 'water') { const v = LK.camp.addWater(+b.dataset.oz); LK.toast(`Water: ${v} oz`); render(); }
    else if (a === 'water-reset') { LK.camp.resetWater(); render(); const u = document.querySelector('#td-water [data-act="water-undo"]'); if (u) u.focus(); }
    else if (a === 'water-undo') { LK.camp.undoReset(); render(); const r = document.querySelector('#td-water [data-act="water-reset"]'); if (r) r.focus(); }
    else if (a === 'mood') { LK.goals.setMood(+b.dataset.m); render(); }
    else if (a === 'paste') { LK.health.paste().then(render); }
    else if (a === 'note') { LK.notes.open(b.dataset.id); }
  }
  function onChange(e) { const t = e.target; if (t.dataset.task) { LK.planner.toggle(t.dataset.task, t.checked); render(); } }
  function onSubmit(e) {
    if (e.target.id !== 'td-task-form') return; e.preventDefault();
    const text = e.target.text.value.trim(); if (!text) return;
    LK.planner.addTask(text); render(); const i = document.querySelector('#td-task-form input'); if (i) i.focus();
  }
  LK.todayRefresh = render;
  function start() {
    const p = $('today-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('change', onChange); p.addEventListener('submit', onSubmit);
    LK.onPage('today', render);
    window.addEventListener('lk:water', render);
    // a new day, or numbers changed in another app tab: refresh when the app comes back
    document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
