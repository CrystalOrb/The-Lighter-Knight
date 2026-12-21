/*
 * supps.js — Body → Supplements (#supps): your supplements and vitamins, ticked off each day with a round check.
 * Add one with how much and when (morning, midday, evening or any time). Starts empty.
 * Saved in localStorage key lk.supps.v1: {list: [{id, name, dose, when}], done: {'2026-12-20': {id: 1}}}.
 */
(function () {
  const {$, esc, uid, today, addDays, fmt} = LK;
  const fresh = () => ({list: [], done: {}});
  const st = LK.store('lk.supps.v1', fresh);
  const WHEN = [['am', 'Morning'], ['mid', 'Midday'], ['pm', 'Evening'], ['any', 'Any time']];
  const WN = Object.fromEntries(WHEN);
  let day = today(), edit = false;
  const isDone = (d, id) => !!(st.S.done[d] && st.S.done[d][id]);
  function setDone(d, id, on) { const x = st.S.done[d] = st.S.done[d] || {}; if (on) x[id] = 1; else delete x[id]; if (!Object.keys(x).length) delete st.S.done[d]; st.save(); }
  // in a row: days with every supplement ticked, counting back from today (today only counts once it's done)
  const streak = () => { const L = st.S.list; if (!L.length) return 0; let n = 0, d = today(); const all = (x) => L.every((s) => isDone(x, s.id)); if (!all(d)) d = addDays(d, -1); while (all(d) && n < 3650) { n++; d = addDays(d, -1); } return n; };

  function render() {
    const page = $('supps-page'); if (!page || page.hidden) return;
    LK.keep(page, () => {
      const L = st.S.list, n = L.filter((s) => isDone(day, s.id)).length, sk = streak();
      $('sp-eyebrow').textContent = fmt(day, {weekday: 'long', month: 'long', day: 'numeric'});
      $('sp-date').value = day;
      const groups = WHEN.map(([k, name]) => [name, L.filter((s) => (s.when || 'any') === k)]).filter(([, g]) => g.length);
      $('sp-list').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Trackers</h2><span class="fx-sub">${day === today() ? '' : esc(fmt(day, {weekday: 'long', month: 'short', day: 'numeric'})) + ' · '}${L.length ? `${n} of ${L.length} taken` : ''}${sk ? ` · 🔥 ${sk} day${sk > 1 ? 's' : ''} in a row` : ''}</span></div>
        ${L.length ? `<span class="td-pbar rt-bar" aria-hidden="true"><i class="ok" style="width:${(n / L.length * 100).toFixed(0)}%"></i></span>` + groups.map(([name, g]) => `<h3 class="fx-mini sp-when">${name}</h3>
          <ul class="sp-list">${g.map((s) => { const on = isDone(day, s.id); return `<li class="sp-row${on ? ' on' : ''}"><span class="sp-n"><b>${esc(s.name)}</b>${s.dose ? `<small>${esc(s.dose)}</small>` : ''}</span>
            <label class="lk-circ"><input type="checkbox" data-sp="${s.id}" ${on ? 'checked' : ''}><span aria-hidden="true"></span><span class="hd-sr">${esc(s.name)} taken</span></label></li>`; }).join('')}</ul>`).join('')
        : '<p class="fx-sub">No supplements yet. Add the ones you take, like a multivitamin, fish oil or creatine, and tick them off each day.</p>'}`;
      $('sp-edit').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Your supplements</h2>${L.length ? `<button type="button" class="fx-ghost" data-act="sp-edit" aria-pressed="${edit}">${edit ? 'Done' : 'Edit'}</button>` : ''}</div>
        ${edit && L.length ? `<ul class="fx-wkl">${L.map((s) => `<li><div>${esc(s.name)}<small>${[s.dose, WN[s.when || 'any']].filter(Boolean).map(esc).join(' · ')}</small></div><button type="button" class="fx-ghost" data-act="sp-rm" data-id="${s.id}" aria-label="Remove ${esc(s.name)}">Remove</button></li>`).join('')}</ul>` : ''}
        <form class="pl-add sp-add" id="sp-form"><label class="fx-field pl-grow">Name<input class="fx-in" name="name" maxlength="40" required placeholder="e.g. Vitamin D"></label>
          <label class="fx-field sp-dose">How much<input class="fx-in" name="dose" maxlength="30" placeholder="e.g. 2,000 IU"></label>
          <label class="fx-field">When<select class="fx-in" name="when">${WHEN.map(([k, nm]) => `<option value="${k}">${nm}</option>`).join('')}</select></label>
          <button class="fx-btn" type="submit">Add</button></form>`;
    });
  }
  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'prev') day = addDays(day, -1);
    else if (a === 'next') day = addDays(day, 1);
    else if (a === 'today') day = today();
    else if (a === 'sp-edit') edit = !edit;
    else if (a === 'sp-rm') { const s = st.S.list.find((x) => x.id === b.dataset.id); if (s && window.confirm(`Remove ${s.name}?`)) { st.S.list = st.S.list.filter((x) => x !== s); st.save(); } if (!st.S.list.length) edit = false; }
    else return;
    render();
  }
  function onChange(e) {
    const t = e.target;
    if (t.id === 'sp-date' && t.value) { day = t.value; render(); }
    else if (t.dataset.sp) { setDone(day, t.dataset.sp, t.checked); render(); }
  }
  function onSubmit(e) {
    if (e.target.id !== 'sp-form') return; e.preventDefault();
    const f = e.target, name = f.name.value.trim(); if (!name) return;
    st.S.list.push({id: uid(), name, dose: f.dose.value.trim(), when: f.when.value}); st.save(); render();
    const n = document.querySelector('#sp-form input[name="name"]'); if (n) n.focus();
  }
  LK.supps = {list: () => st.S.list.map((s) => ({...s, done: isDone(today(), s.id)})), toggle: (id, on) => setDone(today(), id, on), WN};
  LK.register('supps', st, fresh, render);
  function start() {
    const p = $('supps-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('change', onChange); p.addEventListener('submit', onSubmit);
    LK.onPage('supps', render);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
