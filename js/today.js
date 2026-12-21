/*
 * today.js — the Today home screen (#today): one glance at the whole day, pulled from the other tabs.
 * Workout (from the Workout tab), schedule and to-dos (Planner), today's timed habits (js/routine.js draws that box), health (Apple Watch sync), water,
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
    return card('td-plan', 'Today’s plan', 'tasks', 'Tasks', `${hol.length ? `<p class="td-hol">${hol.map((h) => esc(h.name) + (h.fed ? ' · federal holiday' : '')).join(' · ')}</p>` : ''}<p class="fx-sub td-count">${ev.length} event${ev.length === 1 ? '' : 's'} · ${left} to-do${left === 1 ? '' : 's'} left</p>` + body);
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

  // ---- the greeting box: a flat 2D nature scene that follows the time of day ----
  const phaseOf = (h) => h >= 5 && h < 9 ? 'dawn' : h >= 9 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night';
  const PAL = {
    dawn:  {s1: '#E6C3A5', s2: '#F4E4C9', orb: '#F1B486', far: '#BCAF9E', mid: '#97A27F', near: '#748259', tree: '#4F5C3F', cloud: '#FBF1E1'},
    day:   {s1: '#B9CFD3', s2: '#ECE8D8', orb: '#F6E6BC', far: '#AEB3A3', mid: '#9DAF80', near: '#7B905F', tree: '#55663F', cloud: '#FAF7EE'},
    dusk:  {s1: '#C79A88', s2: '#EDC9A6', orb: '#E99F77', far: '#9C8A84', mid: '#7B7560', near: '#5E5B47', tree: '#403F31', cloud: '#F3D9C4'},
    night: {s1: '#262C38', s2: '#47505F', orb: '#EFE8D4', far: '#3D4351', mid: '#323A3A', near: '#272D2A', tree: '#1A1F1C', cloud: '#5A6272'}
  };
  // one pine tree: three stacked triangles on a short trunk (x = centre, y = ground, s = size)
  const pine = (x, y, s, c) => `<g fill="${c}"><rect x="${x - s * .07}" y="${y - s * .22}" width="${s * .14}" height="${s * .24}"/>
      <path d="M${x} ${y - s}L${x - s * .26} ${y - s * .56}H${x + s * .26}Z M${x} ${y - s * .82}L${x - s * .34} ${y - s * .36}H${x + s * .34}Z M${x} ${y - s * .6}L${x - s * .42} ${y - s * .16}H${x + s * .42}Z"/></g>`;
  const cloud = (x, y, k, c) => `<g fill="${c}" transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="0" rx="46" ry="14"/><ellipse cx="-16" cy="-10" rx="22" ry="16"/><ellipse cx="14" cy="-14" rx="26" ry="20"/></g>`;
  function scene(ph) {
    const c = PAL[ph];
    const orb = ph === 'night'
      ? `<mask id="td-moon"><rect width="1200" height="300" fill="#fff"/><circle cx="844" cy="84" r="26" fill="#000"/></mask><circle cx="830" cy="92" r="30" fill="${c.orb}" mask="url(#td-moon)"/>`
      : ph === 'day' ? `<circle cx="820" cy="96" r="54" fill="${c.orb}" opacity=".35"/><circle cx="820" cy="96" r="36" fill="${c.orb}"/>`
      : `<circle cx="${ph === 'dawn' ? 700 : 860}" cy="156" r="66" fill="${c.orb}" opacity=".3"/><circle cx="${ph === 'dawn' ? 700 : 860}" cy="156" r="44" fill="${c.orb}"/>`;
    const stars = ph === 'night' ? [[620, 52], [700, 98], [780, 48], [840, 120], [1040, 58], [1110, 104], [1160, 46], [560, 110], [990, 140], [470, 66], [1080, 160]]
      .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.6 : 2.4}" fill="#F3E9D8" opacity="${i % 2 ? .65 : .95}"/>`).join('') : '';
    const clouds = ph === 'night' ? '' : `<g class="td-clouds">${cloud(640, 92, 1, c.cloud)}${cloud(1080, 118, .8, c.cloud)}${cloud(380, 84, .7, c.cloud)}</g>`;
    const trees = [[700, 236, 52], [742, 240, 40], [1010, 222, 60], [1052, 230, 46], [1090, 226, 54], [140, 246, 40]]
      .map(([x, y, sz]) => pine(x, y, sz, c.tree)).join('');
    const nearTrees = [[860, 292, 78], [910, 298, 58], [1150, 290, 70], [60, 296, 56]].map(([x, y, sz]) => pine(x, y, sz, c.tree)).join('');
    return `<svg viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" focusable="false">
      <defs><linearGradient id="td-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.s1}"/><stop offset="1" stop-color="${c.s2}"/></linearGradient></defs>
      <rect width="1200" height="300" fill="url(#td-sky)"/>${stars}${orb}${clouds}
      <path fill="${c.far}" d="M0 210 L120 150 L210 182 L330 120 L450 178 L560 140 L680 186 L800 128 L930 176 L1040 136 L1200 186 V300 H0Z"/>
      <path fill="${c.mid}" d="M0 238 Q160 196 320 226 T640 222 T960 214 T1200 220 V300 H0Z"/>${trees}
      <path fill="${c.near}" d="M0 272 Q220 240 460 266 T900 258 T1200 262 V300 H0Z"/>${nearTrees}
    </svg>`;
  }
  function subLine() {
    const P = LK.planner; if (!P) return '';
    const hol = P.holidays ? P.holidays(today()) : [];
    const ev = P.events().length, left = P.tasks().filter((x) => !x.done).length;
    const bits = [];
    if (hol.length) bits.push(esc(hol[0].name || hol[0]));
    if (ev) bits.push(`${ev} event${ev > 1 ? 's' : ''} today`);
    if (left) bits.push(`${left} to-do${left > 1 ? 's' : ''} left`);
    return bits.length ? bits.join(' · ') : 'Nothing planned yet. Enjoy the day.';
  }
  function hero() {
    const ph = phaseOf(new Date().getHours()), art = $('td-art'), box = $('td-hero');
    if (art && art.dataset.ph !== ph) { art.innerHTML = scene(ph); art.dataset.ph = ph; }
    if (box) box.dataset.ph = ph;
    $('td-hello').textContent = hello();
    $('td-date').textContent = fmt(today(), {weekday: 'long', month: 'long', day: 'numeric'});
    const sub = $('td-sub'); if (sub) sub.innerHTML = subLine();
  }

  // ---- boxes: 3 columns on a computer, 2 on a tablet, 1 on a phone ----
  const wide3 = window.matchMedia('(min-width: 1100px)'), wide2 = window.matchMedia('(min-width: 900px)');
  const cols = () => wide3.matches ? 3 : wide2.matches ? 2 : 1;

  // ---- moving boxes (Dec 2026): "Move boxes" turns on move mode; drag a box by its top bar, or use its arrows ----
  // The layout is saved per screen size (3, 2 or 1 columns) in localStorage key lk.layout.v1.
  const NAMES = {'td-daily': 'Daily list', 'td-workout': 'Workout', 'td-plan': 'Today’s plan', 'td-health': 'Health', 'td-water': 'Water', 'td-money': 'Money', 'td-journal': 'How’s today', 'td-notes': 'Recent notes'};
  const ALL = Object.keys(NAMES);
  // the Daily list (same list as Habits, drawn by routine.js) is long, so by default it has the first column to itself
  const DEF = {3: [['td-daily'], ['td-workout', 'td-plan', 'td-health'], ['td-water', 'td-money', 'td-journal', 'td-notes']],
    2: [['td-daily'], ['td-workout', 'td-plan', 'td-water', 'td-health', 'td-money', 'td-journal', 'td-notes']],
    1: [['td-daily', 'td-workout', 'td-plan', 'td-water', 'td-health', 'td-money', 'td-journal', 'td-notes']]};
  const LAY = LK.mover.store; // shared with the other pages' mover (js/mover.js), which also puts it in backups
  let moving = false, drag = null;
  const MV = LK.mover; // trash can + removed boxes (shared with the other pages)
  function layoutFor(n) {
    const saved = LAY.S.today && LAY.S.today[n];
    if (!Array.isArray(saved) || saved.length !== n) { const gone = MV.goneOf('today'); return DEF[n].map((c) => c.filter((id) => !gone.includes(id))); }
    const gone = new Set(MV.goneOf('today'));
    const seen = new Set(), L = saved.map((c) => (Array.isArray(c) ? c : []).filter((id) => NAMES[id] && !seen.has(id) && seen.add(id)));
    // a box added later goes at the end (the Daily list, added Dec 21 2026, goes to the top of the first column)
    ALL.forEach((id) => { if (!seen.has(id)) { if (id === 'td-daily') L[0].unshift(id); else L[L.length - 1].push(id); } });
    return L.map((c) => c.filter((id) => !gone.has(id)));
  }
  function saveLayout(n, L) { LAY.S.today = LAY.S.today || {}; LAY.S.today[n] = L; LAY.save(); }
  const mvBar = (id, ci, i, L) => {
    const n = L.length, nm = NAMES[id], last = i === L[ci].length - 1;
    const btn = (dir, sym, label, off) => `<button type="button" class="mv-a" data-act="mv" data-id="${id}" data-dir="${dir}" aria-label="Move ${esc(nm)} ${label}" ${off ? 'disabled' : ''}>${sym}</button>`;
    return `<div class="mv-bar"><span class="mv-grip" aria-hidden="true">⠿</span><span class="mv-t">${esc(nm)}</span><span class="mv-arrows">${n > 1 ? btn('left', '←', 'one column left', ci === 0) : ''}${btn('up', '↑', 'up', i === 0)}${btn('down', '↓', 'down', last)}${n > 1 ? btn('right', '→', 'one column right', ci === n - 1) : ''}<button type="button" class="mv-a mv-del" data-act="mv-del" data-id="${id}" aria-label="Remove ${esc(nm)}">${MV.BIN}</button></span></div>`;
  };

  function render() {
    const page = $('today-page'); if (!page || page.hidden || drag) return;
    LK.keep(page, () => {
      hero();
      const n = cols(), g = $('td-grid');
      // the Daily list box is kept as the same element between redraws (routine.js draws into it and listens on it)
      let daily = $('rt-today');
      if (!daily) { daily = document.createElement('section'); daily.className = 'fx-card rt-box rt-today'; daily.id = 'rt-today'; daily.setAttribute('aria-labelledby', 'rtt-h'); }
      daily.remove();
      const H = {'td-daily': '<div data-slot="daily"></div>', 'td-workout': workout(), 'td-plan': plan(), 'td-water': water(), 'td-health': health(), 'td-money': moneyCard(), 'td-journal': journal(), 'td-notes': notes()};
      const L = layoutFor(n);
      g.classList.toggle('c3', n === 3);
      g.classList.toggle('c1', n === 1);
      g.classList.toggle('td-moving', moving);
      g.innerHTML = L.map((c, ci) => `<div class="td-col" data-col="${ci}">${c.map((id) => (H[id] ? `<div class="mv-box" data-mv="${id}">${moving ? mvBar(id, ci, c.indexOf(id), L) : ''}${H[id]}</div>` : '')).join('')}</div>`).join('');
      // in move mode the boxes' own buttons and fields are switched off so a drag can start anywhere on the box
      const slot = g.querySelector('[data-slot="daily"]'); if (slot) slot.replaceWith(daily);
      daily.inert = false;
      if (moving) g.querySelectorAll('.mv-box > :not(.mv-bar)').forEach((x) => { x.inert = true; });
      $('td-move').setAttribute('aria-pressed', String(moving)); $('td-move').textContent = moving ? 'Done moving' : 'Move boxes';
      $('td-reset').hidden = !moving; $('td-mvhint').hidden = !moving;
      const gl = $('td-gone'); gl.innerHTML = moving ? MV.goneHTML('today', NAMES, 'data-act') : ''; gl.hidden = !gl.innerHTML;
      MV.trash.show(moving);
      LK.glassFill(g);
    });
    if (LK.routine) LK.routine.renderToday();
  }
  const say = (t) => { const l = $('td-mvlive'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = t; }, 30); } };
  // the order as it stands on screen (boxes that are hidden right now, like notes with no notes yet, keep their place)
  function domLayout(n) {
    const L = layoutFor(n), shown = [...$('td-grid').querySelectorAll('.td-col')].map((c) => [...c.querySelectorAll(':scope > [data-mv]')].map((x) => x.dataset.mv));
    const gone = MV.goneOf('today'), hidden = ALL.filter((id) => !shown.flat().includes(id) && !gone.includes(id));
    hidden.forEach((id) => { const ci = L.findIndex((c) => c.includes(id)); (shown[ci] || shown[shown.length - 1]).push(id); });
    return shown;
  }
  function moveBy(id, dir) {
    const n = cols(), L = layoutFor(n), ci = L.findIndex((c) => c.includes(id)); if (ci < 0) return;
    const i = L[ci].indexOf(id);
    if (dir === 'up' && i > 0) [L[ci][i - 1], L[ci][i]] = [L[ci][i], L[ci][i - 1]];
    else if (dir === 'down' && i < L[ci].length - 1) [L[ci][i + 1], L[ci][i]] = [L[ci][i], L[ci][i + 1]];
    else if ((dir === 'left' && ci > 0) || (dir === 'right' && ci < n - 1)) { const to = ci + (dir === 'left' ? -1 : 1); L[ci].splice(i, 1); L[to].splice(Math.min(i, L[to].length), 0, id); }
    else return;
    saveLayout(n, L); render();
    const nc = L.findIndex((c) => c.includes(id));
    say(`${NAMES[id]} moved${n > 1 ? ` to column ${nc + 1},` : ''} position ${L[nc].indexOf(id) + 1}.`);
    // keep focus on an arrow of the same box (the one pressed, or another if that one is now switched off)
    const box = document.querySelector(`[data-mv="${id}"]`); if (!box) return;
    const same = box.querySelector(`[data-dir="${dir}"]:not([disabled])`) || box.querySelector('.mv-a:not([disabled])'); if (same) same.focus();
  }

  // ---- dragging: mouse anywhere on a box; touch only from the box's top bar so the page can still scroll ----
  function onDown(e) {
    if (!moving || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target.closest('.mv-a')) return;
    const box = e.target.closest('[data-mv]'); if (!box) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.mv-bar')) return;
    e.preventDefault();
    const r = box.getBoundingClientRect(), ph = document.createElement('div');
    ph.className = 'mv-ph'; ph.style.height = r.height + 'px';
    box.after(ph);
    drag = {box, ph, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, raf: 0};
    Object.assign(box.style, {width: r.width + 'px', left: r.left + 'px', top: r.top + 'px'});
    box.classList.add('mv-drag');
    try { box.setPointerCapture(e.pointerId); } catch (err) {}
    box.addEventListener('pointermove', onMove); box.addEventListener('pointerup', onUp); box.addEventListener('pointercancel', onUp);
    drag.raf = requestAnimationFrame(autoScroll);
  }
  function place() {
    const {box, ph, x, y} = drag;
    box.style.left = (x - drag.dx) + 'px'; box.style.top = (y - drag.dy) + 'px';
    box.classList.toggle('mv-bin', MV.trash.over(x, y)); if (box.classList.contains('mv-bin')) return;
    const colsEl = [...$('td-grid').querySelectorAll('.td-col')];
    let col = colsEl.find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x <= r.right; });
    if (!col) col = colsEl.reduce((a, c) => { const r = c.getBoundingClientRect(), d = Math.abs(x - (r.left + r.right) / 2); return !a || d < a.d ? {c, d} : a; }, null).c;
    const sibs = [...col.querySelectorAll(':scope > [data-mv]')].filter((b) => b !== box);
    const before = sibs.find((b) => { const r = b.getBoundingClientRect(); return y < r.top + r.height / 2; });
    if (before) { if (ph.nextSibling !== before) col.insertBefore(ph, before); } else if (col.lastElementChild !== ph) col.appendChild(ph);
  }
  function onMove(e) { if (!drag) return; drag.x = e.clientX; drag.y = e.clientY; place(); }
  // near the top or bottom of the screen the page scrolls so a box can go anywhere
  function autoScroll() {
    if (!drag) return;
    const edge = 90, top = 110, y = drag.y, h = window.innerHeight;
    const v = MV.trash.over(drag.x, y) ? 0 : y < top ? -Math.min(18, (top - y) / 4) : y > h - edge ? Math.min(18, (y - (h - edge)) / 4) : 0;
    if (v) { window.scrollBy(0, v); place(); }
    drag.raf = requestAnimationFrame(autoScroll);
  }
  function onUp() {
    if (!drag) return;
    const {box, ph} = drag; cancelAnimationFrame(drag.raf);
    box.removeEventListener('pointermove', onMove); box.removeEventListener('pointerup', onUp); box.removeEventListener('pointercancel', onUp);
    const bin = MV.trash.over(drag.x, drag.y);
    ph.replaceWith(box); box.classList.remove('mv-drag', 'mv-bin'); box.removeAttribute('style');
    drag = null;
    if (bin) { MV.trash.over(-99, -99); removeBox(box.dataset.mv); return; }
    const n = cols(), L = domLayout(n), id = box.dataset.mv;
    saveLayout(n, L); render();
    const nc = L.findIndex((c) => c.includes(id));
    say(`${NAMES[id]} moved${n > 1 ? ` to column ${nc + 1},` : ''} position ${L[nc].indexOf(id) + 1}.`);
  }

  // take a box off Today (trash can or its bin button); "Bring back" returns it to where it was
  function removeBox(id) {
    const n = cols(), L = domLayout(n); saveLayout(n, L);
    MV.setGone('today', id, true); render();
    say(`${NAMES[id]} removed. Bring it back with the buttons at the top.`);
  }
  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'mv-toggle') { moving = !moving; render(); $('td-move').focus(); if (!moving) say('Layout saved.'); return; }
    if (a === 'mv-del') { removeBox(b.dataset.id); const f = document.querySelector('#td-grid .mv-a:not([disabled])') || $('td-move'); f.focus(); return; }
    if (a === 'back') { MV.setGone('today', b.dataset.id, false); render(); const w = document.querySelector(`#td-grid [data-mv="${b.dataset.id}"]`); if (w) { w.scrollIntoView({block: 'center', behavior: 'smooth'}); const f = w.querySelector('.mv-a:not([disabled])'); if (f) f.focus(); } say(`${NAMES[b.dataset.id]} is back.`); return; }
    if (a === 'mv-reset') { const n = cols(); if (LAY.S.today) delete LAY.S.today[n]; delete LAY.S.gone.today; LAY.save(); render(); say('Boxes back in their first places.'); $('td-reset').focus(); return; }
    if (a === 'mv') { moveBy(b.dataset.id, b.dataset.dir); return; }
    if (moving) return;
    if (a === 'water') { const v = LK.camp.addWater(+b.dataset.oz); LK.toast(`Water: ${v} oz`); render(); }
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
    wide3.addEventListener('change', render); wide2.addEventListener('change', render);
    $('td-grid').addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && moving && !drag && !$('today-page').hidden) { moving = false; render(); $('td-move').focus(); say('Layout saved.'); } });
    window.addEventListener('lk:page', (e) => { if (e.detail !== 'today' && moving) { moving = false; MV.trash.show(false); } });
    // a new day, or numbers changed in another app tab: refresh when the app comes back
    document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
