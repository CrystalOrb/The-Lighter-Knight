/*
 * money.js — the Money tab (#money): spending by month against a simple budget per category,
 * monthly bills with a "paid" tick, and a list of what you spent. Saved in localStorage key lk.money.v1.
 */
(function () {
  const {$, esc, uid, today, fmt, usd: money} = LK;
  const C = (name, icon, budget) => ({id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, icon, budget});
  const fresh = () => ({cats: [C('Groceries', '🛒', 0), C('Eating out', '🍔', 0), C('Gas', '⛽', 0), C('Home & bills', '🏠', 0), C('Fun', '🎉', 0), C('Other', '📦', 0)], spend: [], bills: []});
  const st = LK.store('lk.money.v1', fresh);
  let mon = LK.month(today()), editBudget = false, msg = '';

  const monName = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).toLocaleDateString(undefined, {month: 'long', year: 'numeric'});
  const shift = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const inMon = (m) => st.S.spend.filter((x) => LK.month(x.date) === m);
  const spent = (m) => inMon(m).reduce((a, x) => a + x.amt, 0);
  const budgetTotal = () => st.S.cats.reduce((a, c) => a + (c.budget || 0), 0);
  const catOf = (id) => st.S.cats.find((c) => c.id === id) || {id: 'other', name: 'Other', icon: '📦'};
  // simple line icons for the built-in categories; categories you add get a small dot
  const ICON = {
    groceries: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.2a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6"/>',
    'eating-out': '<path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18M18 21V3c-2.5 1.5-3.5 4-3.5 7v3H18"/>',
    gas: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
    'home-bills': '<path d="M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6"/>',
    fun: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5l-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/>',
    other: '<path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8"/>'
  };
  const ic = (c, m) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px${m ? ';margin-right:6px' : ''}">${ICON[c.id] || '<circle cx="12" cy="12" r="3"/>'}</svg>`;
  const billsFor = (m) => st.S.bills.slice().sort((a, b) => a.day - b.day).map((b) => ({...b, isPaid: !!(b.paid && b.paid[m])}));

  function render() {
    const page = $('money-page'); if (!page || page.hidden) return;
    LK.keep(page, () => {
      $('mn-month').textContent = monName(mon);
      const tot = spent(mon), bud = budgetTotal(), left = bud - tot;
      $('mn-sum').innerHTML = `<p class="fx-qk">${esc(monName(mon))}</p>
        <div class="mn-sumrow"><svg width="108" height="108" viewBox="0 0 108 108" aria-hidden="true">${LK.ring(108, 46, 11, bud ? tot / bud : 0, tot > bud && bud ? '#E9875A' : '#A9C08A', '#4C4640')}</svg>
        <div><h2 class="fx-qt">${money(tot)}</h2><p class="fx-qm">spent${bud ? ` of ${money(bud)} budget` : ''}</p>
        ${bud ? `<p class="mn-left ${left < 0 ? 'over' : ''}">${left < 0 ? money(-left) + ' over budget' : money(left) + ' left'}</p>` : '<p class="fx-qm">Set a budget below to see what’s left.</p>'}</div></div>`;
      $('mn-add').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Add spending</h2></div>
        <form class="mn-form" id="mn-form"><label class="fx-field">Amount ($)<input class="fx-in" name="amt" type="number" inputmode="decimal" min="0.01" step="0.01" required placeholder="0.00"></label>
          <label class="fx-field">Category<select class="fx-in" name="cat">${st.S.cats.map((c) => `<option value="${c.id}">${esc(c.icon)} ${esc(c.name)}</option>`).join('')}</select></label>
          <label class="fx-field">What for (optional)<input class="fx-in" name="note" maxlength="60" placeholder="e.g. Costco"></label>
          <label class="fx-field">Date<input class="fx-in" name="date" type="date" value="${LK.month(today()) === mon ? today() : mon + '-01'}"></label>
          <button class="fx-btn" type="submit">Add</button></form><p class="fx-msg" role="status">${esc(msg)}</p>`;
      $('mn-cats').innerHTML = `<div class="fx-h"><h2 class="fx-h2">By category</h2><button type="button" class="fx-ghost" data-act="budget" aria-pressed="${editBudget}">${editBudget ? 'Done' : 'Set budget'}</button></div>
        ${editBudget ? `<div class="mn-budgets">${st.S.cats.map((c) => `<label class="fx-field">${ic(c, 1)}${esc(c.name)} ($ a month)<input class="fx-in" type="number" inputmode="decimal" min="0" step="10" data-budget="${c.id}" value="${c.budget || ''}" placeholder="0"></label>`).join('')}</div>
          <form class="pl-add" id="mn-cat-form"><label class="fx-field pl-grow">New category<input class="fx-in" name="name" maxlength="30" required></label><button class="fx-ghost" type="submit">Add category</button></form>` : ''}
        <ul class="mn-cats">${st.S.cats.map((c) => { const s = inMon(mon).filter((x) => x.cat === c.id).reduce((a, x) => a + x.amt, 0); const f = c.budget ? s / c.budget : 0;
          return `<li><div class="mn-ch"><span>${ic(c, 1)}${esc(c.name)}</span><b>${money(s)}${c.budget ? ` <small>of ${money(c.budget)}</small>` : ''}</b></div>${c.budget ? `<div class="hl-bar"><i style="width:${Math.min(100, f * 100).toFixed(0)}%" class="${f > 1 ? 'over' : f > 0.85 ? 'warn' : 'ok'}"></i></div>` : ''}</li>`; }).join('')}</ul>`;
      const bl = billsFor(mon), unpaid = bl.filter((b) => !b.isPaid).reduce((a, b) => a + b.amt, 0);
      $('mn-bills').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Bills</h2><span class="fx-sub">${bl.length ? (unpaid ? money(unpaid) + ' still to pay' : 'All paid this month') : ''}</span></div>
        ${bl.length ? `<ul class="fx-checks">${bl.map((b) => `<li><label class="fx-check"><input type="checkbox" data-bill="${b.id}" ${b.isPaid ? 'checked' : ''}><span>${esc(b.name)} <em class="pl-late">due the ${ordinal(b.day)}</em></span></label><span class="pl-acts"><b>${money(b.amt)}</b><button type="button" class="pl-x" data-act="rm-bill" data-id="${b.id}" aria-label="Remove ${esc(b.name)}">✕</button></span></li>`).join('')}</ul>` : '<p class="fx-sub">Add rent, phone, car insurance… they repeat every month.</p>'}
        <form class="mn-form" id="mn-bill-form"><label class="fx-field">Bill<input class="fx-in" name="name" maxlength="40" required placeholder="e.g. Phone"></label>
          <label class="fx-field">Amount ($)<input class="fx-in" name="amt" type="number" inputmode="decimal" min="0" step="0.01" required></label>
          <label class="fx-field">Due day<input class="fx-in" name="day" type="number" inputmode="numeric" min="1" max="31" required placeholder="1–31"></label>
          <button class="fx-ghost" type="submit">Add bill</button></form>`;
      const list = inMon(mon).sort((a, b) => b.date.localeCompare(a.date) || b.t - a.t);
      $('mn-list').innerHTML = `<div class="fx-h"><h2 class="fx-h2">Spending</h2><span class="fx-sub">${list.length} item${list.length === 1 ? '' : 's'}</span></div>
        ${list.length ? `<ul class="mn-items">${list.map((x) => `<li><span class="hb-ic" aria-hidden="true">${ic(catOf(x.cat))}</span><div><b>${esc(x.note || catOf(x.cat).name)}</b><small>${esc(fmt(x.date))} · ${esc(catOf(x.cat).name)}</small></div><b>${money(x.amt)}</b><button type="button" class="pl-x" data-act="rm" data-id="${x.id}" aria-label="Delete ${money(x.amt)} ${esc(x.note || catOf(x.cat).name)}">✕</button></li>`).join('')}</ul>` : '<p class="fx-sub">Nothing added for this month yet.</p>'}`;
    });
  }
  const ordinal = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

  function onClick(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'mprev') mon = shift(mon, -1);
    else if (a === 'mnext') mon = shift(mon, 1);
    else if (a === 'mnow') mon = LK.month(today());
    else if (a === 'budget') editBudget = !editBudget;
    else if (a === 'rm') { st.S.spend = st.S.spend.filter((x) => x.id !== b.dataset.id); st.save(); }
    else if (a === 'rm-bill') { const bl = st.S.bills.find((x) => x.id === b.dataset.id); if (bl && window.confirm(`Remove the ${bl.name} bill?`)) { st.S.bills = st.S.bills.filter((x) => x !== bl); st.save(); } }
    else return;
    msg = ''; render();
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.budget) { const c = st.S.cats.find((x) => x.id === t.dataset.budget); if (c) { c.budget = Math.max(0, parseFloat(t.value) || 0); st.save(); render(); } }
    else if (t.dataset.bill) { const bl = st.S.bills.find((x) => x.id === t.dataset.bill); if (bl) { bl.paid = bl.paid || {}; if (t.checked) bl.paid[mon] = 1; else delete bl.paid[mon]; st.save(); render(); } }
  }
  function onSubmit(e) {
    const f = e.target; e.preventDefault();
    if (f.id === 'mn-form') {
      const amt = parseFloat(f.amt.value); if (!(amt > 0)) return;
      const date = f.date.value || today();
      st.S.spend.push({id: uid(), date, amt: Math.round(amt * 100) / 100, cat: f.cat.value, note: f.note.value.trim(), t: Date.now()});
      msg = `Added ${money(amt)} for ${catOf(f.cat.value).name}.`;
      if (LK.month(date) !== mon) mon = LK.month(date);
    } else if (f.id === 'mn-bill-form') {
      const amt = parseFloat(f.amt.value), d = parseInt(f.day.value, 10); if (!f.name.value.trim() || !(amt >= 0) || !(d >= 1 && d <= 31)) return;
      st.S.bills.push({id: uid(), name: f.name.value.trim(), amt, day: d, paid: {}});
    } else if (f.id === 'mn-cat-form') {
      const n = f.name.value.trim(); if (!n) return; st.S.cats.push({id: 'c-' + uid(), name: n, icon: '•', budget: 0});
    } else return;
    st.save(); render();
    const again = $(f.id); if (again) again.querySelector('input').focus();
  }

  LK.money = {
    spent: () => spent(LK.month(today())), budget: budgetTotal,
    nextBill: () => { const m = LK.month(today()), dd = new Date().getDate(); const bl = billsFor(m).filter((b) => !b.isPaid); return bl.find((b) => b.day >= dd) || bl[0] || null; },
    ordinal,
    bills: () => billsFor(LK.month(today())),
    pay: (id, on) => { const m = LK.month(today()), bl = st.S.bills.find((x) => x.id === id); if (!bl) return; bl.paid = bl.paid || {}; if (on) bl.paid[m] = 1; else delete bl.paid[m]; st.save(); }
  };
  LK.register('money', st, fresh, render);
  function start() {
    const p = $('money-page'); if (!p) return;
    p.addEventListener('click', onClick); p.addEventListener('change', onChange); p.addEventListener('submit', onSubmit);
    LK.onPage('money', render);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
