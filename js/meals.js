/*
 * meals.js — "The Cauldron" page: food log, meal prep batches, grocery list and a food library.
 * Everything is kept in this browser's localStorage under KEY (separate from the daily log).
 * "Copy totals to Log a day" writes the day's calories and macros into the main dashboard's log.
 * Backups from the console: lighterKnight.exportMeals() / lighterKnight.importMeals(text)
 */
(function () {
  const KEY = 'lighter-knight.meals.v1';
  const NUT = ['cal', 'p', 'c', 'f', 'fib'];
  const LBL = {cal: 'Calories', p: 'Protein', c: 'Carbs', f: 'Fat', fib: 'Fiber'};
  const UNIT = {cal: '', p: ' g', c: ' g', f: ' g', fib: ' g'};
  const TARGET = {cal: 2200, p: 180, c: 210, f: 65, fib: 35};
  const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snacks']];

  // Starter foods: typical label values per serving (editable). [id, name, serving, cal, protein, carbs, fat, fiber]
  const STARTER = [
    ['f-chicken', 'Chicken breast, cooked', '4 oz', 187, 35, 0, 4, 0],
    ['f-turkey', 'Ground turkey 93/7, raw', '4 oz', 170, 21, 0, 9, 0],
    ['f-beef', 'Lean ground beef 93/7, raw', '4 oz', 172, 24, 0, 8, 0],
    ['f-salmon', 'Salmon, raw', '4 oz', 234, 23, 0, 15, 0],
    ['f-egg', 'Egg, large', '1 egg', 72, 6, 0, 5, 0],
    ['f-whites', 'Egg whites', '1 cup', 126, 26, 2, 0, 0],
    ['f-yogurt', 'Greek yogurt, nonfat plain', '170 g cup', 90, 18, 5, 0, 0],
    ['f-cottage', 'Cottage cheese, low-fat', '1 cup', 163, 28, 6, 2, 0],
    ['f-whey', 'Whey protein', '1 scoop', 120, 24, 3, 2, 0],
    ['f-milk', 'Milk, 2%', '1 cup', 122, 8, 12, 5, 0],
    ['f-cheddar', 'Cheddar cheese', '1 oz', 114, 7, 0, 9, 0],
    ['f-rice', 'White rice, cooked', '1 cup', 205, 4, 45, 0, 1],
    ['f-brown', 'Brown rice, cooked', '1 cup', 216, 5, 45, 2, 4],
    ['f-quinoa', 'Quinoa, cooked', '1 cup', 222, 8, 39, 4, 5],
    ['f-oats', 'Rolled oats, dry', '1/2 cup', 150, 5, 27, 3, 4],
    ['f-sweetpot', 'Sweet potato, baked', '150 g', 135, 3, 31, 0, 5],
    ['f-bread', 'Whole wheat bread', '1 slice', 80, 4, 14, 1, 2],
    ['f-tortilla', 'Whole wheat tortilla', '1 (8 in)', 130, 4, 22, 3, 3],
    ['f-beans', 'Black beans, canned, drained', '1/2 cup', 109, 7, 20, 0, 8],
    ['f-broccoli', 'Broccoli, cooked', '1 cup', 55, 4, 11, 1, 5],
    ['f-greenbeans', 'Green beans, cooked', '1 cup', 44, 2, 10, 0, 4],
    ['f-spinach', 'Spinach, raw', '2 cups', 14, 2, 2, 0, 1],
    ['f-salsa', 'Salsa', '2 tbsp', 10, 0, 2, 0, 0],
    ['f-banana', 'Banana, medium', '1 banana', 105, 1, 27, 0, 3],
    ['f-apple', 'Apple, medium', '1 apple', 95, 0, 25, 0, 4],
    ['f-blueberry', 'Blueberries', '1/2 cup', 42, 1, 11, 0, 2],
    ['f-avocado', 'Avocado', '1/2 avocado', 120, 2, 6, 11, 5],
    ['f-oil', 'Olive oil', '1 tbsp', 120, 0, 0, 14, 0],
    ['f-pb', 'Peanut butter', '2 tbsp', 190, 7, 8, 16, 2],
    ['f-almonds', 'Almonds', '1 oz', 164, 6, 6, 14, 4]
  ].map(([id, name, serving, cal, p, c, f, fib]) => ({id, name, serving, cal, p, c, f, fib}));

  // Quick-start batch recipes: [name, portions, [[foodId, servings for the whole batch], ...]]
  const TEMPLATES = [
    ['Chicken, rice & broccoli', 5, [['f-chicken', 5], ['f-rice', 5], ['f-broccoli', 5], ['f-oil', 1]]],
    ['Turkey taco bowls', 4, [['f-turkey', 6], ['f-brown', 3], ['f-beans', 2], ['f-salsa', 4], ['f-cheddar', 2]]],
    ['Protein overnight oats', 5, [['f-oats', 5], ['f-yogurt', 5], ['f-whey', 3], ['f-milk', 2.5], ['f-blueberry', 5]]]
  ];

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const fmt = (v) => Math.round(v).toLocaleString('en-US');
  const fmt1 = (v) => { const r = Math.round(v * 10) / 10; return (Math.abs(r - Math.round(r)) < 1e-9 ? Math.round(r) : r).toLocaleString('en-US'); };
  const pad = (x) => String(x).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const shift = (day, n) => { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const longDate = (day) => new Date(day + 'T12:00:00').toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'});
  const shortDate = (day) => new Date(day + 'T12:00:00').toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
  const snap = (food, qty) => ({foodId: food.id, name: food.name, serving: food.serving, cal: food.cal, p: food.p, c: food.c, f: food.f, fib: food.fib, qty});

  // ---- state ----
  function fresh() { return {foods: STARTER.map((f) => Object.assign({}, f)), batches: [], log: {}, grocery: {checked: {}, extras: []}}; }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const s = JSON.parse(raw); const d = fresh(); return {foods: s.foods || d.foods, batches: s.batches || [], log: s.log || {}, grocery: Object.assign(d.grocery, s.grocery || {})}; }
    } catch (e) {}
    return fresh();
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  let day = today();
  let ov = null; // open dialog state
  const food = (id) => S.foods.find((f) => f.id === id);
  const batch = (id) => S.batches.find((b) => b.id === id);
  const items = () => S.log[day] || [];
  const sum = (list) => { const t = {cal: 0, p: 0, c: 0, f: 0, fib: 0}; list.forEach((i) => NUT.forEach((k) => { t[k] += num(i[k]) * num(i.qty); })); return t; };
  const perPortion = (b) => { const t = sum(b.ings); NUT.forEach((k) => { t[k] /= Math.max(1, b.portions); }); return t; };
  const macroLine = (t) => `${fmt(t.cal)} cal · P ${fmt1(t.p)} · C ${fmt1(t.c)} · F ${fmt1(t.f)} · fiber ${fmt1(t.fib)}`;
  const $ = (id) => document.getElementById(id);

  // ---- rendering ----
  function renderTotals() {
    const t = sum(items());
    const L = window.dash ? dash.data('log') : null;
    const row = L && L.status === 'ok' ? L.data.find((r) => r.date === day) : null;
    const inLog = row && items().length && Math.round(t.cal) === +row.calories_eaten && Math.round(t.p) === +row.protein_g;
    const bar = (k) => {
      const v = t[k], tg = TARGET[k], max = tg * 1.3, left = tg - v;
      return `<div class="hd-barrow"><span>${LBL[k]}</span><div class="hd-bar"><div class="f" style="width:${Math.min(100, v / max * 100)}%"></div><div class="tk" style="left:${100 / 1.3}%"></div></div>
        <b>${fmt(v)}${UNIT[k]} <small class="mp-left ${left < 0 ? 'hd-bad' : ''}">${left >= 0 ? fmt(left) + ' left' : fmt(-left) + ' over'}</small></b></div>`;
    };
    $('mp-totals').innerHTML = `
      <div class="mp-sec-h"><div><h2 class="hd-h">The day's rations</h2><p class="hd-sub">${esc(longDate(day))}</p></div>
        <div class="hd-big">${fmt(t.cal)}<small>of 2,200 cal</small></div></div>
      <div class="hd-bars">${NUT.map(bar).join('')}</div>
      <div class="hd-actions"><button type="button" class="hd-btn" data-act="sync">Copy totals to Log a day</button>
        <span class="hd-msg ok" id="mp-sync-msg" role="status">${inLog ? 'These totals are in your log for this day.' : ''}</span></div>`;
  }

  function itemRow(i) {
    const amt = i.src === 'batch' ? `${fmt1(i.qty)} portion${i.qty === 1 ? '' : 's'}` : `${fmt1(i.qty)} × ${esc(i.serving)}`;
    return `<li><div><b>${esc(i.name)}</b><small>${amt} · ${fmt(i.cal * i.qty)} cal · P ${fmt1(i.p * i.qty)} · C ${fmt1(i.c * i.qty)} · F ${fmt1(i.f * i.qty)}</small></div>
      <button type="button" class="mp-x" data-act="rm-item" data-id="${esc(i.id)}" aria-label="Remove ${esc(i.name)}">×</button></li>`;
  }
  function renderMeals() {
    $('mp-meals').innerHTML = MEALS.map(([k, name]) => {
      const list = items().filter((i) => i.meal === k), t = sum(list);
      return `<section class="hd-card mp-meal">
        <div class="mp-meal-h"><h3 class="hd-h">${name}</h3><span class="mp-sub">${fmt(t.cal)} cal · P ${fmt(t.p)} of 45 g</span></div>
        <ul class="mp-items">${list.length ? list.map(itemRow).join('') : '<li class="mp-empty">Nothing logged yet.</li>'}</ul>
        <button type="button" class="hd-btn ghost mp-add" data-act="add" data-meal="${k}">+ Add food</button></section>`;
    }).join('');
  }

  function renderPrep() {
    const cards = S.batches.map((b) => {
      const pp = perPortion(b), planned = b.status === 'planned';
      return `<article class="mp-batch">
        <div class="mp-batch-h"><h3>${esc(b.name)}</h3><span class="mp-badge ${planned ? 'plan' : 'done'}">${planned ? 'Planned' : 'Prepped ' + esc(shortDate(b.date))}</span></div>
        <div class="mp-portions">${planned ? `<b>${fmt(b.portions)}</b> portions to cook` : `<b>${fmt1(b.left)}</b> of ${fmt(b.portions)} portions left`}</div>
        <div class="mp-macro">${macroLine(pp)} <small>per portion</small></div>
        <details><summary>Ingredients for the whole batch</summary><ul class="mp-ings">${b.ings.map((i) => `<li>${esc(i.name)} <small>${fmt1(i.qty)} × ${esc(i.serving)}</small></li>`).join('')}</ul></details>
        <div class="mp-btns">
          ${planned ? `<button type="button" class="hd-btn" data-act="prepped" data-id="${b.id}">Mark as cooked</button>`
            : `<button type="button" class="hd-btn" data-act="log-batch" data-id="${b.id}" ${b.left > 0 ? '' : 'disabled'}>Log a portion</button>
               <button type="button" class="hd-btn ghost" data-act="replan" data-id="${b.id}">Plan again</button>`}
          <button type="button" class="hd-btn ghost" data-act="edit-batch" data-id="${b.id}">Edit</button>
          <button type="button" class="hd-btn ghost" data-act="del-batch" data-id="${b.id}">Delete</button>
        </div></article>`;
    }).join('');
    $('mp-prep').innerHTML = `
      <div class="mp-sec-h"><div><h2 class="hd-h">Meal prep</h2><p class="hd-sub">Plan a batch, cook it, then log portions as you eat them. Planned batches fill the grocery list.</p></div>
        <button type="button" class="hd-btn" data-act="new-batch">New batch</button></div>
      <div class="mp-templates"><span class="mp-sub">Quick start:</span>${TEMPLATES.map((t, i) => `<button type="button" class="hd-chip" data-act="tpl" data-i="${i}">${esc(t[0])}</button>`).join('')}</div>
      <div class="mp-batches">${cards || '<p class="mp-empty">No batches yet. Start one with New batch, or pick a quick start above.</p>'}</div>`;
  }

  function groceryItems() {
    const m = new Map();
    S.batches.filter((b) => b.status === 'planned').forEach((b) => b.ings.forEach((i) => {
      const k = i.name + '|' + i.serving;
      if (!m.has(k)) m.set(k, {key: k, name: i.name, serving: i.serving, qty: 0});
      m.get(k).qty += num(i.qty);
    }));
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }
  function renderGrocery() {
    const g = groceryItems(), ch = S.grocery.checked;
    const row = (key, label, sub, checked, extra) => `<li><label class="mp-check"><input type="checkbox" data-act="${extra ? 'x-check' : 'g-check'}" data-key="${esc(key)}" ${checked ? 'checked' : ''}><span>${esc(label)}${sub ? ` <small>${sub}</small>` : ''}</span></label>
      ${extra ? `<button type="button" class="mp-x" data-act="x-rm" data-key="${esc(key)}" aria-label="Remove ${esc(label)}">×</button>` : ''}</li>`;
    $('mp-grocery').innerHTML = `
      <h2 class="hd-h">Grocery list</h2><p class="hd-sub">Built from your planned batches. Tick things off as you shop.</p>
      <ul class="mp-checks">${g.map((i) => row(i.key, i.name, `${fmt1(i.qty)} × ${esc(i.serving)}`, ch[i.key], false)).join('')}
        ${S.grocery.extras.map((x) => row(x.id, x.text, '', x.done, true)).join('')}</ul>
      ${!g.length && !S.grocery.extras.length ? '<p class="mp-empty">Nothing on the list. Plan a batch, or add items below.</p>' : ''}
      <form class="mp-inline" id="mp-g-form"><input class="hd-in" id="mp-g-text" maxlength="80" placeholder="Add an item, e.g. coffee" aria-label="Add a grocery item"><button class="hd-btn ghost" type="submit">Add</button></form>
      <div class="hd-actions"><button type="button" class="hd-btn" data-act="g-copy">Copy list</button><button type="button" class="hd-btn ghost" data-act="g-clear">Clear ticked</button><span class="hd-msg ok" id="mp-g-msg" role="status"></span></div>`;
  }

  let foodQ = '', editingFood = null;
  function renderFoods() {
    const f = editingFood ? food(editingFood) || {} : {};
    const field = (id, label, v, type, attrs) => `<label class="hd-field">${label}<input class="hd-in" id="${id}" ${type === 'n' ? 'type="number" inputmode="decimal" step="0.1" min="0"' : 'maxlength="60"'} value="${esc(v ?? '')}" ${attrs || ''}></label>`;
    $('mp-foods').innerHTML = `
      <h2 class="hd-h">My foods</h2><p class="hd-sub">Numbers are per serving. The starter list uses typical label values, so edit them to match what you buy.</p>
      <form class="mp-food-form" id="mp-food-form">
        <div class="mp-ff-wide">${field('mf-name', 'Food', f.name, 't', 'required')}${field('mf-serving', 'Serving', f.serving, 't', 'placeholder="e.g. 4 oz"')}</div>
        <div class="mp-ff-nums">${field('mf-cal', 'Calories', f.cal, 'n')}${field('mf-p', 'Protein', f.p, 'n')}${field('mf-c', 'Carbs', f.c, 'n')}${field('mf-f', 'Fat', f.f, 'n')}${field('mf-fib', 'Fiber', f.fib, 'n')}</div>
        <div class="hd-actions"><button class="hd-btn" type="submit">${editingFood ? 'Save changes' : 'Add food'}</button>${editingFood ? '<button type="button" class="hd-btn ghost" data-act="food-cancel">Cancel</button>' : ''}<span class="hd-msg bad" id="mf-msg" role="alert"></span></div>
      </form>
      <input class="hd-in mp-search" id="mp-food-q" placeholder="Search my foods" aria-label="Search my foods" value="${esc(foodQ)}">
      <ul class="mp-foodlist" id="mp-foodlist">${foodListHTML()}</ul>`;
  }
  function foodListHTML() {
    const q = foodQ.trim().toLowerCase();
    const list = S.foods.filter((f) => !q || f.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) return '<li class="mp-empty">No foods match.</li>';
    return list.map((f) => `<li><div><b>${esc(f.name)}</b><small>${esc(f.serving)} · ${macroLine(f)}</small></div>
      <span class="mp-row-btns"><button type="button" data-act="food-edit" data-id="${f.id}">Edit</button><button type="button" data-act="food-del" data-id="${f.id}">Delete</button></span></li>`).join('');
  }

  // ---- dialogs ----
  function renderOv() {
    const el = $('mp-ov');
    if (!ov) {
      const wasOpen = !el.hidden;
      el.hidden = true; el.innerHTML = '';
      if (wasOpen) { setInert(false); restoreFocus(); }
      return;
    }
    if (el.hidden) { rememberOpener(); setInert(true); }
    el.hidden = false;
    if (ov.kind === 'add') {
      const tabs = [['batch', 'Prepped meals'], ['food', 'My foods'], ['quick', 'Quick add']];
      el.innerHTML = `<div class="hd-card mp-dlg" role="dialog" aria-modal="true" aria-labelledby="mp-dlg-h">
        <div class="mp-dlg-top"><h2 class="hd-h" id="mp-dlg-h">Add food · ${esc(longDate(day))}</h2><button type="button" class="mp-x" data-act="close" aria-label="Close">×</button></div>
        <label class="hd-field">Meal<select class="hd-in" id="mp-ov-meal">${MEALS.map(([k, n]) => `<option value="${k}" ${k === ov.meal ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <div class="hd-chips mp-tabs">${tabs.map(([k, n]) => `<button type="button" class="hd-chip" data-act="ov-tab" data-tab="${k}" aria-pressed="${ov.tab === k}">${n}</button>`).join('')}</div>
        ${ov.tab === 'quick' ? `
          <div class="mp-ff-wide"><label class="hd-field">Food<input class="hd-in" id="mq-name" maxlength="60"></label><label class="hd-field">Serving<input class="hd-in" id="mq-serving" maxlength="40" placeholder="e.g. 1 bowl"></label></div>
          <div class="mp-ff-nums">${NUT.map((k) => `<label class="hd-field">${LBL[k]}<input class="hd-in" id="mq-${k}" type="number" inputmode="decimal" step="0.1" min="0"></label>`).join('')}</div>
          <label class="mp-check"><input type="checkbox" id="mq-keep" checked><span>Also save to My foods</span></label>`
        : `<input class="hd-in mp-search" id="mp-ov-q" placeholder="Search" aria-label="Search" value="${esc(ov.q)}"><div class="mp-pick" id="mp-pick">${pickHTML()}</div>`}
        <div class="mp-dlg-foot"><label class="hd-field">${ov.tab === 'batch' ? 'Portions' : 'Servings'}<input class="hd-in" id="mp-ov-qty" type="number" inputmode="decimal" step="0.25" min="0.25" value="${ov.qty}"></label>
          <button type="button" class="hd-btn" data-act="ov-add">Add</button></div>
        <p class="hd-msg bad" id="mp-ov-msg" role="alert"></p></div>`;
    } else {
      const pp = perPortion({ings: ov.ings, portions: num(ov.portions) || 1});
      const opts = (sel) => S.foods.slice().sort((a, b) => a.name.localeCompare(b.name)).map((f) => `<option value="${f.id}" ${f.id === sel ? 'selected' : ''}>${esc(f.name)} (${esc(f.serving)})</option>`).join('');
      el.innerHTML = `<div class="hd-card mp-dlg" role="dialog" aria-modal="true" aria-labelledby="mp-dlg-h">
        <div class="mp-dlg-top"><h2 class="hd-h" id="mp-dlg-h">${ov.id ? 'Edit batch' : 'New batch'}</h2><button type="button" class="mp-x" data-act="close" aria-label="Close">×</button></div>
        <div class="mp-ff-wide"><label class="hd-field">Name<input class="hd-in" id="mb-name" maxlength="60" value="${esc(ov.name)}" placeholder="e.g. Chicken burrito bowls"></label>
          <label class="hd-field">Portions it makes<input class="hd-in" id="mb-portions" type="number" inputmode="numeric" min="1" max="40" step="1" value="${esc(ov.portions)}"></label></div>
        <h3 class="mp-sub mp-ing-h">Ingredients for the whole batch</h3>
        <ul class="mp-ing-edit">${ov.ings.map((i, n) => `<li><select class="hd-in" data-ing-food="${n}" aria-label="Ingredient ${n + 1}">${food(i.foodId) ? '' : `<option selected>${esc(i.name)} (${esc(i.serving)})</option>`}${opts(i.foodId)}</select>
          <input class="hd-in" type="number" inputmode="decimal" min="0.25" step="0.25" data-ing-qty="${n}" value="${i.qty}" aria-label="Servings of ${esc(i.name)}"><span class="mp-sub">servings</span>
          <button type="button" class="mp-x" data-act="ing-rm" data-n="${n}" aria-label="Remove ${esc(i.name)}">×</button></li>`).join('')}</ul>
        <button type="button" class="hd-btn ghost" data-act="ing-add">+ Ingredient</button>
        <p class="mp-macro" id="mb-preview">${ov.ings.length ? macroLine(pp) + ' <small>per portion</small>' : 'Add ingredients to see macros per portion.'}</p>
        <div class="hd-actions"><button type="button" class="hd-btn" data-act="batch-save">${ov.id ? 'Save changes' : 'Save batch'}</button><span class="hd-msg bad" id="mp-ov-msg" role="alert"></span></div></div>`;
    }
    const first = el.querySelector('#mp-ov-q, #mq-name, #mb-name');
    if (first && ov.focus !== false) first.focus({preventScroll: true});
    ov.focus = false;
  }
  // Keep keyboard and screen readers inside the open dialog, then return focus where the person was.
  let opener = null;
  function rememberOpener() {
    const a = document.activeElement;
    opener = a && a !== document.body ? {el: a, act: a.dataset && a.dataset.act, meal: a.dataset && a.dataset.meal, id: a.dataset && a.dataset.id} : null;
  }
  function restoreFocus() {
    if (!opener) return;
    const o = opener; opener = null;
    setTimeout(() => focusOpener(o), 0); // wait for the page to redraw after an add/save
  }
  function focusOpener(opener) {
    if (ov) return;
    let t = opener.el;
    if (!t.isConnected && opener.act) {
      t = document.querySelector(`#meals-page [data-act="${opener.act}"]` + (opener.meal ? `[data-meal="${opener.meal}"]` : '') + (opener.id ? `[data-id="${opener.id}"]` : ''))
        || document.querySelector(`#meals-page [data-act="${opener.act}"]`);
    }
    if (t && t.isConnected) t.focus({preventScroll: true});
  }
  function setInert(on) {
    const ovEl = $('mp-ov'), page = $('meals-page');
    const others = [...page.children].filter((c) => c !== ovEl && !c.contains(ovEl));
    let n = ovEl.parentElement;
    while (n && n !== page) { [...n.parentElement.children].forEach((c) => { if (c !== n) others.push(c); }); n = n.parentElement; }
    document.querySelectorAll('.hd-nav, .hd-knight').forEach((x) => others.push(x));
    others.forEach((x) => { if (on) x.setAttribute('inert', ''); else x.removeAttribute('inert'); });
  }
  function trapTab(e) {
    if (e.key !== 'Tab' || !ov) return;
    const box = document.querySelector('#mp-ov .mp-dlg');
    if (!box) return;
    const f = [...box.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function pickHTML() {
    const q = ov.q.trim().toLowerCase();
    if (ov.tab === 'batch') {
      const list = S.batches.filter((b) => b.status === 'prepped' && b.left > 0 && (!q || b.name.toLowerCase().includes(q)));
      if (!list.length) return '<p class="mp-empty">No cooked batches with portions left. Prep one in Meal prep below, or add from My foods.</p>';
      return list.map((b) => `<button type="button" class="mp-opt" data-act="pick" data-id="${b.id}" aria-pressed="${ov.sel === b.id}"><b>${esc(b.name)}</b><small>${fmt1(b.left)} left · ${macroLine(perPortion(b))} a portion</small></button>`).join('');
    }
    const list = S.foods.filter((f) => !q || f.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) return '<p class="mp-empty">No foods match. Try Quick add.</p>';
    return list.map((f) => `<button type="button" class="mp-opt" data-act="pick" data-id="${f.id}" aria-pressed="${ov.sel === f.id}"><b>${esc(f.name)}</b><small>${esc(f.serving)} · ${macroLine(f)}</small></button>`).join('');
  }
  const ovMsg = (t) => { const m = $('mp-ov-msg'); if (m) m.textContent = t; };

  function addFromDialog() {
    const meal = $('mp-ov-meal').value, qty = num($('mp-ov-qty').value);
    if (!(qty > 0)) return ovMsg('Enter how many servings.');
    let it;
    if (ov.tab === 'quick') {
      const name = $('mq-name').value.trim();
      const v = {}; NUT.forEach((k) => { v[k] = num($('mq-' + k).value); });
      if (!name) return ovMsg('Give the food a name.');
      if (!(v.cal > 0)) return ovMsg('Enter its calories.');
      const serving = $('mq-serving').value.trim() || '1 serving';
      if ($('mq-keep').checked) { S.foods.push(Object.assign({id: uid(), name, serving}, v)); }
      it = Object.assign({name, serving, src: 'quick'}, v);
    } else if (ov.tab === 'batch') {
      const b = batch(ov.sel);
      if (!b) return ovMsg('Pick a prepped meal.');
      if (qty > b.left + 1e-9) return ovMsg(`Only ${fmt1(b.left)} portion${b.left === 1 ? '' : 's'} left.`);
      b.left = Math.round((b.left - qty) * 100) / 100;
      const pp = perPortion(b);
      it = Object.assign({name: b.name, serving: 'portion', src: 'batch', batchId: b.id}, pp);
    } else {
      const f = food(ov.sel);
      if (!f) return ovMsg('Pick a food.');
      it = {name: f.name, serving: f.serving, src: 'food', cal: f.cal, p: f.p, c: f.c, f: f.f, fib: f.fib};
    }
    Object.assign(it, {id: uid(), meal, qty});
    (S.log[day] = S.log[day] || []).push(it);
    save(); ov = null; renderOv(); renderAll();
  }

  function saveBatch() {
    const name = $('mb-name').value.trim(), portions = Math.round(num($('mb-portions').value));
    if (!name) return ovMsg('Give the batch a name.');
    if (!(portions >= 1)) return ovMsg('Enter how many portions it makes.');
    const ings = ov.ings.filter((i) => num(i.qty) > 0);
    if (!ings.length) return ovMsg('Add at least one ingredient.');
    if (ov.id) {
      const b = batch(ov.id);
      if (b) { b.left = Math.max(0, Math.min(portions, b.left + (portions - b.portions))); Object.assign(b, {name, portions, ings}); }
    } else {
      S.batches.unshift({id: uid(), name, portions, left: portions, status: 'planned', date: day, ings});
    }
    save(); ov = null; renderOv(); renderAll();
  }

  async function sync() {
    const msg = $('mp-sync-msg');
    const t = sum(items());
    if (!items().length) { msg.className = 'hd-msg bad'; msg.textContent = 'Add some food first.'; return; }
    try {
      const L = dash.data('log');
      const prev = L.status === 'ok' ? (L.data.find((r) => r.date === day) || {}) : {};
      const merged = {};
      Object.keys(prev).forEach((k) => { if (k !== 'id') merged[k] = prev[k]; });
      Object.assign(merged, {calories_eaten: Math.round(t.cal), protein_g: Math.round(t.p), carbs_g: Math.round(t.c), fat_g: Math.round(t.f), fiber_g: Math.round(t.fib), date: day});
      const db = await lkUse('db');
      await db.doc(`data/health/days/${day}`).set(merged);
      renderTotals();
      const m2 = $('mp-sync-msg'); m2.className = 'hd-msg ok'; m2.textContent = `Saved to your log for ${shortDate(day)}. Weight, steps and workout were kept.`;
    } catch (e) { msg.className = 'hd-msg bad'; msg.textContent = 'That wasn’t saved. Try again.'; }
  }

  function renderAll() { renderTotals(); renderMeals(); renderPrep(); renderGrocery(); renderFoods(); const d = $('mp-date'); if (d) d.value = day; }

  // ---- events ----
  const armed = new WeakSet();
  const arm = (btn, fn) => {
    if (armed.has(btn)) { fn(); return; }
    armed.add(btn); const was = btn.textContent; btn.textContent = 'Sure?'; btn.classList.add('danger');
    setTimeout(() => { armed.delete(btn); if (btn.isConnected) { btn.textContent = was; btn.classList.remove('danger'); } }, 4000);
  };

  function onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.tagName === 'INPUT') return;
    const a = b.dataset.act, id = b.dataset.id;
    if (a === 'day-prev') { day = shift(day, -1); renderAll(); }
    else if (a === 'day-next') { day = shift(day, 1); renderAll(); }
    else if (a === 'day-today') { day = today(); renderAll(); }
    else if (a === 'sync') sync();
    else if (a === 'add') { ov = {kind: 'add', meal: b.dataset.meal, tab: S.batches.some((x) => x.status === 'prepped' && x.left > 0) ? 'batch' : 'food', q: '', sel: null, qty: 1}; renderOv(); }
    else if (a === 'log-batch') { ov = {kind: 'add', meal: 'lunch', tab: 'batch', q: '', sel: id, qty: 1}; renderOv(); }
    else if (a === 'close') { ov = null; renderOv(); }
    else if (a === 'ov-tab') { ov.tab = b.dataset.tab; ov.sel = null; ov.q = ''; ov.focus = true; renderOv(); }
    else if (a === 'pick') { ov.sel = id; $('mp-pick').querySelectorAll('.mp-opt').forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.id === id))); }
    else if (a === 'ov-add') { ov.meal = $('mp-ov-meal').value; addFromDialog(); }
    else if (a === 'rm-item') {
      const list = items(), i = list.findIndex((x) => x.id === id);
      if (i >= 0) { const it = list[i]; const bb = it.batchId && batch(it.batchId); if (bb) bb.left = Math.min(bb.portions, Math.round((bb.left + num(it.qty)) * 100) / 100); list.splice(i, 1); save(); renderAll(); }
    }
    else if (a === 'new-batch') { ov = {kind: 'batch', id: null, name: '', portions: 5, ings: []}; renderOv(); }
    else if (a === 'tpl') {
      const [name, portions, ings] = TEMPLATES[+b.dataset.i];
      ov = {kind: 'batch', id: null, name, portions, ings: ings.filter(([fid]) => food(fid)).map(([fid, q]) => snap(food(fid), q))}; renderOv();
    }
    else if (a === 'edit-batch') { const x = batch(id); if (x) { ov = {kind: 'batch', id, name: x.name, portions: x.portions, ings: x.ings.map((i) => Object.assign({}, i))}; renderOv(); } }
    else if (a === 'del-batch') arm(b, () => { S.batches = S.batches.filter((x) => x.id !== id); save(); renderAll(); });
    else if (a === 'prepped') { const x = batch(id); if (x) { x.status = 'prepped'; x.date = today(); x.left = x.portions; save(); renderAll(); } }
    else if (a === 'replan') { const x = batch(id); if (x) { x.status = 'planned'; x.left = x.portions; save(); renderAll(); } }
    else if (a === 'ing-add') { const f = S.foods.slice().sort((p, q) => p.name.localeCompare(q.name))[0]; if (f) { ov.ings.push(snap(f, 1)); renderOv(); } }
    else if (a === 'ing-rm') { ov.ings.splice(+b.dataset.n, 1); renderOv(); }
    else if (a === 'batch-save') { ov.name = $('mb-name').value; ov.portions = $('mb-portions').value; saveBatch(); }
    else if (a === 'g-copy') {
      const lines = groceryItems().filter((i) => !S.grocery.checked[i.key]).map((i) => `${i.name} — ${fmt1(i.qty)} × ${i.serving}`)
        .concat(S.grocery.extras.filter((x) => !x.done).map((x) => x.text));
      const m = $('mp-g-msg');
      if (!lines.length) { m.textContent = 'Nothing left to buy.'; return; }
      (navigator.clipboard ? navigator.clipboard.writeText('Grocery list\n' + lines.join('\n')) : Promise.reject())
        .then(() => { m.className = 'hd-msg ok'; m.textContent = 'Copied. Paste it into Notes or a text.'; })
        .catch(() => { m.className = 'hd-msg bad'; m.textContent = 'Copying is blocked here. Select the list and copy it by hand.'; });
    }
    else if (a === 'g-clear') { S.grocery.checked = {}; S.grocery.extras = S.grocery.extras.filter((x) => !x.done); save(); renderGrocery(); }
    else if (a === 'x-rm') { S.grocery.extras = S.grocery.extras.filter((x) => x.id !== b.dataset.key); save(); renderGrocery(); }
    else if (a === 'food-edit') { editingFood = id; renderFoods(); $('mf-name').focus(); $('mp-food-form').scrollIntoView({block: 'nearest'}); }
    else if (a === 'food-cancel') { editingFood = null; renderFoods(); }
    else if (a === 'food-del') arm(b, () => { S.foods = S.foods.filter((f) => f.id !== id); if (editingFood === id) editingFood = null; save(); renderFoods(); });
  }
  function onChange(e) {
    const t = e.target;
    if (t.id === 'mp-date') { if (t.value) { day = t.value; renderAll(); } }
    else if (t.dataset.act === 'g-check') { if (t.checked) S.grocery.checked[t.dataset.key] = true; else delete S.grocery.checked[t.dataset.key]; save(); }
    else if (t.dataset.act === 'x-check') { const x = S.grocery.extras.find((q) => q.id === t.dataset.key); if (x) { x.done = t.checked; save(); } }
    else if (t.dataset.ingFood != null) { const f = food(t.value); if (f) { ov.ings[+t.dataset.ingFood] = snap(f, ov.ings[+t.dataset.ingFood].qty); keepBatchFields(); renderOv(); } }
    else if (t.id === 'mp-ov-meal') ov.meal = t.value;
  }
  function keepBatchFields() { if ($('mb-name')) { ov.name = $('mb-name').value; ov.portions = $('mb-portions').value; } }
  function onInput(e) {
    const t = e.target;
    if (t.id === 'mp-ov-q') { ov.q = t.value; ov.sel = null; $('mp-pick').innerHTML = pickHTML(); }
    else if (t.id === 'mp-ov-qty') ov.qty = t.value;
    else if (t.id === 'mp-food-q') { foodQ = t.value; $('mp-foodlist').innerHTML = foodListHTML(); }
    else if (t.dataset.ingQty != null || t.id === 'mb-portions') {
      if (t.dataset.ingQty != null) ov.ings[+t.dataset.ingQty].qty = num(t.value);
      keepBatchFields();
      const pv = $('mb-preview'), pp = perPortion({ings: ov.ings, portions: num(ov.portions) || 1});
      if (pv) pv.innerHTML = ov.ings.length ? macroLine(pp) + ' <small>per portion</small>' : 'Add ingredients to see macros per portion.';
    }
  }
  function onSubmit(e) {
    const f = e.target;
    if (f.id === 'mp-g-form') {
      e.preventDefault();
      const t = $('mp-g-text').value.trim();
      if (t) { S.grocery.extras.push({id: uid(), text: t, done: false}); save(); renderGrocery(); $('mp-g-text').focus(); }
    } else if (f.id === 'mp-food-form') {
      e.preventDefault();
      const name = $('mf-name').value.trim(), serving = $('mf-serving').value.trim() || '1 serving';
      const v = {}; NUT.forEach((k) => { v[k] = num($('mf-' + k).value); });
      ['mf-name', 'mf-cal'].forEach((k) => { const x = $(k); if (x) x.removeAttribute('aria-invalid'); });
      if (!name) { $('mf-msg').textContent = 'Give the food a name.'; $('mf-name').setAttribute('aria-invalid', 'true'); $('mf-name').focus(); return; }
      if (!(v.cal > 0)) { $('mf-msg').textContent = 'Enter its calories per serving.'; const c = $('mf-cal'); if (c) { c.setAttribute('aria-invalid', 'true'); c.focus(); } return; }
      const ex = editingFood && food(editingFood);
      if (ex) Object.assign(ex, {name, serving}, v); else S.foods.push(Object.assign({id: uid(), name, serving}, v));
      editingFood = null; save(); renderFoods();
    }
  }

  // ---- page switching: #meals shows The Cauldron, anything else shows the journey dashboard ----
  function route() {
    const wrap = document.querySelector('.hd-wrap'), page = $('meals-page');
    if (!wrap || !page) return;
    const m = location.hash === '#meals';
    const was = wrap.classList.contains('show-meals');
    wrap.classList.toggle('show-meals', m);
    page.hidden = !m;
    document.querySelectorAll('.hd-nav a').forEach((a) => { if ((a.dataset.page === 'meals') === m) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (m) renderAll();
    if (was !== m) { window.scrollTo(0, 0); if (!m && window.dash) dash.refresh(); }
  }

  function start() {
    const page = $('meals-page');
    if (!page) return;
    page.addEventListener('click', onClick);
    page.addEventListener('change', onChange);
    page.addEventListener('input', onInput);
    page.addEventListener('submit', onSubmit);
    $('mp-ov').addEventListener('click', (e) => { if (e.target.id === 'mp-ov') { ov = null; renderOv(); } });
    document.addEventListener('keydown', trapTab);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ov) { ov = null; renderOv(); } if (e.key === 'Enter' && ov && ov.kind === 'add' && e.target.matches('#mp-ov-qty, #mq-name, #mq-serving, [id^="mq-"]')) { e.preventDefault(); ov.meal = $('mp-ov-meal').value; addFromDialog(); } });
    window.addEventListener('hashchange', route);
    route();
  }
  window.lighterKnight = Object.assign(window.lighterKnight || {}, {
    exportMeals: () => JSON.stringify(S, null, 2),
    importMeals: (text) => { const s = JSON.parse(text); S = Object.assign(fresh(), s); save(); renderAll(); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
