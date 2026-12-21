/*
 * work.js — Day → Work (#work): work to-dos (round checks, optional due date; finished ones fold away)
 * and work notes that save as you type.
 * Saved in localStorage key lk.work.v1: {todos: [{id, text, due, done, doneOn}], notes: ''}.
 */
(function () {
  const {$, esc, uid, today, fmt} = LK;
  const fresh = () => ({todos: [], notes: ''});
  const st = LK.store('lk.work.v1', fresh);
  let saveT = 0, showDone = false;

  function render() {
    const page = $('work-page'); if (!page || page.hidden) return;
    LK.keep(page, () => {
      const t = today();
      const open = st.S.todos.filter((x) => !x.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
      const done = st.S.todos.filter((x) => x.done).sort((a, b) => (b.doneOn || '').localeCompare(a.doneOn || ''));
      const li = (x) => `<li class="sp-row wk-row${x.done ? ' on' : ''}"><label class="lk-circ"><input type="checkbox" data-wk="${x.id}" ${x.done ? 'checked' : ''}><span aria-hidden="true"></span><span class="hd-sr">${esc(x.text)} done</span></label>
          <span class="sp-n"><b>${esc(x.text)}</b>${x.due ? `<small class="${!x.done && x.due < t ? 'wk-late' : ''}">${x.due < t && !x.done ? 'Overdue · ' : ''}due ${esc(x.due === t ? 'today' : fmt(x.due))}</small>` : ''}</span>
          <button type="button" class="pl-x" data-act="wk-del" data-id="${x.id}" aria-label="Delete ${esc(x.text)}">✕</button></li>`;
      $('wk-todo').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Work to-dos</h2><span class="fx-sub">${open.length} open</span></div>
        <form class="pl-add" id="wk-form"><label class="fx-field pl-grow">New work to-do<input class="fx-in" name="text" maxlength="120" required placeholder="e.g. Send the bid for Unit 4"></label>
          <label class="fx-field">Due<input class="fx-in" type="date" name="due"></label><button class="fx-btn" type="submit">Add</button></form>
        ${open.length ? `<ul class="sp-list">${open.map(li).join('')}</ul>` : '<p class="fx-sub">Nothing open. Add jobs, calls and things to order here.</p>'}
        ${done.length ? `<button type="button" class="fx-ghost sm wk-toggle" data-act="wk-show" aria-expanded="${showDone}">${showDone ? 'Hide' : 'Show'} finished (${done.length})</button>
          ${showDone ? `<ul class="sp-list wk-done">${done.map(li).join('')}</ul><button type="button" class="fx-ghost sm" data-act="wk-clear">Clear finished</button>` : ''}` : ''}`;
      const n = $('wk-notes');
      if (!n.querySelector('textarea')) {
        n.innerHTML = `<div class="fx-h"><h2 class="fx-h2"><label for="wk-text">Work notes</label></h2><span class="fx-sub" id="wk-saved" aria-live="polite"></span></div>
          <textarea class="fx-in wk-text" id="wk-text" rows="14" placeholder="Measurements, addresses, who to call back…"></textarea>`;
        n.querySelector('textarea').value = st.S.notes || '';
      }
    });
  }
  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'wk-del') { const x = st.S.todos.find((y) => y.id === b.dataset.id); if (x && (x.done || window.confirm(`Delete "${x.text}"?`))) st.S.todos = st.S.todos.filter((y) => y !== x); }
    else if (a === 'wk-show') showDone = !showDone;
    else if (a === 'wk-clear') { if (window.confirm('Clear all finished work to-dos?')) { st.S.todos = st.S.todos.filter((x) => !x.done); showDone = false; } }
    else return;
    st.save(); render();
  }
  function onChange(e) {
    const t = e.target; if (!t.dataset.wk) return;
    const x = st.S.todos.find((y) => y.id === t.dataset.wk); if (!x) return;
    x.done = t.checked; if (x.done) x.doneOn = today(); else delete x.doneOn;
    st.save(); render();
  }
  function onSubmit(e) {
    if (e.target.id !== 'wk-form') return; e.preventDefault();
    const f = e.target, text = f.text.value.trim(); if (!text) return;
    st.S.todos.push({id: uid(), text, due: f.due.value || '', done: false}); st.save(); render();
    const i = document.querySelector('#wk-form input[name="text"]'); if (i) i.focus();
  }
  function onInput(e) {
    if (e.target.id !== 'wk-text') return;
    st.S.notes = e.target.value; const s = $('wk-saved'); if (s) s.textContent = '';
    clearTimeout(saveT); saveT = setTimeout(() => { st.save(); const m = $('wk-saved'); if (m) m.textContent = 'Saved'; }, 500);
  }
  LK.work = {open: () => st.S.todos.filter((x) => !x.done).length,
    list: () => st.S.todos.filter((x) => !x.done).map((x) => ({...x})),
    toggle: (id, on) => { const x = st.S.todos.find((y) => y.id === id); if (!x) return; x.done = !!on; if (x.done) x.doneOn = today(); else delete x.doneOn; st.save(); }};
  LK.register('work', st, fresh, () => { const n = $('wk-notes'); if (n) n.innerHTML = ''; render(); });
  function start() {
    const p = $('work-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('change', onChange); p.addEventListener('submit', onSubmit); p.addEventListener('input', onInput);
    LK.onPage('work', render);
    window.addEventListener('pagehide', () => { clearTimeout(saveT); st.save(); });
    window.addEventListener('lk:page', (e) => { if (e.detail !== 'work') { clearTimeout(saveT); st.save(); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
