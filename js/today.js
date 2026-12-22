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
    if (!w) return '';
    return `<article class="fx-quest td-quest" id="td-workout" aria-labelledby="td-workout-h">
      <p class="fx-qk">Today’s workout${w.streak ? ` · <span>${w.streak}-day streak</span>` : ''}</p>
      <h2 class="fx-qt" id="td-workout-h">${esc(w.title)}</h2><p class="fx-qm">${esc(w.meta)}</p>
      ${w.logged ? `<p class="fx-logged">✓ ${w.kind === 'rest' ? 'Mobility done' : 'Logged'}</p>` : `<a class="fx-btn fx-big" href="#forge">${w.kind === 'rest' ? 'Start mobility' : w.kind === 'run' ? 'Start the run' : 'Start the workout'}</a>`}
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
  // ---- Reminders (asked for Dec 21 2026): what needs you today, gathered from every tab ----
  function remind() {
    const t = today(), now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const addD = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return LK.iso(d); };
    const R = []; // {src, href, text, when, late, at (sort time), chk: [kind, id]}
    const P = LK.planner;
    if (P) {
      P.events().filter((e) => !e.time || e.time >= hm).forEach((e) => R.push({src: 'Calendar', href: 'planner', text: e.title, when: e.time ? P.time12(e.time) : 'Today', at: e.time || '24'}));
      P.tasks().filter((x) => !x.done).forEach((x) => R.push({src: 'Tasks', href: 'tasks', text: x.text, when: x.date && x.date < t ? 'From ' + fmt(x.date, {month: 'short', day: 'numeric'}) : 'Today', late: !!(x.date && x.date < t), chk: ['task', x.id]}));
    }
    if (LK.work && LK.work.list) LK.work.list().filter((x) => x.due && x.due <= addD(t, 3)).forEach((x) => R.push({src: 'Work', href: 'work', text: x.text, late: x.due < t, when: x.due < t ? 'Overdue · ' + fmt(x.due, {month: 'short', day: 'numeric'}) : x.due === t ? 'Due today' : 'Due ' + fmt(x.due, {weekday: 'short'}), at: x.due === t ? '23' : '25', chk: ['wk', x.id]}));
    if (LK.money && LK.money.bills) {
      const dd = now.getDate();
      LK.money.bills().filter((b) => !b.isPaid && b.day <= dd + 5).forEach((b) => R.push({src: 'Money', href: 'money', text: `Pay ${b.name} · ${LK.usd(b.amt)}`, late: b.day < dd, when: b.day < dd ? `Was due the ${LK.money.ordinal(b.day)}` : b.day === dd ? 'Due today' : `Due the ${LK.money.ordinal(b.day)}`, at: '25', chk: ['bill', b.id]}));
    }
    // vitamins are not in Reminders any more: they have their own Trackers box (asked Dec 22 2026)
    const F = LK.forge && LK.forge.today();
    // lift day → "Lift today", run day → "Run today" (nothing on rest days); ticking it logs the session like on Fitness
    if (F && F.kind !== 'rest' && !F.logged) R.push({src: 'Fitness', href: 'forge', text: F.kind === 'lift' ? `Lift today: ${F.title}` : `Run today: ${F.title.replace(/^Run & walk · /, 'run & walk, ')}`, when: F.meta, at: '07', chk: ['fx', 'today']});
    const C = LK.camp;
    if (C) { const w = C.water(), g = C.goals().water; if (w < g) R.push({src: 'Water', href: 'today', text: `Drink water: ${g - w} oz to go`, when: 'Today', at: '27'}); }
    // sleep not logged yet today (typed on Sleep or synced from the watch) → log it (Dec 21 2026)
    if (C && C.sleep() == null) R.push({src: 'Sleep', href: 'camp', text: 'Log last night’s sleep', when: 'This morning', at: '06'});
    // steps left toward the daily goal (Habits counter or the watch)
    const HL = LK.health;
    if (HL) { const st = HL.day().steps, sg = HL.goals().steps || 0, left = Math.round(sg - (st || 0)); if (sg && left > 0) R.push({src: 'Steps', href: 'today', text: `Steps: ${left.toLocaleString()} to go`, when: `${Math.round(st || 0).toLocaleString()} of ${sg.toLocaleString()} so far`, at: '27'}); }
    const RT = LK.routine && LK.routine.filled ? LK.routine.filled() : [];
    if (RT.length) {
      const nowSlot = `${String(now.getHours()).padStart(2, '0')}:${now.getMinutes() < 30 ? '00' : '30'}`;
      const next = RT.find((x) => !x.done && x.time >= nowSlot), missed = RT.filter((x) => !x.done && x.time < nowSlot).length;
      if (next) R.push({src: 'Daily list', href: 'today', text: `Next: ${next.text}`, when: P ? P.time12(next.time) : next.time, at: next.time});
      if (missed) R.push({src: 'Daily list', href: 'today', text: `${missed} earlier item${missed === 1 ? '' : 's'} not ticked`, when: 'Today', at: '28'});
    }
    const J = LK.goals && LK.goals.journal();
    if (J && now.getHours() >= 18 && !J.mood && !J.good && !J.notes) R.push({src: 'Journal', href: 'goals', text: 'Write in today’s journal', when: 'Tonight', at: '29'});
    R.sort((a, b) => (b.late ? 1 : 0) - (a.late ? 1 : 0) || (a.at || '24').localeCompare(b.at || '24'));
    const row = (r) => `<li class="rm-row${r.late ? ' late' : ''}">${r.chk ? `<label class="lk-circ"><input type="checkbox" data-rm="${r.chk[0]}" data-id="${esc(r.chk[1])}"><span aria-hidden="true"></span><span class="hd-sr">Done: ${esc(r.text)}</span></label>` : '<span class="rm-dot" aria-hidden="true"></span>'}
        <a class="rm-main" href="#${r.href}"><b>${esc(r.text)}</b><small><span class="rm-src">${r.src}</span> · ${r.late ? 'Late · ' : ''}${esc(r.when || '')}</small></a></li>`;
    return card('td-remind', 'Reminders', '', '', `<p class="fx-sub td-count">${R.length ? `${R.length} thing${R.length === 1 ? '' : 's'} from all your tabs` : ''}</p>${R.length ? `<ul class="rm-list">${R.map(row).join('')}</ul>` : '<p class="rm-clear">All clear. Nothing needs you right now.</p>'}`);
  }
  function water() {
    const C = LK.camp; if (!C) return '';
    const w = C.water(), g = C.goals().water, f = Math.min(1, w / g);
    // the glass sits in the middle; clicking it is the only way to add water (+8 oz each click, Dec 21 2026)
    return card('td-water', 'Water', '', '', `<div class="lk-wc"><button type="button" class="rt-cup lk-wc-cup" data-act="water" data-oz="8" aria-label="Add 8 ounces of water. Now ${w} of ${g} ounces">${LK.glass('td', f, 150, 210)}<span class="rt-plus" aria-hidden="true">+8 oz</span></button>
      <b class="td-big">${w} <small>of ${g} oz</small></b><p class="fx-sub">${w >= g ? 'Goal hit ✓' : `${g - w} oz to go`} · tap the glass to add 8 oz</p>
      <div class="fx-row lk-wc-row">${w ? '<button type="button" class="fx-ghost sm" data-act="water" data-oz="-8" aria-label="Take away 8 ounces">−8 oz</button>' : ''}${LK.waterUndoBtn ? LK.waterUndoBtn(today(), 'fx-ghost sm', w) : ''}</div></div>`);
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
  // ---- Steps & miles (Dec 22 2026, back from the removed Habits page): today's steps (Health) and miles ran (routine.js) ----
  function moves() {
    const H = LK.health, R = LK.routine; if (!H || !R) return '';
    const d = today(), steps = H.day(d).steps != null ? Math.round(H.day(d).steps) : 0, sg = H.goals().steps || 0, mi = R.miles(d);
    const mis = (Math.round(mi * 100) / 100).toString();
    return card('td-moves', 'Steps &amp; miles', '', '', `<div class="td-mv2">
      <div class="td-mvc"><label class="td-mvl" for="td-steps-in">Steps${sg ? ` <small>goal ${sg.toLocaleString()}</small>` : ''}</label>
        <input class="rt-num" id="td-steps-in" type="number" inputmode="numeric" min="0" max="200000" step="100" value="${steps}">
        ${sg ? `<span class="td-pbar" aria-hidden="true"><i class="ok" style="width:${Math.min(100, steps / sg * 100).toFixed(0)}%"></i></span>` : ''}
        <div class="fx-row rt-steps"><button type="button" class="fx-ghost sm" data-act="td-steps" data-n="-500" aria-label="Take away 500 steps">−500</button><button type="button" class="fx-ghost sm" data-act="td-steps" data-n="500" aria-label="Add 500 steps">+500</button><button type="button" class="fx-ghost sm" data-act="td-steps" data-n="1000" aria-label="Add 1,000 steps">+1,000</button></div></div>
      <div class="td-mvc"><label class="td-mvl" for="td-mi-in">Miles ran</label>
        <input class="rt-num" id="td-mi-in" type="number" inputmode="decimal" min="0" max="100" step="0.1" value="${mis}">
        <div class="fx-row rt-steps"><button type="button" class="fx-ghost sm" data-act="td-mi" data-n="-0.5" aria-label="Take away half a mile">−0.5</button><button type="button" class="fx-ghost sm" data-act="td-mi" data-n="0.5" aria-label="Add half a mile">+0.5</button><button type="button" class="fx-ghost sm" data-act="td-mi" data-n="1" aria-label="Add 1 mile">+1</button></div></div></div>`);
  }
  // ---- Trackers (asked for Dec 21 2026): your supplements and vitamins, ticked off for today (same ticks as Body → Supplements) ----
  function trackers() {
    const S = LK.supps; if (!S) return '';
    const L = S.list(), n = L.filter((s) => s.done).length;
    return card('td-trackers', 'Trackers', 'supps', 'Supplements', L.length
      ? `<p class="fx-sub td-count">Vitamins: ${n} of ${L.length} taken</p><span class="td-pbar rt-bar" aria-hidden="true"><i class="ok" style="width:${(n / L.length * 100).toFixed(0)}%"></i></span>
        <ul class="sp-list">${L.map((s) => `<li class="sp-row${s.done ? ' on' : ''}"><span class="sp-n"><b>${esc(s.name)}</b>${s.dose ? `<small>${esc(s.dose)}</small>` : ''}</span>
          <label class="lk-circ"><input type="checkbox" data-trk="${s.id}" ${s.done ? 'checked' : ''}><span aria-hidden="true"></span><span class="hd-sr">${esc(s.name)} taken</span></label></li>`).join('')}</ul>`
      : '<p class="fx-sub">No vitamins yet. <a class="fx-link" href="#supps">Add them on Supplements ›</a></p>');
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
  // ---- "Private bank" version of the scene (Dec 22 2026): a navy jewel card with gold-edged hills, a small castle on the hill,
  //      poplar trees, and a gold sun or moon that follows the time of day (dawn / day / dusk / night) ----
  const BANK = {
    dawn:  {sky: ['#1C2A47', '#5E4E73', '#E2A97A'], glow: '#F3C98E', far: '#3A3F63', mid: '#2A3354', near: '#1A2340', win: .75},
    day:   {sky: ['#25466F', '#5B82AE', '#D4DEE6'], glow: '#FFF1C9', far: '#587393', mid: '#3B5576', near: '#243B5A', win: 0},
    dusk:  {sky: ['#1A2543', '#5A3A5E', '#E49A63'], glow: '#F6B979', far: '#46385A', mid: '#2E2A48', near: '#1B1D35', win: .9},
    night: {sky: ['#0A1120', '#15213A', '#26365A'], glow: '#E8D7A8', far: '#1D2943', mid: '#141E35', near: '#0D1527', win: 1}
  };
  const poplar = (x, y, h, c) => `<g fill="${c}"><rect x="${x - 1.5}" y="${y - h * .18}" width="3" height="${h * .2}"/><path d="M${x} ${y - h}C${x + h * .13} ${y - h * .72} ${x + h * .12} ${y - h * .3} ${x} ${y - h * .14}C${x - h * .12} ${y - h * .3} ${x - h * .13} ${y - h * .72} ${x} ${y - h}Z"/></g>`;
  function castle(x, y, c, win, gold) {
    // a small generic hilltop castle: keep, two towers with pointed roofs, a flag; windows glow gold after sunset
    const w = (wx, wy) => `<rect x="${wx}" y="${wy}" width="5" height="8" rx="2.5" fill="#F6D98F" opacity="${win}"/>`;
    const cren = (x0, y0, n) => Array.from({length: n}, (_, i) => `<rect x="${x0 + i * 10}" y="${y0 - 6}" width="6" height="6"/>`).join('');
    return `<g fill="${c}">
      <rect x="${x - 34}" y="${y - 44}" width="68" height="44"/>${cren(x - 34, y - 44, 7)}
      <rect x="${x - 56}" y="${y - 62}" width="22" height="62"/><path d="M${x - 59} ${y - 62}L${x - 45} ${y - 92}L${x - 31} ${y - 62}Z"/>
      <rect x="${x + 34}" y="${y - 70}" width="22" height="70"/><path d="M${x + 31} ${y - 70}L${x + 45} ${y - 104}L${x + 59} ${y - 70}Z"/>
      <rect x="${x - 10}" y="${y - 66}" width="20" height="22"/><path d="M${x - 13} ${y - 66}L${x} ${y - 86}L${x + 13} ${y - 66}Z"/>
      <path d="M${x - 8} ${y}V${y - 14}A8 8 0 0 1 ${x + 8} ${y - 14}V${y}Z" fill="#000" opacity=".25"/></g>
      <line x1="${x + 45}" y1="${y - 104}" x2="${x + 45}" y2="${y - 120}" stroke="${c}" stroke-width="2"/><path d="M${x + 45} ${y - 120}l14 4l-14 4Z" fill="${gold}"/>
      ${win ? w(x - 48, y - 50) + w(x + 42, y - 58) + w(x - 20, y - 32) + w(x + 14, y - 32) + w(x - 3, y - 58) : ''}`;
  }
  // skylines (city towers with lit windows)
  function skyline(c, win) {
    const T = [[560, 60, 70], [628, 44, 110], [676, 56, 84], [736, 38, 150], [778, 64, 96], [846, 48, 128], [898, 70, 74], [972, 42, 168], [1018, 56, 102], [1078, 46, 136], [1128, 62, 88]];
    let g = '', w = '';
    T.forEach(([x, wd, h], i) => {
      const top = 246 - h;
      g += `<rect x="${x}" y="${top}" width="${wd}" height="${h}"/>`;
      if (i === 3) g += `<path d="M${x + wd / 2 - 2} ${top - 34}h4v34h-4Z"/><path d="M${x} ${top}L${x + wd / 2} ${top - 18}L${x + wd} ${top}Z"/>`;
      if (i === 7) g += `<path d="M${x + 6} ${top}h${wd - 12}v-12h-${wd - 12}Z"/><path d="M${x + wd / 2 - 1.5} ${top - 40}h3v28h-3Z"/>`;
      if (win) for (let yy = top + 12; yy < 236; yy += 16) for (let xx = x + 7; xx < x + wd - 8; xx += 12) if ((xx * 7 + yy * 3 + i) % 5 < 2) w += `<rect x="${xx}" y="${yy}" width="5" height="7" fill="#F6D98F" opacity="${win * .85}"/>`;
    });
    return `<g fill="${c}">${g}</g>${w}`;
  }
  // a classic sailing yacht
  const yacht = (x, y, c, gold) => `<g fill="${c}"><path d="M${x - 70} ${y - 6}H${x + 78}L${x + 60} ${y + 10}H${x - 56}Z"/><path d="M${x - 4} ${y - 10}V${y - 130}L${x + 56} ${y - 12}Z"/><path d="M${x - 10} ${y - 12}V${y - 104}L${x - 58} ${y - 14}Z" opacity=".85"/></g>
      <line x1="${x - 4}" y1="${y - 132}" x2="${x - 4}" y2="${y - 4}" stroke="${c}" stroke-width="3"/><path d="M${x - 4} ${y - 140}l16 4l-16 4Z" fill="${gold}"/>`;
  // a manor house with columns at the end of a tree-lined lane
  function manor(x, y, c, win, gold) {
    const cols = Array.from({length: 6}, (_, i) => `<rect x="${x - 50 + i * 20}" y="${y - 44}" width="6" height="44"/>`).join('');
    const ww = (wx, wy) => `<rect x="${wx}" y="${wy}" width="8" height="12" fill="#F6D98F" opacity="${win}"/>`;
    return `<g fill="${c}"><rect x="${x - 150}" y="${y - 58}" width="300" height="58"/><path d="M${x - 160} ${y - 58}H${x + 160}L${x + 150} ${y - 66}H${x - 150}Z"/>
      <path d="M${x - 64} ${y - 50}L${x} ${y - 92}L${x + 64} ${y - 50}Z"/><rect x="${x - 60}" y="${y - 50}" width="120" height="6"/>${cols}
      <rect x="${x - 16}" y="${y - 112}" width="32" height="22"/><path d="M${x - 20} ${y - 112}Q${x} ${y - 140} ${x + 20} ${y - 112}Z"/></g>
      <line x1="${x}" y1="${y - 136}" x2="${x}" y2="${y - 152}" stroke="${c}" stroke-width="2"/><path d="M${x} ${y - 152}l14 4l-14 4Z" fill="${gold}"/>
      ${win ? [-136, -112, 88, 112, -136 + 24 * 1].map((dx) => ww(x + dx, y - 44)).join('') + ww(x - 100, y - 44) + ww(x + 130, y - 44) : ''}`;
  }
  // poplars lining a lane up to the manor
  const lane = (c) => [[700, 262, 60], [748, 256, 52], [790, 250, 44], [1100, 262, 60], [1052, 256, 52], [1010, 250, 44], [200, 262, 44]].map(([x, y, h]) => poplar(x, y, h, c)).join('');
  // calm water with the sun/moon's reflection in gold strokes, a shore line, a yacht
  function lake(c, ph, sun, G) {
    const ref = Array.from({length: 8}, (_, i) => { const w = 80 - i * 8; return `<rect class="tdb-ripple" style="animation-delay:${i * .6}s" x="${sun[0] - w / 2 + (i % 2 ? 8 : -6)}" y="${212 + i * 7}" width="${w}" height="2.2" rx="1.1" fill="${G}" opacity="${ph === 'day' ? .6 : .75}"/>`; }).join('');
    const lines = [[120, 222, 180], [420, 236, 140], [560, 214, 110], [300, 250, 200], [880, 244, 150], [640, 258, 120]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="1.4" fill="#F6EEDC" opacity=".18"/>`).join('');
    return `<path fill="${c.mid}" d="M0 200 Q200 188 420 198 T860 194 T1200 198 V206 H0Z"/><path fill="none" stroke="${G}" stroke-opacity=".45" stroke-width="1.6" d="M0 200 Q200 188 420 198 T860 194 T1200 198"/>
      <rect y="205" width="1200" height="95" fill="${c.near}"/>${lines}${ref}<g transform="translate(820 230) scale(.62)">${yacht(0, 0, c.mid, G)}</g>`;
  }
  // a whole kingdom: palace with many spires on a hill, curtain wall with round towers and banners, village below, road to the gate
  function kingdom(c, win, G) {
    const lit = (x, y, w = 4, h = 7) => win ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#F6D98F" opacity="${win}"/>` : '';
    const flag = (x, y, big) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y - (big ? 22 : 14)}" stroke="${c.mid}" stroke-width="1.6"/><path d="M${x} ${y - (big ? 22 : 14)}l${big ? 16 : 10} ${big ? 4 : 3}l-${big ? 16 : 10} ${big ? 4 : 3}Z" fill="${G}"/>`;
    // tower: body from y0 down to y1, cone roof, flag
    const tower = (x, w, top, bot, roof) => `<rect x="${x - w / 2}" y="${top}" width="${w}" height="${bot - top}" rx="2"/>${roofS(x, w, top, roof)}`;
    const crenels = (x0, x1, y) => { let r = ''; for (let x = x0; x < x1 - 4; x += 9) r += `<rect x="${x}" y="${y - 5}" width="5" height="6" rx="2"/>`; return r; };
    // a soft rounded roof: bell-shaped curve with a little ball on top instead of a needle point
    const roofS = (x, w, top, roof) => { const h = roof * .72, a = w / 2 + 3; return `<path d="M${x - a} ${top}C${x - a} ${top - h * .45} ${x - 2} ${top - h * .6} ${x} ${top - h}C${x + 2} ${top - h * .6} ${x + a} ${top - h * .45} ${x + a} ${top}Z"/><circle cx="${x}" cy="${top - h - 2}" r="2.4"/>`; };
    // the palace
    const P = [[860, 26, 62, 214, 46, 1], [812, 20, 92, 214, 34], [908, 20, 92, 214, 34], [778, 16, 122, 214, 26], [942, 16, 122, 214, 26], [836, 12, 104, 150, 20], [884, 12, 104, 150, 20]];
    let palace = `<rect x="770" y="150" width="180" height="64"/>${crenels(770, 950, 150)}<rect x="820" y="124" width="80" height="30"/>${crenels(820, 900, 124)}`;
    P.forEach(([x, w, t, b, r]) => { palace += tower(x, w, t, b, r); });
    const flags = P.map(([x, w, t, b, r, big]) => flag(x, t - r * .72 - 4, big)).join('');
    const pw = win ? [[856, 80], [856, 100], [808, 110], [904, 110], [774, 140], [938, 140], [790, 170], [810, 170], [850, 170], [866, 170], [906, 170], [926, 170], [830, 136], [886, 136]].map(([x, y]) => lit(x, y)).join('') : '';
    // the wall around the hill
    const WT = [[690, 186], [760, 176], [960, 176], [1030, 186], [1100, 198]];
    let wall = `<path d="M670 230 L670 198 Q860 176 1120 206 L1120 236Z"/>`;
    for (let x = 676; x < 1114; x += 10) { const y = 198 - Math.sin((x - 670) / 450 * Math.PI) * 14 + (x > 1000 ? (x - 1000) * .06 : 0); wall += `<rect x="${x}" y="${y - 5}" width="5" height="6" rx="2"/>`; }
    WT.forEach(([x, t]) => { wall += `<rect x="${x - 9}" y="${t}" width="18" height="${236 - t}" rx="2"/>${roofS(x, 18, t, 22)}`; });
    const wflags = WT.map(([x, t]) => flag(x, t - 20)).join('');
    const gate = `<path d="M852 236V218A8 8 0 0 1 868 218V236Z" fill="#000" opacity=".3"/>${win ? `<path d="M852 236V218A8 8 0 0 1 868 218V236Z" fill="#F6D98F" opacity="${win * .45}"/>` : ''}`;
    // village rooftops below the wall
    const H = [[560, 250, 26], [594, 254, 22], [626, 248, 30], [664, 256, 24], [700, 252, 28], [1000, 254, 24], [1034, 250, 30], [1070, 256, 22], [1104, 250, 28], [1140, 254, 26], [1176, 250, 24]];
    let vil = '', vw = '';
    H.forEach(([x, y, w], i) => { vil += `<rect x="${x - w / 2}" y="${y - 14}" width="${w}" height="22" rx="2"/><path d="M${x - w / 2 - 4} ${y - 13}Q${x - w / 4} ${y - 14 - w * .42} ${x} ${y - 14 - w * .42}Q${x + w / 4} ${y - 14 - w * .42} ${x + w / 2 + 4} ${y - 13}Z"/>`; if (i % 2 === 0 || win > .8) vw += lit(x - 3, y - 8, 5, 6); });
    const road = `<path d="M860 236 C850 252 880 262 840 276 S780 296 760 300" fill="none" stroke="${G}" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>`;
    return `<path fill="${c.mid}" d="M600 300 L600 236 Q700 212 860 206 Q1020 210 1200 234 V300Z"/><path fill="none" stroke="${G}" stroke-opacity=".4" stroke-width="1.6" d="M600 236 Q700 212 860 206 Q1020 210 1200 234"/>
      <g transform="translate(860 236) scale(.84) translate(-860 -222)"><g fill="${c.mid}">${palace}${wall}</g>${flags}${wflags}${pw}${gate}</g>${road}<g fill="${c.near}">${vil}</g>${vw}`;
  }
  const MARK = ['kingdom', 'castle', 'skyline', 'lake', 'peaks', 'manor'];
  function sceneBank(ph, mk) {
    const c = BANK[ph], G = '#E8C987';
    const sun = {dawn: [1040, 150, 38], day: [1100, 66, 30], dusk: [700, 154, 40], night: [1060, 66, 26]}[ph];
    const orb = ph === 'night'
      ? `<mask id="tdb-moon"><rect width="1200" height="300" fill="#fff"/><circle cx="${sun[0] + 12}" cy="${sun[1] - 7}" r="${sun[2] - 3}" fill="#000"/></mask><circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" fill="url(#tdb-au)" mask="url(#tdb-moon)"/>`
      : `<circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" fill="url(#tdb-au)"/>`;
    const glow = `<circle class="tdb-glow" cx="${sun[0]}" cy="${sun[1]}" r="${sun[2] * (ph === 'day' ? 4 : ph === 'night' ? 4.5 : 7)}" fill="url(#tdb-glow)"/>`;
    const starN = ph === 'night' ? 1 : ph === 'day' ? 0 : .45;
    const stars = starN ? [[620, 40], [700, 88], [780, 34], [850, 120], [1040, 44], [1110, 96], [1160, 30], [560, 96], [990, 128], [470, 52], [1080, 150], [400, 30], [660, 140], [1180, 140]]
      .map(([x, y], i) => `<circle class="tdb-star" style="animation-delay:${(i * 0.7) % 5}s" cx="${x}" cy="${y}" r="${i % 3 ? 1.3 : 2}" fill="#F6E6BC" opacity="${starN * (i % 2 ? .6 : .95)}"/>`).join('') : '';
    const wisps = ph === 'night' ? '' : `<g class="td-clouds" fill="${ph === 'day' ? '#FFFFFF' : '#FFE3C4'}" opacity="${ph === 'day' ? .32 : .22}" filter="url(#tdb-soft)"><ellipse cx="660" cy="76" rx="120" ry="10"/><ellipse cx="700" cy="64" rx="60" ry="9"/><ellipse cx="900" cy="112" rx="90" ry="7"/><ellipse cx="470" cy="54" rx="70" ry="6"/></g>`;
    const hill = (d, f) => `<path fill="${f}" d="${d}"/><path fill="none" stroke="${G}" stroke-opacity="${ph === 'day' ? .55 : .45}" stroke-width="1.6" d="${d.replace(/ V300 H0Z$/, '')}"/>`;
    const trees = [[640, 252, 54], [662, 256, 42], [1120, 246, 60], [1142, 250, 46], [1160, 252, 52], [210, 262, 44]].map(([x, y, h]) => poplar(x, y, h, c.near)).join('');
    return `<svg viewBox="0 0 1200 300" preserveAspectRatio="xMaxYMid slice" focusable="false">
      <defs><linearGradient id="tdb-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky[0]}"/><stop offset=".38" stop-color="${c.sky[1]}"/><stop offset=".68" stop-color="${c.sky[2]}"/></linearGradient>
        <filter id="tdb-haze" x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="1.4"/></filter>
        <filter id="tdb-soft" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="6"/></filter>
        <linearGradient id="tdb-au" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF0C4"/><stop offset=".5" stop-color="#E8C46E"/><stop offset="1" stop-color="#B8893A"/></linearGradient>
        <radialGradient id="tdb-glow"><stop offset="0" stop-color="${c.glow}" stop-opacity=".55"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient></defs>
      <rect width="1200" height="300" fill="url(#tdb-sky)"/>${stars}${glow}${orb}${wisps}
      <g filter="url(#tdb-haze)">${hill(mk === 'peaks' || mk === 'castle' ? 'M0 214 L140 168 L250 196 L380 150 L500 190 L620 160 L740 198 L860 148 L990 186 L1100 158 L1200 192 V300 H0Z' : 'M0 212 C70 186 150 168 240 184 S390 146 500 172 S650 150 750 182 S890 142 1000 170 S1130 152 1200 180 V300 H0Z', c.far)}</g>
      ${mk === 'castle' ? castle(880, 214, c.mid, c.win, G) : ''}
      ${mk === 'peaks' ? hill('M300 232 L470 128 L560 176 L700 84 L800 150 L900 104 L1040 172 L1140 120 L1200 150 V300 H300Z', c.mid)
        + `<path fill="#F6EEDC" opacity="${ph === 'night' ? .25 : .5}" d="M700 84 L676 112 L690 108 L702 118 L716 106 L726 112Z M900 104 L882 124 L896 120 L906 128 L918 122Z M470 128 L452 148 L466 144 L476 152 L488 146Z"/>` : ''}
      ${mk === 'skyline' ? skyline(c.mid, Math.max(c.win, .35)) : ''}
            ${mk === 'lake' ? lake(c, ph, sun, G) : hill('M0 246 Q170 208 340 236 T680 230 T1000 222 T1200 230 V300 H0Z', c.mid) + (mk === 'manor' ? manor(900, 232, c.mid, c.win, G) + lane(c.near) : mk === 'kingdom' ? kingdom(c, c.win, G) : trees)
        + hill('M0 278 Q240 250 480 272 T940 264 T1200 270 V300 H0Z', c.near)}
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
    const want = (location.hash.match(/[?&]ph=(dawn|day|dusk|night)/) || [])[1]; // #today?ph=night shows another time of day (for checking)
    const ph = want || phaseOf(new Date().getHours()), art = $('td-art'), box = $('td-hero');
    const mkW = (location.hash.match(/[?&]mk=(\w+)/) || [])[1];
    const mk = MARK.includes(mkW) ? mkW : 'kingdom'; // owner chose Kingdom (Dec 22 2026); #today?mk=… previews the others
    const bank = document.documentElement.classList.contains('gl-bank'), key = ph + (bank ? '-bank-' + mk : '');
    if (art && art.dataset.ph !== key) { art.innerHTML = bank ? sceneBank(ph, mk) : scene(ph); art.dataset.ph = key; }
    if (box) box.dataset.ph = ph;
    // the day and date are the big line; the greeting is the small line above it (asked for Dec 21 2026)
    $('td-hello').textContent = fmt(today(), {weekday: 'long', month: 'long', day: 'numeric'});
    $('td-date').textContent = hello();
    const sub = $('td-sub'); if (sub) sub.innerHTML = subLine();
  }

  // ---- boxes: 3 columns on a computer, 2 on a tablet, 1 on a phone ----
  const wide3 = window.matchMedia('(min-width: 1100px)'), wide2 = window.matchMedia('(min-width: 900px)');
  const cols = () => wide3.matches ? 3 : wide2.matches ? 2 : 1;

  // ---- moving and stretching boxes (Dec 2026): the board in js/mover.js does it; Today only says which boxes there are ----
  // Layouts are saved per number of columns (3, 2, 1) in localStorage key lk.layout.v1 (grid.today).
  const NAMES = {'td-daily': 'Daily list', 'td-remind': 'Reminders', 'td-workout': 'Workout', 'td-plan': 'Today’s plan', 'td-water': 'Water', 'td-money': 'Money', 'td-journal': 'How’s today', 'td-notes': 'Recent notes', 'td-trackers': 'Trackers', 'td-moves': 'Steps & miles'};
  // the Daily list (same list as Habits, drawn by routine.js) is long, so by default it has the first column to itself
  const DEF = {3: [['td-daily'], ['td-remind', 'td-workout', 'td-plan'], ['td-water', 'td-moves', 'td-trackers', 'td-money', 'td-journal', 'td-notes']],
    2: [['td-daily'], ['td-remind', 'td-workout', 'td-plan', 'td-water', 'td-moves', 'td-trackers', 'td-money', 'td-journal', 'td-notes']],
    1: [['td-daily', 'td-remind', 'td-workout', 'td-plan', 'td-water', 'td-moves', 'td-trackers', 'td-money', 'td-journal', 'td-notes']]};
  const LAY = LK.mover.store;
  // columns → board layout {order, box: {id: {x, w}}}
  const fromCols = (C) => { const order = [], box = {}; C.forEach((c, x) => c.forEach((id) => { order.push(id); box[id] = {x, w: 1}; })); return {order, box}; };
  // a layout saved before boxes could stretch (a list of columns) is carried over
  function defaults(n) {
    const old = LAY.S.today && LAY.S.today[n];
    if (Array.isArray(old) && old.length === n) { const L = fromCols(old.map((c) => (Array.isArray(c) ? c.filter((id) => NAMES[id]) : []))); if (!L.order.includes('td-daily')) { L.order.unshift('td-daily'); L.box['td-daily'] = {x: 0, w: 1}; } return L; }
    return fromCols(DEF[n]);
  }
  let BD = null, rmT = 0; // the board; the Reminders tick timer

  function render() {
    const page = $('today-page'); if (!LK.live(page) || LK.mover.busy()) return;
    LK.keep(page, () => {
      hero();
      const g = $('td-grid');
      // the Daily list box is kept as the same element between redraws (routine.js draws into it)
      let daily = $('rt-today');
      if (!daily) { daily = document.createElement('section'); daily.className = 'fx-card rt-box rt-today'; daily.id = 'rt-today'; daily.setAttribute('aria-labelledby', 'rtt-h'); }
      const H = {'td-daily': '<div data-slot="daily"></div>', 'td-remind': remind(), 'td-workout': workout(), 'td-plan': plan(), 'td-water': water(), 'td-money': moneyCard(), 'td-journal': journal(), 'td-notes': notes(), 'td-trackers': trackers(), 'td-moves': moves()};
      // each box is drawn into its own wrapper, wherever it is: a box can be moved to another tab (Dec 22 2026)
      Object.keys(NAMES).forEach((id) => {
        let w = document.querySelector(`.mv-box[data-mv="${id}"]`);
        if (!w) { w = document.createElement('div'); w.className = 'mv-box'; w.dataset.mv = id; w.dataset.home = 'today-page'; g.appendChild(w); }
        if (id === 'td-daily') { if (daily.parentElement !== w) { w.innerHTML = ''; w.appendChild(daily); } }
        else w.innerHTML = H[id] || '';
      });
      daily.inert = false;
      LK.mover.refreshHome('today');
      const wb = document.querySelector('.mv-box[data-mv="td-water"]'); if (wb) LK.glassFill(wb);
    });
    if (LK.routine) LK.routine.renderToday();
  }

  function renderWater() {
    const page = $('today-page'), box = document.querySelector('.mv-box[data-mv="td-water"]');
    if (!LK.live(page) || !box || LK.mover.busy()) return;
    LK.keep(box, () => { box.innerHTML = water(); const B = LK.mover.boardHolding(box); if (B) B.refresh(); LK.glassFill(box); });
  }
  // redraw just the Steps & miles box and the Health box (it shows steps too), so the other boxes don't flash
  function renderMoves() {
    if (!LK.live($('today-page')) || LK.mover.busy()) return;
    [['td-moves', moves]].forEach(([id, fn]) => { const box = document.querySelector(`.mv-box[data-mv="${id}"]`); if (box) LK.keep(box, () => { box.innerHTML = fn(); const B = LK.mover.boardHolding(box); if (B) B.refresh(); }); });
  }
  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (BD && BD.moving) return;
    if (a === 'td-steps') { const H = LK.health, d = today(); H.set(d, 'steps', Math.max(0, Math.round((H.day(d).steps || 0) + +b.dataset.n)) || null); renderMoves(); return; }
    if (a === 'td-mi') { LK.routine.setMiles(today(), LK.routine.miles() + +b.dataset.n); renderMoves(); return; }
    // water only redraws the Water box (a full redraw made every box flash, Dec 21 2026); reset/undo redraw it through lk:water
    if (a === 'water') { LK.camp.addWater(+b.dataset.oz); renderWater(); }
    else if (a === 'water-reset') { LK.camp.resetWater(); const u = document.querySelector('#td-water [data-act="water-undo"]'); if (u) u.focus(); }
    else if (a === 'water-undo') { LK.camp.undoReset(); const r = document.querySelector('#td-water [data-act="water-reset"]'); if (r) r.focus(); }
    else if (a === 'mood') { LK.goals.setMood(+b.dataset.m); render(); }
    else if (a === 'paste') { LK.health.paste().then(render); }
    else if (a === 'note') { LK.notes.open(b.dataset.id); }
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.rm) { // ticked in Reminders: mark it done in its own tab, then let the row go after a moment
      const id = t.dataset.id, on = t.checked, k = t.dataset.rm;
      if (k === 'task') LK.planner.toggle(id, on); else if (k === 'wk') LK.work.toggle(id, on); else if (k === 'sp') LK.supps.toggle(id, on); else if (k === 'bill') LK.money.pay(id, on); else if (k === 'fx' && LK.forge.log) LK.forge.log(on);
      const li = t.closest('.rm-row'); if (li) li.classList.toggle('on', on);
      clearTimeout(rmT); rmT = setTimeout(render, 700); return;
    }
    if (t.id === 'td-steps-in') { const v = parseFloat(t.value); LK.health.set(today(), 'steps', isFinite(v) && v > 0 ? Math.round(v) : null); renderMoves(); return; }
    if (t.id === 'td-mi-in') { const v = parseFloat(t.value); LK.routine.setMiles(today(), isFinite(v) ? v : 0); renderMoves(); return; }
    if (t.dataset.trk) { LK.supps.toggle(t.dataset.trk, t.checked); render(); return; }
    if (t.dataset.task) { LK.planner.toggle(t.dataset.task, t.checked); render(); } }
  function onSubmit(e) {
    if (e.target.id !== 'td-task-form') return; e.preventDefault();
    const text = e.target.text.value.trim(); if (!text) return;
    LK.planner.addTask(text); render(); const i = document.querySelector('#td-task-form input'); if (i) i.focus();
  }
  LK.todayRefresh = render;
  function start() {
    BD = LK.mover.board({key: 'today', el: $('td-grid'), tools: $('td-tools'), page: $('today-page'), names: NAMES, gap: 14, cols, defaults, onReset: render});
    const p = $('today-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('change', onChange); p.addEventListener('submit', onSubmit);
    LK.onPage('today', render);
    window.addEventListener('lk:water', renderWater);
    wide3.addEventListener('change', render); wide2.addEventListener('change', render);
    // a new day, or numbers changed in another app tab: refresh when the app comes back
    document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
