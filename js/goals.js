/*
 * goals.js — the Goals & journal tab (#goals): big goals broken into steps with a progress bar,
 * and a short daily journal (mood, one thing that went well, notes) that saves as you type.
 * Saved in localStorage key lk.goals.v1.
 */
(function () {
  const {$, esc, uid, today, addDays, fmt} = LK;
  const fresh = () => ({goals: [], journal: {}});
  const st = LK.store('lk.goals.v1', fresh);
  const MOODS = [['😞', 'Rough'], ['🙁', 'Meh'], ['😐', 'Okay'], ['🙂', 'Good'], ['😄', 'Great']];
  let day = today(), timer = 0, adding = false;

  const jr = (d) => st.S.journal[d] || {};
  const pct = (g) => (g.steps.length ? g.steps.filter((s) => s.done).length / g.steps.length : 0);

  function renderJournal() {
    const j = jr(day), isT = day === today();
    $('gl-journal').innerHTML = `<div class="fx-h"><h2 class="fx-h2">${isT ? 'Today’s journal' : 'Journal · ' + esc(fmt(day, {weekday: 'short', month: 'short', day: 'numeric'}))}</h2>
        <span class="hb-nav"><button type="button" class="fx-round sm" data-act="jprev" aria-label="Previous day">‹</button><button type="button" class="fx-round sm" data-act="jnext" aria-label="Next day" ${isT ? 'disabled' : ''}>›</button></span></div>
      <p class="fx-mini">How was the day?</p>
      <div class="fx-row gl-moods" role="group" aria-label="Mood">${MOODS.map(([e, n], i) => `<button type="button" class="gl-mood" data-act="mood" data-m="${i + 1}" aria-pressed="${j.mood === i + 1}"><span aria-hidden="true">${e}</span>${n}</button>`).join('')}</div>
      <label class="fx-field gl-f">One thing that went well<input class="fx-in" id="gl-well" maxlength="140" value="${esc(j.well || '')}" placeholder="e.g. Hit my steps before lunch"></label>
      <label class="fx-field gl-f">Notes<textarea class="fx-in gl-text" id="gl-text" rows="4" placeholder="Anything on your mind…">${esc(j.text || '')}</textarea></label>
      <p class="fx-sub" id="gl-saved" role="status"></p>`;
    const past = Object.keys(st.S.journal).filter((d) => d !== day && (st.S.journal[d].mood || st.S.journal[d].well || st.S.journal[d].text)).sort().reverse().slice(0, 30);
    $('gl-past').innerHTML = `<details><summary><h2 class="fx-h2">Past entries</h2><span class="fx-sub">${past.length}</span></summary>
      ${past.length ? `<ul class="gl-pastl">${past.map((d) => { const e = st.S.journal[d]; return `<li><button type="button" class="gl-pe" data-act="jopen" data-d="${d}"><b>${esc(fmt(d, {weekday: 'short', month: 'short', day: 'numeric'}))}</b> ${e.mood ? MOODS[e.mood - 1][0] : ''}<small>${esc(e.well || (e.text || '').slice(0, 90))}</small></button></li>`; }).join('')}</ul>` : '<p class="fx-sub">Your past entries will show here.</p>'}</details>`;
  }
  function renderGoals() {
    const gs = st.S.goals;
    $('gl-goals').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Goals</h2><button type="button" class="fx-ghost" data-act="add-goal" aria-expanded="${adding}">${adding ? 'Cancel' : '+ New goal'}</button></div>
      ${adding ? `<form class="mn-form" id="gl-form"><label class="fx-field pl-grow">Goal<input class="fx-in" name="title" maxlength="80" required placeholder="e.g. Run a 5K"></label>
        <label class="fx-field">By (optional)<input class="fx-in" name="due" type="date"></label>
        <label class="fx-field pl-grow">First steps (one per line)<textarea class="fx-in" name="steps" rows="3" placeholder="Finish week 4 of the run plan&#10;Sign up for a race"></textarea></label>
        <button class="fx-btn" type="submit">Save goal</button></form>` : ''}
      ${gs.length ? gs.map((g) => { const p = pct(g); return `<article class="gl-goal">
        <div class="gl-gh"><h3>${esc(g.title)}</h3><button type="button" class="pl-x" data-act="rm-goal" data-id="${g.id}" aria-label="Delete goal ${esc(g.title)}">✕</button></div>
        <p class="fx-sub">${g.due ? 'By ' + esc(fmt(g.due, {month: 'long', day: 'numeric', year: 'numeric'})) + ' · ' : ''}${g.steps.filter((s) => s.done).length} of ${g.steps.length} steps</p>
        <div class="hl-bar" role="img" aria-label="${Math.round(p * 100)}% done"><i class="${p >= 1 ? 'ok' : 'gold'}" style="width:${(p * 100).toFixed(0)}%"></i></div>
        <ul class="fx-checks">${g.steps.map((s) => `<li><label class="fx-check"><input type="checkbox" data-goal="${g.id}" data-step="${s.id}" ${s.done ? 'checked' : ''}><span>${esc(s.text)}</span></label><button type="button" class="pl-x" data-act="rm-step" data-id="${g.id}" data-s="${s.id}" aria-label="Remove step ${esc(s.text)}">✕</button></li>`).join('')}</ul>
        <form class="pl-add gl-step" data-goal="${g.id}"><label class="fx-field pl-grow"><span class="hd-sr">New step for ${esc(g.title)}</span><input class="fx-in" name="text" maxlength="100" required placeholder="Add a step"></label><button class="fx-ghost" type="submit">Add</button></form></article>`; }).join('')
      : (adding ? '' : '<p class="fx-sub">Set a big goal and break it into small steps. Tick them off as you go.</p>')}`;
  }
  function render() { const p = $('goals-page'); if (!p || p.hidden) return; LK.keep(p, () => { $('gl-eyebrow').textContent = fmt(today(), {weekday: 'long', month: 'long', day: 'numeric'}); renderJournal(); renderGoals(); }); }

  const jset = (k, v) => { const j = st.S.journal[day] = Object.assign({}, jr(day)); j[k] = v; if (!j.mood && !j.well && !j.text) delete st.S.journal[day]; };
  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act;
    if (a === 'mood') { const m = +b.dataset.m; jset('mood', jr(day).mood === m ? 0 : m); st.save(); }
    else if (a === 'jprev') day = addDays(day, -1);
    else if (a === 'jnext') { day = addDays(day, 1); if (day > today()) day = today(); }
    else if (a === 'jopen') { day = b.dataset.d; }
    else if (a === 'add-goal') adding = !adding;
    else if (a === 'rm-goal') { const g = st.S.goals.find((x) => x.id === b.dataset.id); if (g && window.confirm(`Delete the goal "${g.title}"?`)) { st.S.goals = st.S.goals.filter((x) => x !== g); st.save(); } }
    else if (a === 'rm-step') { const g = st.S.goals.find((x) => x.id === b.dataset.id); if (g) { g.steps = g.steps.filter((s) => s.id !== b.dataset.s); st.save(); } }
    else return;
    render();
    if (a === 'jopen') { const t = $('gl-journal'); t.scrollIntoView({block: 'start', behavior: 'smooth'}); $('gl-well').focus({preventScroll: true}); }
    if (a === 'add-goal' && adding) { const t = document.querySelector('#gl-form input'); if (t) t.focus(); }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id !== 'gl-well' && t.id !== 'gl-text') return;
    jset(t.id === 'gl-well' ? 'well' : 'text', t.value);
    const s = $('gl-saved'); if (s) s.textContent = 'Saving…';
    clearTimeout(timer); timer = setTimeout(() => { st.save(); const s2 = $('gl-saved'); if (s2) s2.textContent = 'Saved'; }, 400);
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.step) { const g = st.S.goals.find((x) => x.id === t.dataset.goal); const s = g && g.steps.find((x) => x.id === t.dataset.step); if (s) { s.done = t.checked; st.save(); render(); } }
  }
  function onSubmit(e) {
    const f = e.target; e.preventDefault();
    if (f.id === 'gl-form') {
      const title = f.title.value.trim(); if (!title) return;
      st.S.goals.push({id: uid(), title, due: f.due.value || '', steps: f.steps.value.split('\n').map((x) => x.trim()).filter(Boolean).map((text) => ({id: uid(), text, done: false}))});
      adding = false; st.save(); render();
    } else if (f.classList.contains('gl-step')) {
      const g = st.S.goals.find((x) => x.id === f.dataset.goal); const text = f.text.value.trim(); if (!g || !text) return;
      g.steps.push({id: uid(), text, done: false}); st.save(); render();
      const again = document.querySelector(`.gl-step[data-goal="${g.id}"] input`); if (again) again.focus();
    }
  }

  LK.goals = {
    journal: (d) => jr(d || today()), moods: MOODS,
    setMood: (m) => { const keep = day; day = today(); jset('mood', jr(day).mood === m ? 0 : m); st.save(); day = keep; },
    top: () => st.S.goals.map((g) => ({title: g.title, pct: pct(g), next: (g.steps.find((s) => !s.done) || {}).text})).filter((g) => g.pct < 1)[0] || null
  };
  LK.register('goals', st, fresh, render);
  function start() {
    const p = $('goals-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('input', onInput); p.addEventListener('change', onChange); p.addEventListener('submit', onSubmit);
    LK.onPage('goals', render);
    window.addEventListener('pagehide', () => st.save());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
