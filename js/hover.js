/*
 * hover.js — boxes grow a little under the mouse and settle back when it leaves (mouse/trackpad only; CSS "boxes swell" block
 * in index.html does the animation). Each box grows as much as fits on screen, up to a cap.
 * (Moved here from the old knight scene file when the knight theme was removed, Dec 2026.)
 */
(function () {
  // ---- hover growth: each box grows as much as fits on screen (up to a cap), so wide boxes never spill off the edge ----
  (function boxGrow() {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const SEL = '.hd-card:not(.mp-dlg), .hd-hero, .hd-top, .hd-glass, .hd-summit-hint, .hd-group';
    document.addEventListener('mouseover', (e) => {
      const box = e.target.closest && e.target.closest(SEL);
      if (!box || box.dataset.hsW == box.offsetWidth) return;
      const r = box.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      const w = box.offsetWidth, h = box.offsetHeight; // unscaled size
      const want = box.classList.contains('hd-group') ? 1.08 : (w < 500 ? 1.06 : 1.045);
      const cx = r.left + r.width / 2, room = Math.min(cx - w / 2, vw - (cx + w / 2)) - 6; // space left on the tighter side
      const fit = 1 + Math.max(0, room) * 2 / w;
      const tall = 1 + 70 / Math.max(h, 1); // very tall boxes (charts, tables) grow less
      box.style.setProperty('--hs', Math.max(1.012, Math.min(want, fit, tall)).toFixed(3));
      box.dataset.hsW = w;
    }, {passive: true});
    window.addEventListener('resize', () => document.querySelectorAll('[data-hs-w]').forEach((b) => delete b.dataset.hsW));
  })();
})();
