/*
 * gold.js — "every item done" gold (Dec 22 2026, owner asked). Any box with a daily checklist turns bright gold
 * once every item in it is ticked: the gold spreads from the top-left corner over the whole box, then a shine sweeps across
 * (and glistens again now and then). The Daily list also shows a "Sealed" banner (crown seal) that turns gold the same way.
 * Watches the page (MutationObserver + change events); stores nothing. The spread only plays when a box goes from
 * not-done to done while you watch; a box that is already done when you open its page is simply gold.
 */
(function () {
  // [box id, the checkboxes that must all be ticked]
  const BOX = [
    ['rt-today', '.rt-row:not(.empty) input[data-rtcheck]'], // Daily list: only times with something written
    ['td-trackers', 'input[data-trk]'],                       // Today: Trackers
    ['sp-list', 'input[data-sp]'],                            // Supplements: Trackers
    ['td-plan', 'input[data-task]'],                          // Today: Today's plan to-dos
    ['pl-todo', ':scope > ul.fx-checks input[data-task]'],    // Tasks: the day's to-dos (not Anytime)
    ['fx-week', 'input[data-wkcheck]'],                        // Fitness: This week (all 7 days ticked; asked Dec 22 2026)
    ['fx-stretch', 'input[data-stretch]']                     // Fitness: Cool-down stretch / Mobility
  ];
  const was = {};
  const CROWN = '<svg viewBox="-80 -56 160 116" aria-hidden="true"><path d="M-62 34 L-72 -22 L-36 6 L0 -40 L36 6 L72 -22 L62 34 Z"/><rect x="-64" y="40" width="128" height="14" rx="4"/><circle cx="0" cy="-42" r="8"/><circle cx="-72" cy="-24" r="7"/><circle cx="72" cy="-24" r="7"/></svg>';

  function seal(el, on) {
    let b = el.querySelector(':scope > .lk-seal');
    if (!on) { if (b) b.remove(); return; }
    const d = el.querySelector('.rt-date'), day = d ? (d.querySelector('b') || d).textContent.trim() : '';
    const sub = `Every item done${day ? ' · ' + day : ''}`;
    if (!b) {
      b = document.createElement('div'); b.className = 'lk-seal'; b.setAttribute('role', 'status');
      b.innerHTML = `<span class="lk-wax">${CROWN}</span><span class="lk-st"><b>Sealed</b><small></small></span>`;
      const h = el.querySelector(':scope > .rt-head'); if (h) h.after(b); else el.prepend(b);
    }
    const s = b.querySelector('small'); if (s.textContent !== sub) s.textContent = sub;
  }

  function check() {
    BOX.forEach(([id, sel]) => {
      const el = document.getElementById(id); if (!el || !el.offsetParent) return;
      const cb = [...el.querySelectorAll(sel)];
      const done = cb.length > 0 && cb.every((c) => c.checked) && !el.querySelector('.rt-editing');
      if (done && !el.classList.contains('lk-gold')) {
        el.classList.add('lk-gold');
        if (was[id] === false) { const r = Math.ceil(Math.hypot(el.offsetWidth, el.offsetHeight)); el.style.setProperty('--lkr', r + 'px'); el.style.setProperty('--lkf', Math.round(Math.max(200, Math.min(520, r * .45))) + 'px'); el.classList.add('lk-gold-go'); clearTimeout(el._lkg); el._lkg = setTimeout(() => el.classList.remove('lk-gold-go'), 4400); }
      } else if (!done && el.classList.contains('lk-gold')) el.classList.remove('lk-gold', 'lk-gold-go');
      if (id === 'rt-today') seal(el, done);
      was[id] = done;
    });
  }
  let q = 0;
  const soon = () => { if (!q) q = requestAnimationFrame(() => { q = 0; check(); }); };
  function start() {
    new MutationObserver(soon).observe(document.body, {childList: true, subtree: true});
    document.addEventListener('change', soon, true);
    window.addEventListener('lk:page', () => setTimeout(check, 50));
    check();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
