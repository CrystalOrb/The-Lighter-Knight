/*
 * planner.js — Day → Calendar (#planner): a month calendar (each day shows its events and to-dos; pick a day)
 * and the picked day's schedule (time + what); and Day → Tasks (#tasks): the day's to-dos, "anytime" to-dos with no date,
 * and what's coming up. Both pages share the picked day.
 * US holidays (federal + popular national days) are worked out for any year, so they never run out;
 * a switch picks All / Federal only / Off (saved as S.hol). Unfinished to-dos from earlier days carry over to today.
 * Saved in localStorage key lk.planner.v1.
 */
(function () {
  const {$, esc, uid, today, addDays, parse, fmt} = LK;
  const fresh = () => ({tasks: [], events: []});
  const st = LK.store('lk.planner.v1', fresh);
  let day = today();
  let view = day.slice(0, 7); // the month shown in the calendar, 'YYYY-MM'
  const DOWS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MAXSHOW = 3; // items written out in a day square before "+N more"

  // ---- US holidays, calculated for any year ----
  const ymd = (y, m, d) => LK.iso(new Date(y, m - 1, d));
  const nthDow = (y, m, dow, n) => { const first = new Date(y, m - 1, 1).getDay(); return ymd(y, m, 1 + ((dow - first + 7) % 7) + (n - 1) * 7); };
  const lastDow = (y, m, dow) => { const last = new Date(y, m, 0); return ymd(y, m, last.getDate() - ((last.getDay() - dow + 7) % 7)); };
  function easter(y) { // anonymous Gregorian algorithm
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return ymd(y, mo, da);
  }
  const holCache = {};
  function holidaysOfYear(y) {
    if (holCache[y]) return holCache[y];
    const out = {}, add = (d, name, fed, note) => { (out[d] = out[d] || []).push({name, fed: !!fed, note: note || ''}); };
    const fixedFed = [[1, 1, "New Year's Day"], [6, 19, 'Juneteenth'], [7, 4, 'Independence Day'], [11, 11, 'Veterans Day'], [12, 25, 'Christmas Day']];
    fixedFed.forEach(([m, d, name]) => {
      const iso = ymd(y, m, d), dow = new Date(y, m - 1, d).getDay();
      add(iso, name, true, dow === 6 || dow === 0 ? 'day off is ' + (dow === 6 ? 'Friday' : 'Monday') : '');
      if (dow === 6) add(addDays(iso, -1), name + ' (observed)', true, 'federal day off');
      if (dow === 0) add(addDays(iso, 1), name + ' (observed)', true, 'federal day off');
    });
    add(nthDow(y, 1, 1, 3), 'Martin Luther King Jr. Day', true);
    add(nthDow(y, 2, 1, 3), "Presidents' Day", true, "Washington's Birthday");
    add(lastDow(y, 5, 1), 'Memorial Day', true);
    add(nthDow(y, 9, 1, 1), 'Labor Day', true);
    add(nthDow(y, 10, 1, 2), 'Columbus Day', true, "also Indigenous Peoples' Day");
    add(nthDow(y, 11, 4, 4), 'Thanksgiving', true);
    // popular national days (not days off)
    add(ymd(y, 2, 2), 'Groundhog Day'); add(ymd(y, 2, 14), "Valentine's Day"); add(ymd(y, 3, 17), "St. Patrick's Day");
    add(easter(y), 'Easter'); add(ymd(y, 4, 22), 'Earth Day'); add(nthDow(y, 5, 0, 2), "Mother's Day");
    add(ymd(y, 6, 14), 'Flag Day'); add(nthDow(y, 6, 0, 3), "Father's Day"); add(ymd(y, 9, 11), 'Patriot Day');
    add(ymd(y, 10, 31), 'Halloween'); add(ymd(y, 12, 24), 'Christmas Eve'); add(ymd(y, 12, 31), "New Year's Eve");
    if (y % 2 === 0) add(addDays(nthDow(y, 11, 1, 1), 1), 'Election Day'); // federal elections: the Tuesday after the first Monday in November, even years
    return (holCache[y] = out);
  }
  const holMode = () => st.S.hol || 'all';
  const wkShow = () => st.S.wk !== 'off'; // workout notes on the calendar: on unless switched off
  function holidaysOn(d) {
    const mode = holMode(); if (mode === 'off') return [];
    const y = +d.slice(0, 4);
    // an observed day can fall in the year before (New Year's Day on a Saturday is observed Dec 31)
    const list = (holidaysOfYear(y)[d] || []).concat(d.slice(5) === '12-31' ? (holidaysOfYear(y + 1)[d] || []) : []);
    return mode === 'fed' ? list.filter((h) => h.fed) : list;
  }

  const evOn = (d) => st.S.events.filter((e) => e.date === d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const tasksOn = (d) => {
    const t = today();
    return st.S.tasks.filter((x) => x.date === d || (d === t && x.date && x.date < t && !x.done));
  };
  const anytime = () => st.S.tasks.filter((x) => !x.date);
  const time12 = (t) => { if (!t) return 'Any time'; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  // every day square for a month: from the Sunday before the 1st to the Saturday after the last day
  const monthDays = (ym) => {
    const first = ym + '-01', start = addDays(first, -parse(first).getDay());
    const last = addDays(LK.iso(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 1)), -1);
    const end = addDays(last, 6 - parse(last).getDay());
    const out = []; for (let d = start; d <= end; d = addDays(d, 1)) out.push(d); return out;
  };
  const shiftMonth = (ym, n) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1); return LK.iso(d).slice(0, 7); };
  const shortTime = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'a' : 'p'}`; };

  function monthHTML() {
    const t = today(), days = monthDays(view);
    const cells = days.map((d) => {
      const ev = evOn(d), tk = st.S.tasks.filter((x) => x.date === d && !x.done);
      const hol = holidaysOn(d);
      const items = hol.map((h) => `<li class="pl-ci hol${h.fed ? ' fed' : ''}">${esc(h.name)}</li>`).concat(ev.map((e) => `<li class="pl-ci ev">${e.time ? `<b>${shortTime(e.time)}</b> ` : ''}${esc(e.title)}</li>`))
        .concat(tk.map((x) => `<li class="pl-ci tk">${esc(x.text)}</li>`));
      const n = items.length, mine = n - hol.length, out = d.slice(0, 7) !== view;
      // workout rotation from Fitness: lift days teal blue, run days pinkish violet (asked for Dec 21 2026)
      const wk = wkShow() && LK.forge && LK.forge.plan ? LK.forge.plan(d) : null, wkOn = wk && wk.kind !== 'rest';
      const wkTag = wkOn ? `<span class="pl-wk ${wk.kind}" aria-hidden="true"><i></i>${wk.kind === 'lift' ? 'Lift' + (wk.letter ? ' ' + wk.letter : '') : 'Run'}${wk.logged ? ' ✓' : ''}</span>` : '';
      const cls = ['pl-cell', out ? 'out' : '', d === t ? 'today' : '', d === day ? 'sel' : '', n ? 'has' : '', hol.some((h) => h.fed) ? 'fedday' : ''].filter(Boolean).join(' ');
      const label = `${fmt(d, {weekday: 'long', month: 'long', day: 'numeric'})}${d === t ? ', today' : ''}${hol.length ? ', ' + hol.map((h) => h.name + (h.fed ? ' (federal holiday)' : '')).join(', ') : ''}${wkOn ? `, ${wk.kind === 'lift' ? 'lift day' : 'run day'}${wk.logged ? ', logged' : ''}` : ''}: ${mine ? mine + ' item' + (mine > 1 ? 's' : '') : 'nothing planned'}`;
      return `<button type="button" class="${cls}" data-act="pick" data-d="${d}" aria-pressed="${d === day}" aria-label="${esc(label)}">
        <span class="pl-top"><span class="pl-num">${parse(d).getDate()}</span>${wkTag}</span>
        ${n ? `<ul class="pl-items" aria-hidden="true">${items.slice(0, MAXSHOW).join('')}${n > MAXSHOW ? `<li class="pl-more">+${n - MAXSHOW} more</li>` : ''}</ul><span class="pl-dots" aria-hidden="true">${hol.length ? '<i class="h"></i>' : ''}${'<i></i>'.repeat(Math.min(mine, 3))}</span>` : ''}
      </button>`;
    }).join('');
    const title = fmt(view + '-01', {month: 'long', year: 'numeric'});
    return `<div class="pl-mhead"><h2 class="fx-h2" id="pl-month-h">${esc(title)}</h2>
        <div class="pl-mnav"><label class="pl-holsel"><span>Holidays</span><select class="fx-in" id="pl-hol" aria-label="Holidays to show">${[['all', 'All'], ['fed', 'Federal only'], ['off', 'Off']].map(([v, n]) => `<option value="${v}"${holMode() === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="pl-holsel"><span>Workouts</span><select class="fx-in" id="pl-wk" aria-label="Workouts to show">${[['on', 'Show'], ['off', 'Hide']].map(([v, n]) => `<option value="${v}"${(wkShow() ? 'on' : 'off') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <button type="button" class="fx-round sm" data-act="m-prev" aria-label="Previous month">‹</button>
        ${view !== t.slice(0, 7) ? '<button type="button" class="fx-ghost sm" data-act="m-today">This month</button>' : ''}
        <button type="button" class="fx-round sm" data-act="m-next" aria-label="Next month">›</button></div></div>
      <div class="pl-dow" aria-hidden="true">${DOWS.map((x) => `<span>${x}</span>`).join('')}</div>
      <div class="pl-month" role="group" aria-labelledby="pl-month-h">${cells}</div>`;
  }

  function taskLi(x) {
    const late = x.date && x.date < day && !x.done;
    return `<li><label class="fx-check"><input type="checkbox" data-task="${x.id}" ${x.done ? 'checked' : ''}><span>${esc(x.text)}${late ? ` <em class="pl-late">from ${esc(fmt(x.date))}</em>` : ''}</span></label>
      <span class="pl-acts">${late ? `<button type="button" class="fx-ghost sm" data-act="move-today" data-id="${x.id}">Move to today</button>` : ''}<button type="button" class="pl-x" data-act="del-task" data-id="${x.id}" aria-label="Delete ${esc(x.text)}">✕</button></span></li>`;
  }

  let keepView = false;
  function todoHTML(tk, any, done) {
      $('pl-todo').innerHTML = `<div class="fx-h"><h2 class="fx-h2">To-do</h2><span class="fx-sub">${done} of ${tk.length} done</span></div>
        ${tk.length ? `<ul class="fx-checks">${tk.map(taskLi).join('')}</ul>` : '<p class="fx-sub">No to-dos for this day yet.</p>'}
        <form class="pl-add" id="pl-task-form"><label class="fx-field pl-grow">New to-do<input class="fx-in" name="text" maxlength="120" required placeholder="e.g. Call about the bid"></label>
          <label class="fx-field">For<select class="fx-in" name="when"><option value="day">${day === today() ? 'Today' : esc(fmt(day))}</option>${addDays(today(), 1) !== day ? '<option value="tmr">Tomorrow</option>' : ''}<option value="any">Anytime</option></select></label>
          <button class="fx-btn" type="submit">Add</button></form>
        <div class="pl-any"><h3 class="fx-mini">Anytime</h3>${any.length ? `<ul class="fx-checks">${any.map(taskLi).join('')}</ul>` : '<p class="fx-sub">To-dos with no date land here.</p>'}</div>`;
  }

  function render() {
    const cal = $('planner-page'), tp = $('tasks-page');
    // each page draws when it's on screen or one of its boxes sits on the page that is (boxes can move between tabs)
    const doT = LK.live(tp), doC = LK.live(cal); if (!doT && !doC) return;
    const ev = evOn(day), tk = tasksOn(day), any = anytime();
    const done = tk.filter((x) => x.done).length;
    if (doT) LK.keep(tp, () => {
      {
        $('tk-eyebrow').textContent = fmt(day, {weekday: 'long', month: 'long', day: 'numeric'});
        $('tk-date').value = day;
        todoHTML(tk, any, done);
        const t = today(), up = st.S.tasks.filter((x) => x.date && x.date > (day > t ? day : t) && !x.done).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 25);
        const byDay = []; up.forEach((x) => { const g = byDay[byDay.length - 1]; if (g && g[0] === x.date) g[1].push(x); else byDay.push([x.date, [x]]); });
        $('pl-up').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Coming up</h2><span class="fx-sub">${up.length} to-do${up.length === 1 ? '' : 's'}</span></div>
          ${byDay.length ? byDay.map(([d, xs]) => `<h3 class="fx-mini sp-when"><button type="button" class="fx-link pl-goday" data-act="pick" data-d="${d}">${esc(fmt(d, {weekday: 'long', month: 'short', day: 'numeric'}))}</button></h3><ul class="fx-checks">${xs.map(taskLi).join('')}</ul>`).join('')
            : '<p class="fx-sub">Nothing dated ahead. Pick a later day above to plan a to-do for it.</p>'}`;
      }
    });
    if (doC) LK.keep(cal, () => {
      $('pl-eyebrow').textContent = fmt(day, {weekday: 'long', month: 'long', day: 'numeric'});
      $('pl-date').value = day;
      if (day.slice(0, 7) !== view && !keepView) view = day.slice(0, 7);
      keepView = false;
      $('pl-week').innerHTML = monthHTML();
      const hol = holidaysOn(day);
      $('pl-sched').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Schedule</h2><span class="fx-sub">${ev.length} event${ev.length === 1 ? '' : 's'}</span></div>
        ${(() => { const w = LK.forge && LK.forge.plan ? LK.forge.plan(day) : null; return w && w.kind !== 'rest' ? `<p class="pl-wkline ${w.kind}"><span><b>${w.kind === 'lift' ? 'Lift day' : 'Run day'}</b> · ${esc(w.name)}${w.logged ? ' · logged ✓' : ''}</span><a class="fx-link" href="#forge">Fitness ›</a></p>` : ''; })()}
        ${hol.length ? `<ul class="pl-hols">${hol.map((h) => `<li class="${h.fed ? 'fed' : ''}"><b>${esc(h.name)}</b><span>${h.fed ? 'Federal holiday' : 'National day'}${h.note ? ' · ' + esc(h.note) : ''}</span></li>`).join('')}</ul>` : ''}
        ${ev.length ? `<ul class="pl-evs">${ev.map((e) => `<li><b>${time12(e.time)}</b><span>${esc(e.title)}</span><button type="button" class="pl-x" data-act="del-ev" data-id="${e.id}" aria-label="Delete ${esc(e.title)}">✕</button></li>`).join('')}</ul>` : '<p class="fx-sub">Nothing scheduled. Add appointments, work, the gym, anything with a time.</p>'}
        <form class="pl-add" id="pl-ev-form"><label class="fx-field pl-time">Time<input class="fx-in" type="time" name="time"></label>
          <label class="fx-field pl-grow">What<input class="fx-in" name="title" maxlength="80" required placeholder="e.g. Dentist"></label>
          <button class="fx-btn" type="submit">Add</button></form>`;
      $('pl-dayto').innerHTML = `<div class="fx-h"><h2 class="fx-h2">To-dos</h2><a class="fx-link" href="#tasks">${tk.length ? `${done} of ${tk.length} done · ` : ''}Tasks ›</a></div>
        ${tk.length ? `<ul class="fx-checks">${tk.map((x) => `<li><label class="fx-check"><input type="checkbox" data-task="${x.id}" ${x.done ? 'checked' : ''}><span>${esc(x.text)}</span></label></li>`).join('')}</ul>` : '<p class="fx-sub">No to-dos for this day. Add them on the Tasks page.</p>'}`;
    });
  }

  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id;
    if (a === 'pick') day = b.dataset.d;
    else if (a === 'm-prev' || a === 'm-next') { view = shiftMonth(view, a === 'm-prev' ? -1 : 1); keepView = true; render(); return; }
    else if (a === 'm-today') { view = today().slice(0, 7); keepView = true; render(); return; }
    else if (a === 'prev') day = addDays(day, -1);
    else if (a === 'next') day = addDays(day, 1);
    else if (a === 'today') day = today();
    else if (a === 'del-ev') st.S.events = st.S.events.filter((x) => x.id !== id);
    else if (a === 'del-task') st.S.tasks = st.S.tasks.filter((x) => x.id !== id);
    else if (a === 'move-today') { const t = st.S.tasks.find((x) => x.id === id); if (t) t.date = today(); }
    else return;
    st.save(); render();
  }
  function onChange(e) {
    const t = e.target;
    if ((t.id === 'pl-date' || t.id === 'tk-date') && t.value) { day = t.value; render(); }
    else if (t.id === 'pl-wk') { st.S.wk = t.value; st.save(); keepView = true; render(); }
    else if (t.id === 'pl-hol') { st.S.hol = t.value; st.save(); keepView = true; render(); window.dispatchEvent(new CustomEvent('lk:planner')); }
    else if (t.dataset.task) { toggle(t.dataset.task, t.checked); render(); }
  }
  function onSubmit(e) {
    const f = e.target; e.preventDefault();
    if (f.id === 'pl-ev-form') { const title = f.title.value.trim(); if (!title) return; st.S.events.push({id: uid(), date: day, time: f.time.value || '', title}); }
    else if (f.id === 'pl-task-form') {
      const text = f.text.value.trim(); if (!text) return; const w = f.when.value;
      // "Tomorrow" (added Dec 21 2026) is the day after today, whichever day is picked
      st.S.tasks.push({id: uid(), date: w === 'any' ? null : w === 'tmr' ? addDays(today(), 1) : day, text, done: false});
      if (w === 'tmr' && LK.toast) LK.toast('Added for tomorrow');
    }
    else return;
    st.save(); render();
    const again = $(f.id); if (again) again.querySelector('input[name="title"],input[name="text"]').focus();
  }
  // arrow keys move around the calendar (left/right a day, up/down a week), Home/End to the week's ends
  function onKey(e) {
    const c = e.target.closest && e.target.closest('.pl-cell'); if (!c) return;
    const step = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7}[e.key];
    let d = c.dataset.d;
    if (step) d = addDays(d, step);
    else if (e.key === 'Home') d = addDays(d, -parse(d).getDay());
    else if (e.key === 'End') d = addDays(d, 6 - parse(d).getDay());
    else return;
    e.preventDefault(); day = d; render();
    const n = document.querySelector(`.pl-cell[data-d="${d}"]`); if (n) n.focus();
  }
  function toggle(id, on) { const t = st.S.tasks.find((x) => x.id === id); if (!t) return; t.done = on == null ? !t.done : on; if (t.done && !t.date) t.doneOn = today(); st.save(); }

  LK.planner = {
    holidays: (d) => holidaysOn(d || today()),
    events: (d) => evOn(d || today()), tasks: (d) => tasksOn(d || today()), anytime, toggle, time12,
    addTask: (text, d) => { st.S.tasks.push({id: uid(), date: d === undefined ? today() : d, text, done: false}); st.save(); }
  };
  LK.register('planner', st, fresh, render);
  function start() {
    ['planner-page', 'tasks-page'].forEach((id) => { const p = $(id); if (!p) return;
      p.addEventListener('click', onClick); p.addEventListener('change', onChange); p.addEventListener('submit', onSubmit); p.addEventListener('keydown', onKey); });
    LK.onPage('planner', render); LK.onPage('tasks', render);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
