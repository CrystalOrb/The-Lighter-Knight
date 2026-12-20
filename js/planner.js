/*
 * planner.js — the Planner tab (#planner): a day's schedule (time + what) and to-dos, plus "anytime" to-dos
 * with no date, and a week strip. Unfinished to-dos from earlier days carry over to today.
 * Saved in localStorage key lk.planner.v1.
 */
(function () {
  const {$, esc, uid, today, addDays, parse, fmt} = LK;
  const fresh = () => ({tasks: [], events: []});
  const st = LK.store('lk.planner.v1', fresh);
  let day = today();
  const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  const evOn = (d) => st.S.events.filter((e) => e.date === d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const tasksOn = (d) => {
    const t = today();
    return st.S.tasks.filter((x) => x.date === d || (d === t && x.date && x.date < t && !x.done));
  };
  const anytime = () => st.S.tasks.filter((x) => !x.date);
  const time12 = (t) => { if (!t) return 'Any time'; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const weekOf = (d) => { const p = parse(d); const sun = addDays(d, -p.getDay()); return Array.from({length: 7}, (_, i) => addDays(sun, i)); };

  function taskLi(x) {
    const late = x.date && x.date < day && !x.done;
    return `<li><label class="fx-check"><input type="checkbox" data-task="${x.id}" ${x.done ? 'checked' : ''}><span>${esc(x.text)}${late ? ` <em class="pl-late">from ${esc(fmt(x.date))}</em>` : ''}</span></label>
      <span class="pl-acts">${late ? `<button type="button" class="fx-ghost sm" data-act="move-today" data-id="${x.id}">Move to today</button>` : ''}<button type="button" class="pl-x" data-act="del-task" data-id="${x.id}" aria-label="Delete ${esc(x.text)}">✕</button></span></li>`;
  }

  function render() {
    const page = $('planner-page'); if (!page || page.hidden) return;
    LK.keep(page, () => {
      $('pl-eyebrow').textContent = fmt(day, {weekday: 'long', month: 'long', day: 'numeric'});
      $('pl-date').value = day;
      const ev = evOn(day), tk = tasksOn(day), any = anytime();
      $('pl-week').innerHTML = `<h2 class="hd-sr">Pick a day</h2><div class="fx-strip">${weekOf(day).map((d) => {
        const n = evOn(d).length + st.S.tasks.filter((x) => x.date === d && !x.done).length;
        return `<button type="button" class="fx-dayb${d === day ? ' sel' : ''}${d === today() ? ' today' : ''}" data-act="pick" data-d="${d}" aria-pressed="${d === day}" aria-label="${fmt(d, {weekday: 'long', month: 'short', day: 'numeric'})}: ${n} item${n === 1 ? '' : 's'}">
          <small>${DOW[parse(d).getDay()]}</small><span class="fx-dot">${parse(d).getDate()}</span><span class="k">${n ? n + ' item' + (n > 1 ? 's' : '') : '—'}</span></button>`;
      }).join('')}</div>`;
      $('pl-sched').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Schedule</h2><span class="fx-sub">${ev.length} event${ev.length === 1 ? '' : 's'}</span></div>
        ${ev.length ? `<ul class="pl-evs">${ev.map((e) => `<li><b>${time12(e.time)}</b><span>${esc(e.title)}</span><button type="button" class="pl-x" data-act="del-ev" data-id="${e.id}" aria-label="Delete ${esc(e.title)}">✕</button></li>`).join('')}</ul>` : '<p class="fx-sub">Nothing scheduled. Add appointments, work, the gym, anything with a time.</p>'}
        <form class="pl-add" id="pl-ev-form"><label class="fx-field pl-time">Time<input class="fx-in" type="time" name="time"></label>
          <label class="fx-field pl-grow">What<input class="fx-in" name="title" maxlength="80" required placeholder="e.g. Dentist"></label>
          <button class="fx-btn" type="submit">Add</button></form>`;
      const done = tk.filter((x) => x.done).length;
      $('pl-todo').innerHTML = `<div class="fx-h"><h2 class="fx-h2">To-do</h2><span class="fx-sub">${done} of ${tk.length} done</span></div>
        ${tk.length ? `<ul class="fx-checks">${tk.map(taskLi).join('')}</ul>` : '<p class="fx-sub">No to-dos for this day yet.</p>'}
        <form class="pl-add" id="pl-task-form"><label class="fx-field pl-grow">New to-do<input class="fx-in" name="text" maxlength="120" required placeholder="e.g. Call about the bid"></label>
          <label class="fx-field">For<select class="fx-in" name="when"><option value="day">${day === today() ? 'Today' : esc(fmt(day))}</option><option value="any">Anytime</option></select></label>
          <button class="fx-btn" type="submit">Add</button></form>
        <div class="pl-any"><h3 class="fx-mini">Anytime</h3>${any.length ? `<ul class="fx-checks">${any.map(taskLi).join('')}</ul>` : '<p class="fx-sub">To-dos with no date land here.</p>'}</div>`;
    });
  }

  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id;
    if (a === 'pick') day = b.dataset.d;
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
    if (t.id === 'pl-date' && t.value) { day = t.value; render(); }
    else if (t.dataset.task) { toggle(t.dataset.task, t.checked); render(); }
  }
  function onSubmit(e) {
    const f = e.target; e.preventDefault();
    if (f.id === 'pl-ev-form') { const title = f.title.value.trim(); if (!title) return; st.S.events.push({id: uid(), date: day, time: f.time.value || '', title}); }
    else if (f.id === 'pl-task-form') { const text = f.text.value.trim(); if (!text) return; st.S.tasks.push({id: uid(), date: f.when.value === 'any' ? null : day, text, done: false}); }
    else return;
    st.save(); render();
    const again = $(f.id); if (again) again.querySelector('input[name="title"],input[name="text"]').focus();
  }
  function toggle(id, on) { const t = st.S.tasks.find((x) => x.id === id); if (!t) return; t.done = on == null ? !t.done : on; if (t.done && !t.date) t.doneOn = today(); st.save(); }

  LK.planner = {
    events: (d) => evOn(d || today()), tasks: (d) => tasksOn(d || today()), anytime, toggle, time12,
    addTask: (text, d) => { st.S.tasks.push({id: uid(), date: d === undefined ? today() : d, text, done: false}); st.save(); }
  };
  LK.register('planner', st, fresh, render);
  function start() {
    const p = $('planner-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('change', onChange); p.addEventListener('submit', onSubmit);
    LK.onPage('planner', render);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
