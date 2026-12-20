/*
 * habits.js — the Habits tab (#habits): daily check-offs with streaks and a 7-day grid you can tap to fix
 * a missed day. Habits are editable. Saved in localStorage key lk.habits.v1.
 */
(function () {
  const {$, esc, uid, today, addDays, fmt, parse} = LK;
  const H = (name, icon) => ({id: uid(), name, icon});
  const fresh = () => ({habits: [H('Take vitamins', '💊'), H('Read 10 minutes', '📖'), H('No soda', '🥤'), H('In bed by 11', '🛏')], done: {}});
  const st = LK.store('lk.habits.v1', fresh);
  if (!localStorage.getItem('lk.habits.v1')) st.save(); // keep the starter habits' ids stable
  let edit = false, end = today();
  const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  const isDone = (id, d) => !!(st.S.done[d] && st.S.done[d][id]);
  const streak = (id) => {
    let n = 0, d = today();
    if (!isDone(id, d)) d = addDays(d, -1); // today isn't missed until it's over
    while (isDone(id, d) && n < 3650) { n++; d = addDays(d, -1); }
    return n;
  };
  function toggle(id, d) {
    d = d || today(); const day = st.S.done[d] = st.S.done[d] || {};
    if (day[id]) delete day[id]; else day[id] = 1;
    if (!Object.keys(day).length) delete st.S.done[d];
    st.save();
  }

  function render() {
    const page = $('habits-page'); if (!page || page.hidden) return;
    LK.keep(page, () => {
      const t = today(), hs = st.S.habits, nDone = hs.filter((h) => isDone(h.id, t)).length;
      $('hb-eyebrow').textContent = fmt(t, {weekday: 'long', month: 'long', day: 'numeric'});
      $('hb-today').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Today</h2><span class="fx-sub">${nDone} of ${hs.length} done</span></div>
        <div class="hb-ring"><svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">${LK.ring(96, 40, 10, hs.length ? nDone / hs.length : 0, '#A9C08A', '#4C4640')}</svg>
          <p>${nDone === hs.length && hs.length ? 'All done today. Nice work.' : hs.length ? `${hs.length - nDone} to go today.` : 'Add a habit to start.'}</p></div>
        <ul class="hb-list">${hs.map((h) => { const on = isDone(h.id, t), s = streak(h.id); return `<li><button type="button" class="hb-item${on ? ' on' : ''}" data-act="tick" data-id="${h.id}" aria-pressed="${on}">
          <span class="hb-ic" aria-hidden="true">${esc(h.icon || '•')}</span><span class="hb-n">${esc(h.name)}</span><span class="hb-s">${s ? `🔥 ${s} day${s > 1 ? 's' : ''}` : ''}</span><span class="hb-box" aria-hidden="true">${on ? '✓' : ''}</span></button></li>`; }).join('')}</ul>`;
      const days = Array.from({length: 7}, (_, i) => addDays(end, i - 6));
      $('hb-week').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Last 7 days</h2><span class="hb-nav"><button type="button" class="fx-round sm" data-act="wk-prev" aria-label="Earlier week">‹</button><button type="button" class="fx-round sm" data-act="wk-next" aria-label="Later week" ${end >= t ? 'disabled' : ''}>›</button></span></div>
        <p class="fx-sub fx-tight">Tap a square to fix a day you forgot to tick.</p>
        <div class="hb-grid" role="table" aria-label="Habits, last 7 days"><div role="row" class="hb-row hd"><span role="columnheader"><span class="hd-sr">Habit</span></span>${days.map((d) => `<span role="columnheader">${DOW[parse(d).getDay()]}<small>${parse(d).getDate()}</small></span>`).join('')}</div>
        ${hs.map((h) => `<div role="row" class="hb-row"><span role="rowheader">${esc(h.name)}</span>${days.map((d) => { const on = isDone(h.id, d); return `<span role="cell"><button type="button" class="hb-cell${on ? ' on' : ''}" data-act="cell" data-id="${h.id}" data-d="${d}" aria-pressed="${on}" aria-label="${esc(h.name)}, ${fmt(d, {weekday: 'long', month: 'short', day: 'numeric'})}" ${d > t ? 'disabled' : ''}>${on ? '✓' : ''}</button></span>`; }).join('')}</div>`).join('')}</div>`;
      $('hb-edit').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Your habits</h2><button type="button" class="fx-ghost" data-act="edit" aria-pressed="${edit}">${edit ? 'Done' : 'Edit habits'}</button></div>
        ${edit ? `<ul class="fx-wkl">${hs.map((h) => `<li><div>${esc(h.icon || '')} ${esc(h.name)}</div><button type="button" class="fx-ghost" data-act="rm" data-id="${h.id}" aria-label="Remove ${esc(h.name)}">Remove</button></li>`).join('')}</ul>
          <form class="pl-add" id="hb-form"><label class="fx-field" style="width:70px">Icon<input class="fx-in" name="icon" maxlength="4" placeholder="💧"></label><label class="fx-field pl-grow">New habit<input class="fx-in" name="name" maxlength="40" required placeholder="e.g. Floss"></label><button class="fx-btn" type="submit">Add</button></form>`
          : `<p class="fx-sub">${hs.length} habit${hs.length === 1 ? '' : 's'}. Small daily wins add up. Keep the list short so it stays easy.</p>`}`;
    });
  }

  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act;
    if (a === 'tick') toggle(b.dataset.id);
    else if (a === 'cell') toggle(b.dataset.id, b.dataset.d);
    else if (a === 'wk-prev') end = addDays(end, -7);
    else if (a === 'wk-next') { end = addDays(end, 7); if (end > today()) end = today(); }
    else if (a === 'edit') edit = !edit;
    else if (a === 'rm') { const h = st.S.habits.find((x) => x.id === b.dataset.id); if (h && window.confirm(`Remove "${h.name}"? Its history is kept in backups.`)) { st.S.habits = st.S.habits.filter((x) => x !== h); st.save(); } }
    else return;
    render();
  }
  function onSubmit(e) {
    if (e.target.id !== 'hb-form') return; e.preventDefault();
    const f = e.target, name = f.name.value.trim(); if (!name) return;
    st.S.habits.push(H(name, f.icon.value.trim())); st.save(); render();
    const n = document.querySelector('#hb-form input[name="name"]'); if (n) n.focus();
  }

  LK.habits = {list: () => st.S.habits.map((h) => ({id: h.id, name: h.name, icon: h.icon, done: isDone(h.id, today()), streak: streak(h.id)})), toggle};
  LK.register('habits', st, fresh, render);
  function start() {
    const p = $('habits-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('submit', onSubmit);
    LK.onPage('habits', render);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
