/*
 * notes.js — the Notes tab (#notes): quick notes with search and pinning. Saves as you type.
 * On a phone the list and the open note take turns on screen; "‹ All notes" goes back.
 * Saved in localStorage key lk.notes.v1.
 */
(function () {
  const {$, esc, uid} = LK;
  const fresh = () => ({notes: []});
  const st = LK.store('lk.notes.v1', fresh);
  let openId = null, q = '', timer = 0;

  const sorted = () => st.S.notes.slice().sort((a, b) => (b.pinned - a.pinned) || (b.updated - a.updated));
  const when = (t) => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'}) : d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'}); };
  const titleOf = (n) => n.title.trim() || (n.body.trim().split('\n')[0] || 'Untitled').slice(0, 60);

  function renderList() {
    const el = $('nt-list'); if (!el) return;
    const ql = q.toLowerCase();
    const list = sorted().filter((n) => !ql || (n.title + ' ' + n.body).toLowerCase().includes(ql));
    el.innerHTML = list.length ? list.map((n) => `<li><button type="button" class="nt-item${n.id === openId ? ' sel' : ''}" data-act="open" data-id="${n.id}" aria-current="${n.id === openId}">
        <span class="nt-t">${n.pinned ? '<span aria-label="Pinned">📌</span> ' : ''}${esc(titleOf(n))}</span><small>${esc(when(n.updated))} · ${esc(n.body.replace(/\s+/g, ' ').slice(0, 70) || 'No text')}</small></button></li>`).join('')
      : `<li class="fx-sub nt-empty">${st.S.notes.length ? 'No notes match.' : 'No notes yet. Tap New note to start one.'}</li>`;
  }
  function renderEditor() {
    const el = $('nt-edit'); if (!el) return;
    const n = st.S.notes.find((x) => x.id === openId);
    $('notes-page').classList.toggle('nt-open', !!n);
    if (!n) { el.innerHTML = '<p class="fx-sub nt-pick">Pick a note, or start a new one.</p>'; return; }
    el.innerHTML = `<div class="nt-bar"><button type="button" class="fx-ghost nt-back" data-act="back">‹ All notes</button>
        <span class="fx-sub" id="nt-saved" role="status">Saved</span>
        <button type="button" class="fx-ghost" data-act="pin" aria-pressed="${!!n.pinned}">${n.pinned ? 'Unpin' : 'Pin'}</button>
        <button type="button" class="fx-ghost" data-act="del">Delete</button></div>
      <label class="hd-sr" for="nt-title">Title</label><input class="nt-title" id="nt-title" maxlength="120" placeholder="Title" value="${esc(n.title)}">
      <label class="hd-sr" for="nt-body">Note</label><textarea class="nt-body" id="nt-body" placeholder="Write anything…">${esc(n.body)}</textarea>`;
  }
  function render() { const p = $('notes-page'); if (!p || p.hidden) return; LK.keep(p, () => { renderList(); renderEditor(); }); }

  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'new') { const n = {id: uid(), title: '', body: '', pinned: false, updated: Date.now()}; st.S.notes.push(n); openId = n.id; st.save(); render(); $('nt-title').focus(); return; }
    if (a === 'open') { openId = b.dataset.id; render(); const t = $('nt-body'); if (t && window.matchMedia('(max-width:760px)').matches) t.focus({preventScroll: true}); return; }
    if (a === 'back') { const id = openId; openId = null; render(); const t = document.querySelector(`.nt-item[data-id="${id}"]`); if (t) t.focus(); return; }
    const n = st.S.notes.find((x) => x.id === openId); if (!n) return;
    if (a === 'pin') { n.pinned = !n.pinned; st.save(); render(); }
    else if (a === 'del') {
      if (!window.confirm(`Delete "${titleOf(n)}"? This can't be undone.`)) return;
      st.S.notes = st.S.notes.filter((x) => x.id !== n.id); openId = null; st.save(); render(); $('nt-new').focus();
    }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === 'nt-search') { q = t.value; renderList(); return; }
    const n = st.S.notes.find((x) => x.id === openId); if (!n) return;
    if (t.id === 'nt-title') n.title = t.value; else if (t.id === 'nt-body') n.body = t.value; else return;
    n.updated = Date.now();
    const s = $('nt-saved'); if (s) s.textContent = 'Saving…';
    clearTimeout(timer); timer = setTimeout(() => { timer = 0; st.save(); renderList(); const s2 = $('nt-saved'); if (s2) s2.textContent = 'Saved'; }, 350);
  }

  LK.notes = {count: () => st.S.notes.length, recent: (n) => sorted().slice(0, n || 3).map((x) => ({id: x.id, title: titleOf(x), when: when(x.updated)})), open: (id) => { openId = id; }};
  LK.register('notes', st, fresh, render);
  function start() {
    const p = $('notes-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('input', onInput);
    LK.onPage('notes', render);
    // don't lose the last few keystrokes when the app is closed or you switch tabs
    const flush = () => { if (timer) { clearTimeout(timer); timer = 0; st.save(); } };
    window.addEventListener('pagehide', flush);
    window.addEventListener('lk:page', flush);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
