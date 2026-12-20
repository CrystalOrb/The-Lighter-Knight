/*
 * scene.js — the painted story scene at the top of the dashboard.
 *   'pxsky'    : the moonlit night behind the whole page (sky, moon, clouds, mountains, castle,
 *                forests, fog, framing trees, embers and fireflies).
 *   'pxknight' : the clearing in front: campfire, the stone with the sword, and the knight, whose pose
 *                follows the overall % (sit -> stand -> walk -> climb -> pull -> sword drawn).
 * Everything is drawn in code on <canvas> (no image files), sharp on high-DPI screens.
 * Preview any % without changing your data: open index.html?preview=50
 */
(function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const DPR = () => Math.min(2, window.devicePixelRatio || 1);
  const rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')]; };
  const motionOK = () => !window.matchMedia || window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const scenePct = () => {
    const q = new URLSearchParams(location.search).get('preview');
    if (q != null && q !== '' && !isNaN(+q)) return clamp(+q, 0, 100) / 100;
    return ((window.hdSum ? window.hdSum('summit_pct') : 0) ?? 0) / 100;
  };
  window.hdScenePct = scenePct;

  // soft round light sprites, tinted
  const GLOW = (() => {
    const [c, g] = mk(128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.75)');
    gr.addColorStop(0.5, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
  })();
  const tintCache = {};
  const tint = (col) => {
    if (tintCache[col]) return tintCache[col];
    const [c, g] = mk(128, 128); g.drawImage(GLOW, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, 128, 128);
    return (tintCache[col] = c);
  };
  const blob = (g, col, x, y, r, a) => { g.globalAlpha = a; g.drawImage(tint(col), x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };

  /* ======================================================================================
   * NIGHT SKY BACKDROP
   * ==================================================================================== */
  function bakeSky(W, H, dpr, HZ) {
    const [cv, g] = mk(W * dpr, H * dpr);
    g.scale(dpr, dpr);
    const r = rng(7);
    const hz = HZ;
    // sky gradient
    const sk = g.createLinearGradient(0, 0, 0, H);
    sk.addColorStop(0, '#08121A'); sk.addColorStop(0.28, '#11232A'); sk.addColorStop(0.48, '#1D3638');
    sk.addColorStop(0.6, '#36584F'); sk.addColorStop(0.66, '#4A7064'); sk.addColorStop(0.72, '#24393A'); sk.addColorStop(1, '#0E181B');
    g.fillStyle = sk; g.fillRect(0, 0, W, H);
    // stars
    for (let i = 0; i < Math.round(W * H / 2600); i++) {
      const x = r() * W, y = Math.pow(r(), 1.4) * hz * 0.85, s = r();
      g.globalAlpha = 0.25 + r() * 0.6; g.fillStyle = s > 0.92 ? '#FFF2CF' : (s > 0.6 ? '#DDEBE2' : '#9FB8B0');
      g.beginPath(); g.arc(x, y, s > 0.97 ? 1.3 : (s > 0.8 ? 0.9 : 0.55), 0, 6.283); g.fill();
    }
    g.globalAlpha = 1;
    // milky band
    g.save(); g.translate(W * 0.15, H * 0.05); g.rotate(0.35);
    for (let i = 0; i < 60; i++) blob(g, '#9EC4B8', r() * W * 1.1, (r() - 0.5) * H * 0.08, 30 + r() * 60, 0.025);
    g.restore();
    // moon
    const mx = W * (W >= 760 ? 0.74 : 0.7), my = H * 0.15, mr = clamp(Math.min(W, H) * 0.045, 16, 40);
    blob(g, '#BFE0CF', mx, my, mr * 9, 0.22);
    blob(g, '#E8F4E2', mx, my, mr * 3.2, 0.35);
    const mg = g.createRadialGradient(mx - mr * 0.35, my - mr * 0.35, mr * 0.1, mx, my, mr);
    mg.addColorStop(0, '#FDFCEB'); mg.addColorStop(0.7, '#E6ECD6'); mg.addColorStop(1, '#BFCDB6');
    g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mr, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(120,145,125,.22)';
    [[0.3, -0.2, 0.22], [-0.25, 0.25, 0.16], [0.1, 0.45, 0.12], [-0.4, -0.3, 0.1], [0.45, 0.25, 0.09]].forEach(([a, b, s]) => { g.beginPath(); g.arc(mx + a * mr, my + b * mr, s * mr, 0, 6.283); g.fill(); });
    // cloud banks, lit from above by the moon
    const bank = (cx, cy, w, h, n) => {
      for (let i = 0; i < n; i++) {
        const a = (r() - 0.5) * 2, b = (r() - 0.5) * 2;
        if (a * a + b * b * 1.6 > 1) continue;
        const x = cx + a * w / 2, y = cy + b * h / 2, s = h * (0.35 + r() * 0.5);
        blob(g, '#0F1E22', x + s * 0.1, y + s * 0.35, s * 1.1, 0.22);
        blob(g, b < 0 ? '#B9D9C4' : '#6F9886', x, y, s, 0.13 + r() * 0.08);
      }
    };
    bank(W * 0.32, H * 0.15, W * 0.6, H * 0.09, 70);
    bank(W * 0.82, H * 0.27, W * 0.5, H * 0.07, 55);
    bank(W * 0.1, H * 0.36, W * 0.4, H * 0.05, 40);
    // horizon glow
    blob(g, '#9BC7AE', W * 0.45, hz, W * 0.6, 0.22);

    const ridge = (y0, amp, f, seed, fill, step = 3) => {
      const rr = rng(seed), p1 = rr() * 6.28, p2 = rr() * 6.28, p3 = rr() * 6.28;
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W + step; x += step) {
        const y = y0 - amp * (0.55 * Math.sin(x * f + p1) + 0.3 * Math.sin(x * f * 2.3 + p2) + 0.15 * Math.sin(x * f * 6.1 + p3) + 0.06 * (rr() - 0.5));
        g.lineTo(x, y);
      }
      g.lineTo(W, H); g.closePath(); g.fillStyle = fill; g.fill();
    };
    const fogBand = (y, h, col, a) => {
      const fg = g.createLinearGradient(0, y - h, 0, y + h);
      fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(0.5, col.replace('A', a)); fg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fg; g.fillRect(0, y - h, W, 2 * h);
    };
    const S = clamp(H / 900, 0.55, 1.2);
    // far mountains
    const m1 = g.createLinearGradient(0, hz - 120 * S, 0, hz);
    m1.addColorStop(0, '#3E625A'); m1.addColorStop(1, '#4F7568');
    ridge(hz - 30 * S, 70 * S, 0.006, 11, m1);
    fogBand(hz - 20 * S, 40 * S, 'rgba(150,195,175,A)', 0.35);
    // castle on a crag
    const cx = W * 0.36, cs = clamp(Math.min(W / 1100, H / 760), 0.5, 1.3);
    g.fillStyle = '#284241';
    g.beginPath(); g.moveTo(cx - 110 * cs, hz + 5); g.lineTo(cx - 70 * cs, hz - 22 * cs); g.lineTo(cx - 40 * cs, hz - 30 * cs);
    g.lineTo(cx + 50 * cs, hz - 28 * cs); g.lineTo(cx + 85 * cs, hz - 16 * cs); g.lineTo(cx + 120 * cs, hz + 5); g.closePath(); g.fill();
    const towers = [[-58, 58, 16, 1], [-34, 96, 14, 1], [-16, 70, 22, 0], [4, 128, 18, 1], [26, 84, 20, 0], [44, 104, 14, 1], [62, 62, 16, 1]];
    g.fillStyle = '#2A4544';
    g.fillRect(cx - 66 * cs, hz - 70 * cs, 136 * cs, 44 * cs);
    for (let k = cx - 66 * cs; k < cx + 70 * cs; k += 8 * cs) g.fillRect(k, hz - 75 * cs, 4.5 * cs, 6 * cs);
    towers.forEach(([dx, h, w, cone], i) => {
      const x = cx + dx * cs, top = hz - 28 * cs - h * cs, ww = w * cs;
      g.fillStyle = '#2A4544'; g.fillRect(x - ww / 2, top, ww, h * cs + 2);
      g.fillStyle = 'rgba(160,205,185,.18)'; g.fillRect(x + ww / 2 - 1.5 * cs, top, 1.5 * cs, h * cs);
      g.fillStyle = '#2A4544';
      if (cone) { g.beginPath(); g.moveTo(x - ww / 2 - 3 * cs, top + 1); g.lineTo(x, top - (24 + (i % 3) * 8) * cs); g.lineTo(x + ww / 2 + 3 * cs, top + 1); g.closePath(); g.fill(); }
      else for (let k = x - ww / 2; k < x + ww / 2 - 1; k += 5 * cs) g.fillRect(k, top - 5 * cs, 3 * cs, 5 * cs);
      if (cone) { g.strokeStyle = '#2A4544'; g.lineWidth = 1; g.beginPath(); const ty = top - (24 + (i % 3) * 8) * cs; g.moveTo(x, ty); g.lineTo(x, ty - 10 * cs); g.stroke(); g.fillStyle = '#6A3A30'; g.beginPath(); g.moveTo(x, ty - 10 * cs); g.lineTo(x + 7 * cs, ty - 8 * cs); g.lineTo(x, ty - 6 * cs); g.fill(); }
      for (let wy = top + 12 * cs; wy < hz - 34 * cs; wy += 20 * cs) {
        if (rng(i * 31 + Math.round(wy))() < 0.55) {
          blob(g, '#FFB54D', x, wy + 3 * cs, 7 * cs, 0.5);
          g.fillStyle = '#FFD27A'; g.fillRect(x - 1.5 * cs, wy, 3 * cs, 5 * cs);
        }
      }
    });
    fogBand(hz - 10 * S, 30 * S, 'rgba(140,185,165,A)', 0.3);
    // mid pine forest
    const pines = (n, base, hmin, hmax, col, seed, jitter) => {
      const rr = rng(seed);
      const list = [];
      for (let i = 0; i < n; i++) list.push([rr() * (W + 40) - 20, base + (rr() - 0.5) * jitter, hmin + rr() * (hmax - hmin)]);
      list.sort((a, b) => a[1] - b[1]);
      list.forEach(([x, y, h]) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(x, y - h);
        const tiers = 6;
        for (let k = 1; k <= tiers; k++) { const yy = y - h + h * k / tiers, w = h * 0.3 * (0.25 + 0.75 * k / tiers); g.lineTo(x + w, yy); if (k < tiers) g.lineTo(x + w * 0.4, yy - h / tiers * 0.15); }
        g.lineTo(x + h * 0.04, y); g.lineTo(x + h * 0.04, y + h * 0.08); g.lineTo(x - h * 0.04, y + h * 0.08); g.lineTo(x - h * 0.04, y);
        for (let k = tiers; k >= 1; k--) { const yy = y - h + h * k / tiers, w = h * 0.3 * (0.25 + 0.75 * k / tiers); if (k < tiers) g.lineTo(x - w * 0.4, yy - h / tiers * 0.15); g.lineTo(x - w, yy); }
        g.closePath(); g.fill();
      });
    };
    ridge(hz + 12 * S, 14 * S, 0.012, 23, '#22393B');
    pines(Math.round(W / 12), hz + 14 * S, 26 * S, 54 * S, '#1D3235', 5, 14 * S);
    fogBand(hz + 18 * S, 26 * S, 'rgba(120,170,150,A)', 0.28);
    ridge(hz + 40 * S, 22 * S, 0.011, 41, '#16272A');
    pines(Math.round(W / 8), hz + 46 * S, 34 * S, 80 * S, '#142427', 9, 26 * S);
    fogBand(hz + 50 * S, 30 * S, 'rgba(110,160,140,A)', 0.2);
    ridge(hz + 84 * S, 20 * S, 0.009, 59, '#0E191C');
    pines(Math.round(W / 14), hz + 92 * S, 50 * S, 100 * S, '#0D171A', 13, 20 * S);
    const lowFill = g.createLinearGradient(0, hz + 70 * S, 0, H);
    lowFill.addColorStop(0, '#0E191C'); lowFill.addColorStop(1, '#0A1215');
    g.fillStyle = lowFill; g.fillRect(0, hz + 100 * S, W, H);

    // gnarled framing trees, with a cold rim light from the moon
    const segs = [];
    const tree = (x, y, h, dir, seed) => {
      const rr = rng(seed);
      const br = (x0, y0, len, ang, w, d) => {
        let px = x0, py = y0; const steps = 4;
        for (let s = 0; s < steps; s++) {
          const a = ang + (rr() - 0.5) * 0.5;
          const nx = px + Math.cos(a) * len / steps, ny = py - Math.sin(a) * len / steps;
          segs.push([px, py, nx, ny, w * (1 - s / steps * 0.35)]);
          px = nx; py = ny;
        }
        if (d > 0) {
          br(px, py, len * 0.72, ang + 0.45 + rr() * 0.45, Math.max(0.8, w * 0.62), d - 1);
          br(px, py, len * 0.66, ang - 0.5 - rr() * 0.45, Math.max(0.8, w * 0.6), d - 1);
          if (rr() < 0.4) br(px, py, len * 0.5, ang + (rr() - 0.5) * 0.4, Math.max(0.8, w * 0.5), d - 1);
        }
      };
      const tw = Math.max(6, h * 0.11);
      // trunk with roots
      segs.push([x - dir * tw * 0.8, H + 4, x + dir * 4, y + h * 0.35, tw * 1.25]);
      segs.push([x + dir * 4, y + h * 0.35, x + dir * 6, y, tw]);
      segs.push([x - dir * tw * 1.6, H, x - dir * tw * 0.3, H - h * 0.18, tw * 0.5]);
      br(x + dir * 6, y, h * 0.32, Math.PI / 2 - dir * 0.5, tw * 0.62, 5);
      br(x + dir * 5, y + h * 0.2, h * 0.3, Math.PI / 2 - dir * 1.15, tw * 0.5, 4);
    };
    const th = Math.min(H * 0.42, W * 0.32);
    tree(W * 0.03, H * 0.52, th, 1, 4);
    tree(W * 0.975, H * 0.48, th * 1.1, -1, 9);
    g.lineCap = 'round';
    segs.forEach(([a, b, c2, d, w]) => { if (w > 7) return; g.strokeStyle = 'rgba(110,150,140,.35)'; g.lineWidth = w; g.beginPath(); g.moveTo(a + w * 0.18, b - w * 0.12); g.lineTo(c2 + w * 0.18, d - w * 0.12); g.stroke(); });
    segs.forEach(([a, b, c2, d, w]) => { g.strokeStyle = '#091013'; g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); });
    // vignette
    const vg = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.45, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,6,8,.55)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    return {cv, hz, mx, my, mr};
  }

  function bakeFog(W, H, seed) {
    const [cv, g] = mk(W, H);
    const r = rng(seed);
    const sp = tint('#B4D6C4');
    for (let i = 0; i < 60; i++) {
      const x = r() * W, y = H * (0.45 + r() * 0.1), rh = H * (0.3 + r() * 0.15), rw = rh * (2.5 + r() * 2);
      g.globalAlpha = 0.07 + r() * 0.07; g.drawImage(sp, x - rw, y - rh, rw * 2, rh * 2);
      if (x - rw < 0) g.drawImage(sp, x - rw + W, y - rh, rw * 2, rh * 2);
      if (x + rw > W) g.drawImage(sp, x - rw - W, y - rh, rw * 2, rh * 2);
    }
    g.globalAlpha = 1;
    return cv;
  }

  dash.draw('pxsky', {
    mount: (el) => {
      const st = {raf: 0, last: 0, alive: true, t0: performance.now()};
      const cv = document.createElement('canvas');
      cv.style.width = '100%'; cv.style.height = '100%';
      el.appendChild(cv); st.cv = cv; st.ctx = cv.getContext('2d');
      const r = rng(3);
      st.twinkle = Array.from({length: 70}, () => ({x: r(), y: Math.pow(r(), 1.3) * 0.5, ph: r() * 6.28, sp: 0.6 + r() * 1.6, s: 0.6 + r() * 0.9}));
      st.embers = Array.from({length: 34}, () => ({x: Math.random(), y: Math.random(), v: 0.012 + Math.random() * 0.025, ph: Math.random() * 6.28}));
      st.flies = Array.from({length: 16}, () => ({x: Math.random(), y: 0.66 + Math.random() * 0.3, ph: Math.random() * 6.28, sp: 0.2 + Math.random() * 0.4}));
      st.shoot = null; st.nextShoot = 6000;
      const loop = (now) => {
        if (!st.alive) return;
        st.raf = requestAnimationFrame(loop);
        if (document.hidden || !el.offsetWidth || now - st.last < 33) return;
        const dt = st.last ? Math.min(0.1, (now - st.last) / 1000) : 0; st.last = now;
        st.embers.forEach((m) => { m.y -= m.v * dt; if (m.y < 0) { m.y = 1; m.x = Math.random(); } });
        st.render(now, dt);
      };
      st.start = () => { if (!st.raf) st.raf = requestAnimationFrame(loop); };
      st.render = (now, dt = 0) => {
        const W = el.clientWidth || 600, H = el.clientHeight || 700, dpr = DPR();
        // line the horizon up just behind the clearing in the knight scene
        let HZ = H * 0.62;
        const kn = document.querySelector('.hd-knight');
        if (kn && kn.clientHeight) { const kr = kn.getBoundingClientRect(), er = el.getBoundingClientRect(); HZ = (kr.bottom + window.scrollY) - (er.top + window.scrollY - (el.offsetTop || 0) * 0) - 132; }
        HZ = Math.round(clamp(HZ, H * 0.35, H * 0.7) / 8) * 8;
        if (!st.bake || st.W !== W || st.H !== H || st.dpr !== dpr || st.HZ !== HZ) {
          st.bake = bakeSky(W, H, dpr, HZ); st.W = W; st.H = H; st.dpr = dpr; st.HZ = HZ;
          st.fogA = bakeFog(W, H * 0.22, 21); st.fogB = bakeFog(W, H * 0.18, 33);
          st.cv.width = Math.round(W * dpr); st.cv.height = Math.round(H * dpr);
        }
        const g = st.ctx, t = (now - st.t0) / 1000, p = st.p || 0, hz = st.bake.hz;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(st.bake.cv, 0, 0);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        // dawn creeps in as the sword rises
        if (p > 0.02) {
          const dg = g.createLinearGradient(0, hz - H * 0.45, 0, hz + H * 0.05);
          dg.addColorStop(0, 'rgba(255,180,90,0)'); dg.addColorStop(1, `rgba(255,178,96,${0.2 * p})`);
          g.fillStyle = dg; g.fillRect(0, hz - H * 0.45, W, H * 0.5);
        }
        // twinkling stars
        g.globalCompositeOperation = 'lighter';
        st.twinkle.forEach((s) => {
          const a = Math.max(0, Math.sin(t * s.sp + s.ph)) * 0.9;
          if (a < 0.05) return;
          const x = s.x * W, y = s.y * H;
          blob(g, '#E8F3E8', x, y, 5 * s.s, a * 0.6);
          g.globalAlpha = a; g.fillStyle = '#FFFFFF'; g.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
          if (s.s > 1.3) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x - 4 * a, y - 0.25, 8 * a, 0.5); g.fillRect(x - 0.25, y - 4 * a, 0.5, 8 * a); }
          g.globalAlpha = 1;
        });
        // shooting star
        if (st.motion) {
          st.nextShoot -= dt * 1000;
          if (!st.shoot && st.nextShoot < 0) { st.shoot = {x: 0.2 + Math.random() * 0.6, y: 0.05 + Math.random() * 0.2, a: 0}; st.nextShoot = 9000 + Math.random() * 12000; }
          if (st.shoot) {
            const s = st.shoot; s.a += dt / 0.9;
            if (s.a >= 1) st.shoot = null;
            else {
              const x = s.x * W + s.a * 220, y = s.y * H + s.a * 90, al = Math.sin(s.a * Math.PI);
              const lg = g.createLinearGradient(x - 90, y - 37, x, y);
              lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, `rgba(255,250,230,${al})`);
              g.strokeStyle = lg; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 90, y - 37); g.lineTo(x, y); g.stroke();
            }
          }
        }
        g.globalCompositeOperation = 'source-over';
        // drifting fog
        const drift = (img, speed, y, a) => {
          const off = ((t * speed) % W + W) % W;
          g.globalAlpha = a; g.drawImage(img, off - W, y, W, img.height); g.drawImage(img, off, y, W, img.height); g.globalAlpha = 1;
        };
        drift(st.fogA, 6, hz - H * 0.1, 0.55);
        drift(st.fogB, -10, hz + H * 0.08, 0.45);
        // embers and fireflies
        g.globalCompositeOperation = 'lighter';
        st.embers.forEach((m, i) => {
          const x = m.x * W + Math.sin(t * 0.8 + m.ph) * 12, y = m.y * H;
          const a = 0.5 + 0.5 * Math.sin(t * 6 + i);
          blob(g, i % 3 ? '#FF9A3A' : '#FFD27A', x, y, 4, a * 0.8);
          g.globalAlpha = a; g.fillStyle = '#FFE2A0'; g.fillRect(x - 0.7, y - 0.7, 1.4, 1.4); g.globalAlpha = 1;
        });
        st.flies.forEach((f) => {
          const x = (f.x + Math.sin(t * f.sp * 0.5 + f.ph) * 0.03) * W, y = (f.y + Math.sin(t * f.sp + f.ph * 2) * 0.015) * H;
          const a = Math.pow(Math.max(0, Math.sin(t * f.sp * 2 + f.ph)), 3);
          if (a > 0.02) { blob(g, '#C8F07A', x, y, 9, a * 0.5); g.globalAlpha = a; g.fillStyle = '#F2FFC8'; g.fillRect(x - 0.8, y - 0.8, 1.6, 1.6); g.globalAlpha = 1; }
        });
        g.globalCompositeOperation = 'source-over';
      };
      return st;
    },
    update: (el, st) => {
      st.p = scenePct();
      st.motion = motionOK();
      if (st.motion) st.start(); else st.render(performance.now());
    },
    unmount: (el, st) => { st.alive = false; cancelAnimationFrame(st.raf); }
  });

  /* ======================================================================================
   * THE CLEARING: campfire, stone, sword and knight
   * Drawing happens in "units" (U css px each): x from the stone's centre, y down from the stone's top.
   * The ground is at y = 2.5.
   * ==================================================================================== */
  const GY = 2.5, FX = -8.1, SEAT = -5.4;
  const M = {hi: '#FFFBEF', li: '#E9E2CD', mid: '#BDB5A0', sh: '#827C6E', dk: '#4C4A45', ink: '#101316',
    gold: '#D6A94C', goldL: '#F6DE96', goldD: '#7E5A22', cape: '#6A2228', capeD: '#36101A', leather: '#5B3A26'};

  const metalGrad = (g, ax, ay, bx, by, w) => {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-4;
    let nx = -dy / L, ny = dx / L;
    if (nx > 0) { nx = -nx; ny = -ny; }
    const cx = (ax + bx) / 2, cy = (ay + by) / 2;
    const gr = g.createLinearGradient(cx + nx * w, cy + ny * w, cx - nx * w, cy - ny * w);
    gr.addColorStop(0, M.li); gr.addColorStop(0.28, M.hi); gr.addColorStop(0.5, M.mid); gr.addColorStop(0.82, M.sh); gr.addColorStop(1, M.dk);
    return gr;
  };
  const capsule = (g, ax, ay, bx, by, ra, rb) => {
    const ang = Math.atan2(by - ay, bx - ax);
    g.beginPath(); g.arc(ax, ay, ra, ang + Math.PI / 2, ang - Math.PI / 2 + Math.PI * 2); g.arc(bx, by, rb, ang - Math.PI / 2, ang + Math.PI / 2); g.closePath();
  };
  const plate = (g, ax, ay, bx, by, ra, rb, lames = 2) => {
    capsule(g, ax, ay, bx, by, ra, rb);
    g.fillStyle = metalGrad(g, ax, ay, bx, by, Math.max(ra, rb)); g.fill();
    g.strokeStyle = M.ink; g.lineWidth = 0.05; g.stroke();
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-4, nx = -dy / L, ny = dx / L;
    g.strokeStyle = 'rgba(80,74,64,.7)'; g.lineWidth = 0.03;
    for (let k = 1; k <= lames; k++) {
      const t = k / (lames + 1), cx = ax + dx * t, cy = ay + dy * t, w = lerp(ra, rb, t) * 0.92;
      g.beginPath(); g.moveTo(cx + nx * w, cy + ny * w); g.quadraticCurveTo(cx + dx / L * 0.06, cy + dy / L * 0.06, cx - nx * w, cy - ny * w); g.stroke();
    }
  };
  const joint = (g, x, y, r) => {
    const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.05, x, y, r);
    gr.addColorStop(0, M.hi); gr.addColorStop(0.5, M.mid); gr.addColorStop(1, M.dk);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    g.strokeStyle = M.gold; g.lineWidth = 0.05; g.stroke();
    g.fillStyle = M.goldL; g.beginPath(); g.arc(x, y, r * 0.22, 0, 6.283); g.fill();
  };
  const goldGrad = (g, x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, M.goldL); gr.addColorStop(0.5, M.gold); gr.addColorStop(1, M.goldD); return gr; };

  // ---- static parts of the clearing, baked once per size ----
  function bakeClearing(W, H, dpr, U, sx, T) {
    const [cv, g] = mk(W * dpr, H * dpr);
    g.setTransform(dpr * U, 0, 0, dpr * U, dpr * sx, dpr * T);
    const r = rng(17);
    // ground mound, feathered at the edges
    g.save(); g.translate(-3.2, GY + 0.35); g.scale(10.5, 1.5);
    let gr = g.createRadialGradient(-0.35, 0, 0, 0, 0, 1);
    gr.addColorStop(0, 'rgba(62,54,40,1)'); gr.addColorStop(0.45, 'rgba(42,42,34,1)'); gr.addColorStop(0.8, 'rgba(26,32,30,.95)'); gr.addColorStop(1, 'rgba(18,26,26,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 6.283); g.fill(); g.restore();
    // dirt specks & pebbles
    for (let i = 0; i < 260; i++) {
      const a = (r() - 0.5) * 2, b = (r() - 0.5) * 2; if (a * a + b * b > 0.8) continue;
      const x = -3.2 + a * 10.5, y = GY + 0.35 + b * 1.3; if (y < GY - 0.25) continue;
      g.fillStyle = r() > 0.5 ? 'rgba(90,80,62,.55)' : 'rgba(14,16,14,.5)';
      g.beginPath(); g.ellipse(x, y, 0.03 + r() * 0.07, 0.02 + r() * 0.04, 0, 0, 6.283); g.fill();
    }
    // a worn path from the fire to the stone
    g.save(); g.translate(-4.4, GY + 0.1); g.scale(4.6, 0.38);
    gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(96,82,60,.55)'); gr.addColorStop(1, 'rgba(96,82,60,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 6.283); g.fill(); g.restore();
    // stone shadow
    g.save(); g.translate(1.2, GY + 0.05); g.scale(4.2, 0.45);
    gr = g.createRadialGradient(0.3, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 6.283); g.fill(); g.restore();

    // ---- the stone ----
    const pts = [[-3.15, 2.6], [-3.0, 1.4], [-2.45, 0.42], [-1.35, 0.02], [0.1, -0.1], [1.35, 0.0], [2.3, 0.38], [3.0, 1.35], [3.3, 2.6]];
    const stonePath = () => {
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
      g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      g.quadraticCurveTo(0, 2.75, pts[0][0], pts[0][1]); g.closePath();
    };
    stonePath();
    gr = g.createLinearGradient(-2.5, -0.2, 2.2, 2.7);
    gr.addColorStop(0, '#A9AEA8'); gr.addColorStop(0.35, '#7D8381'); gr.addColorStop(0.7, '#535A5B'); gr.addColorStop(1, '#2B3133');
    g.fillStyle = gr; g.fill();
    g.save(); stonePath(); g.clip();
    // top face
    g.fillStyle = 'rgba(200,205,195,.25)';
    g.beginPath(); g.moveTo(-2.4, 0.5); g.quadraticCurveTo(-1.4, -0.05, 0.1, -0.08); g.quadraticCurveTo(1.4, 0, 2.3, 0.45); g.quadraticCurveTo(0, 0.75, -2.4, 0.5); g.fill();
    // facets
    const facet = (poly, col) => { g.fillStyle = col; g.beginPath(); poly.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
    facet([[1.0, 0.5], [2.4, 0.45], [3.2, 1.6], [3.3, 2.7], [1.7, 2.7], [1.9, 1.3]], 'rgba(20,26,30,.35)');
    facet([[-3.1, 1.6], [-2.4, 0.5], [-1.6, 0.6], [-2.1, 1.5], [-2.3, 2.7], [-3.2, 2.7]], 'rgba(255,240,220,.08)');
    // speckle texture
    for (let i = 0; i < 700; i++) {
      const x = -3.2 + r() * 6.5, y = -0.1 + r() * 2.8;
      g.fillStyle = r() > 0.5 ? 'rgba(230,230,220,.12)' : 'rgba(10,12,14,.18)';
      g.fillRect(x, y, 0.025 + r() * 0.05, 0.025 + r() * 0.04);
    }
    // crevices
    g.strokeStyle = 'rgba(20,24,26,.75)'; g.lineWidth = 0.05; g.lineCap = 'round';
    [[[-1.6, 0.6], [-2.0, 1.4], [-2.2, 2.6]], [[1.0, 0.5], [1.85, 1.3], [1.7, 2.6]], [[-0.6, 1.9], [0.2, 2.2], [0.9, 2.6]], [[2.4, 0.9], [2.7, 1.5]]]
      .forEach((l) => { g.beginPath(); l.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); });
    // base occlusion
    gr = g.createLinearGradient(0, 1.8, 0, 2.7); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = gr; g.fillRect(-3.4, 1.8, 7, 1);
    g.restore();
    g.strokeStyle = 'rgba(8,10,12,.9)'; g.lineWidth = 0.06; stonePath(); g.stroke();
    // moss
    const moss = (cx, cy, rx, ry, n) => {
      for (let i = 0; i < n; i++) {
        const a = r() * 6.28, d = Math.sqrt(r());
        g.fillStyle = ['#3E5A3A', '#55764A', '#6F9158', '#2E4430'][i % 4];
        g.beginPath(); g.arc(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 0.05 + r() * 0.08, 0, 6.283); g.fill();
      }
    };
    moss(-2.4, 1.0, 0.5, 0.35, 60); moss(2.2, 0.55, 0.45, 0.2, 40); moss(-1.0, 0.25, 0.4, 0.12, 25); moss(0, 2.45, 2.6, 0.12, 70);
    // runes (unlit carvings)
    RUNES.forEach(([x, y, segs]) => { g.strokeStyle = 'rgba(20,24,26,.85)'; g.lineWidth = 0.07; drawRune(g, x, y, segs); g.strokeStyle = 'rgba(190,195,185,.25)'; g.lineWidth = 0.025; drawRune(g, x + 0.025, y + 0.025, segs); });

    // ---- shield leaning on the stone ----
    g.save(); g.translate(3.65, 1.85); g.rotate(0.12);
    const shieldPath = (s) => { g.beginPath(); g.moveTo(-0.62 * s, -0.85 * s); g.quadraticCurveTo(0, -0.95 * s, 0.62 * s, -0.85 * s); g.quadraticCurveTo(0.66 * s, 0.25 * s, 0, 0.92 * s); g.quadraticCurveTo(-0.66 * s, 0.25 * s, -0.62 * s, -0.85 * s); g.closePath(); };
    shieldPath(1); g.fillStyle = goldGrad(g, -0.6, -0.9, 0.6, 0.9); g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.05; g.stroke();
    shieldPath(0.86); gr = g.createLinearGradient(-0.6, -0.8, 0.6, 0.8); gr.addColorStop(0, '#3E6B70'); gr.addColorStop(1, '#16292D'); g.fillStyle = gr; g.fill();
    g.fillStyle = goldGrad(g, -0.1, -0.7, 0.1, 0.7);
    g.fillRect(-0.06, -0.62, 0.12, 1.15); g.fillRect(-0.34, -0.3, 0.68, 0.1);
    g.beginPath(); g.arc(0, -0.66, 0.08, 0, 6.283); g.fill();
    g.restore();

    // ---- campfire: logs and ring of stones (flames are drawn live) ----
    const log = (x0, y0, x1, y1, r0, c0, c1) => {
      capsule(g, x0, y0, x1, y1, r0, r0);
      const gg = metalGradCustom(g, x0, y0, x1, y1, r0, [c0, c1]); g.fillStyle = gg; g.fill();
      g.strokeStyle = 'rgba(10,8,6,.9)'; g.lineWidth = 0.04; g.stroke();
      g.strokeStyle = 'rgba(20,12,8,.5)'; g.lineWidth = 0.025;
      for (let k = 0; k < 5; k++) { const t = 0.15 + k * 0.17; g.beginPath(); g.moveTo(lerp(x0, x1, t) - 0.05, lerp(y0, y1, t) - r0 * 0.6); g.lineTo(lerp(x0, x1, t + 0.08), lerp(y0, y1, t + 0.08) + r0 * 0.5); g.stroke(); }
    };
    const fy = GY - 0.05;
    for (let k = 0; k < 6; k++) { const a = Math.PI + Math.PI * (k / 5); stoneR(g, FX + Math.cos(a) * 1.35, fy + Math.sin(a) * 0.32, 0.26, r); }
    log(FX - 1.35, fy, FX + 1.1, fy - 0.85, 0.2, '#6E4A2E', '#2A1A10');
    log(FX + 1.35, fy, FX - 1.0, fy - 0.8, 0.2, '#5E3F27', '#24160D');
    log(FX - 0.9, fy + 0.05, FX + 0.95, fy - 0.15, 0.18, '#5A3B24', '#1E120A');
    for (let k = 0; k < 6; k++) { const a = Math.PI * (k / 5); stoneR(g, FX + Math.cos(a) * 1.45, fy + Math.sin(a) * 0.3, 0.28, r); }

    // ---- seat log ----
    capsule(g, SEAT - 1.25, GY - 0.4, SEAT + 1.05, GY - 0.47, 0.36, 0.36);
    g.fillStyle = metalGradCustom(g, SEAT - 1.25, GY - 0.4, SEAT + 1.05, GY - 0.47, 0.36, ['#7A5536', '#2C1C11']); g.fill();
    g.strokeStyle = 'rgba(8,6,4,.9)'; g.lineWidth = 0.04; g.stroke();
    g.strokeStyle = 'rgba(25,14,8,.55)'; g.lineWidth = 0.03;
    for (let k = 0; k < 9; k++) { const x = SEAT - 1.1 + k * 0.25; g.beginPath(); g.moveTo(x, GY - 0.7 + (k % 2) * 0.1); g.quadraticCurveTo(x + 0.1, GY - 0.45, x + 0.02, GY - 0.15); g.stroke(); }
    g.fillStyle = '#A07850'; g.beginPath(); g.ellipse(SEAT + 1.05, GY - 0.47, 0.2, 0.35, 0, 0, 6.283); g.fill();
    g.strokeStyle = '#6B4B30'; g.lineWidth = 0.025;
    [0.24, 0.16, 0.08].forEach((s) => { g.beginPath(); g.ellipse(SEAT + 1.05, GY - 0.47, s * 0.6, s, 0, 0, 6.283); g.stroke(); });

    // grass tufts around the clearing's rim
    g.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const a = r() * Math.PI * 2, ring = 0.75 + r() * 0.3;
      const x = -3.2 + Math.cos(a) * 10.5 * ring * 0.95, y = GY + 0.35 + Math.sin(a) * 1.3 * ring;
      if (y < GY - 0.5 || Math.abs(x - FX) < 1.8 && y < GY + 0.4) continue;
      for (let b = 0; b < 4; b++) {
        const h = 0.2 + r() * 0.35, lean = (r() - 0.5) * 0.3;
        g.strokeStyle = ['#2F4A34', '#3F6043', '#4F7450', '#25392B'][(i + b) % 4]; g.lineWidth = 0.045;
        g.beginPath(); g.moveTo(x + b * 0.05, y); g.quadraticCurveTo(x + b * 0.05 + lean * 0.3, y - h * 0.6, x + b * 0.05 + lean, y - h); g.stroke();
      }
    }
    return cv;
  }
  function metalGradCustom(g, ax, ay, bx, by, w, [c0, c1]) {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-4;
    let nx = -dy / L, ny = dx / L; if (ny > 0) { nx = -nx; ny = -ny; }
    const cx = (ax + bx) / 2, cy = (ay + by) / 2;
    const gr = g.createLinearGradient(cx + nx * w, cy + ny * w, cx - nx * w, cy - ny * w);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr;
  }
  function stoneR(g, x, y, s, r) {
    const gr = g.createRadialGradient(x - s * 0.3, y - s * 0.4, s * 0.1, x, y, s);
    gr.addColorStop(0, '#8E9290'); gr.addColorStop(1, '#2E3335');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, s * (0.9 + r() * 0.3), s * (0.62 + r() * 0.2), r() * 0.6, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(8,10,12,.8)'; g.lineWidth = 0.03; g.stroke();
  }
  const RUNES = [
    [-1.75, 1.35, [[[0, 0], [0, 0.34]], [[0, 0.08], [0.16, 0]], [[0, 0.2], [0.16, 0.12]]]],
    [-0.95, 1.62, [[[0, 0.34], [0.08, 0], [0.16, 0.34]], [[0.04, 0.2], [0.12, 0.2]]]],
    [-0.08, 1.75, [[[0.08, 0], [0.08, 0.34]], [[0, 0.1], [0.16, 0.24]], [[0.16, 0.1], [0, 0.24]]]],
    [0.8, 1.62, [[[0, 0], [0, 0.34], [0.16, 0.22], [0, 0.12]]]],
    [1.6, 1.35, [[[0, 0.34], [0, 0], [0.16, 0.17], [0, 0.34]]]]
  ];
  function drawRune(g, x, y, segs) { segs.forEach((l) => { g.beginPath(); l.forEach(([a, b], i) => i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b)); g.stroke(); }); }
  const CRACKS = [[[0, 0.05], [-0.5, 0.6], [-0.4, 1.2], [-0.9, 1.8]], [[0, 0.05], [0.6, 0.5], [0.5, 1.0], [1.0, 1.6]], [[0, 0.05], [-1.0, 0.25], [-1.6, 0.5]],
    [[0, 0.05], [0.9, 0.2], [1.5, 0.4]], [[-0.4, 1.2], [-0.2, 1.9], [-0.5, 2.5]], [[0.5, 1.0], [0.2, 1.7], [0.4, 2.5]]];

  // ---- the knight ----
  const FUR = (() => {
    const r = rng(99), out = [];
    for (let i = 0; i < 170; i++) {
      const a = (r() - 0.5) * 2.2, b = -0.38 + r() * 0.85;
      out.push([a, b, (r() - 0.5) * 0.12, 0.16 + r() * 0.14, ['#2E2219', '#5A4431', '#8B6F53', '#B39878', '#6F563F'][Math.floor(r() * 5)]]);
    }
    return out;
  })();

  function drawKnight(g, k, now, motion) {
    const {hip, sh, head, feet, hands, kneeOut, swx, gripping, free, seated} = k;
    const k0 = hip[0], hipY = hip[1], shX = sh[0], shY = sh[1], hdX = head[0], headY = head[1];
    const sway = motion ? Math.sin(now / 1100) * 0.07 : 0;

    // shadow
    const shadowY = k.standY;
    g.save(); g.translate(k0 + 0.55, shadowY); g.scale(1.25, 0.2);
    let gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 6.283); g.fill(); g.restore();

    // cape (behind)
    const capeBot = Math.min(seated ? GY - 0.05 : k.standY - 0.12, shY + 3.3);
    g.beginPath();
    g.moveTo(shX - 0.72, shY + 0.05);
    g.quadraticCurveTo(shX - 1.05 + sway * 0.4, lerp(shY, capeBot, 0.5), shX - 1.2 + sway, capeBot);
    const wav = 6;
    for (let i = 1; i <= wav; i++) {
      const x = lerp(shX - 1.2 + sway, shX + 1.2 + sway, i / wav), y = capeBot + (i % 2 ? 0.08 : -0.02) + (motion ? Math.sin(now / 500 + i) * 0.03 : 0);
      g.lineTo(x, y);
    }
    g.quadraticCurveTo(shX + 1.05 + sway * 0.4, lerp(shY, capeBot, 0.5), shX + 0.72, shY + 0.05);
    g.closePath();
    gr = g.createLinearGradient(shX - 1.2, 0, shX + 1.2, 0);
    gr.addColorStop(0, '#8A3034'); gr.addColorStop(0.45, M.cape); gr.addColorStop(1, M.capeD);
    g.fillStyle = gr; g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.05; g.stroke();
    g.strokeStyle = 'rgba(20,4,8,.45)'; g.lineWidth = 0.06;
    [-0.75, -0.25, 0.3, 0.8].forEach((o) => { g.beginPath(); g.moveTo(shX + o * 0.6, shY + 0.4); g.quadraticCurveTo(shX + o + sway * 0.6, lerp(shY, capeBot, 0.6), shX + o * 1.25 + sway, capeBot - 0.05); g.stroke(); });

    // legs
    const legs = [];
    [-1, 1].forEach((s, idx) => {
      const hx = k0 + s * 0.34, foot = feet[idx], L = 1.25;
      let dx = foot[0] - hx, dy = foot[1] - hipY, d = Math.hypot(dx, dy);
      let fx = foot[0], fy = foot[1];
      if (d > 2 * L - 0.02) { const kk = (2 * L - 0.02) / d; fx = hx + dx * kk; fy = hipY + dy * kk; dx = fx - hx; dy = fy - hipY; d = 2 * L - 0.02; }
      const mx = (hx + fx) / 2, my = (hipY + fy) / 2, hh = Math.sqrt(Math.max(0, L * L - d * d / 4));
      const nx = -dy / d, ny = dx / d;
      let kx = mx + nx * hh, ky = my + ny * hh; const kx2 = mx - nx * hh, ky2 = my - ny * hh;
      if (kx2 * s > kx * s) { kx = kx2; ky = ky2; }
      kx = lerp(mx, kx, Math.min(1, kneeOut));
      legs.push({s, hx, kx, ky, fx, fy});
    });
    legs.forEach(({s, hx, kx, ky, fx, fy}) => {
      plate(g, kx, ky, fx, fy - 0.12, 0.21, 0.15, 2);
      plate(g, hx, hipY, kx, ky, 0.27, 0.22, 2);
      joint(g, kx, ky, 0.2);
      // sabaton
      g.beginPath();
      g.moveTo(fx - 0.17 * s, fy - 0.3); g.lineTo(fx + 0.2 * s, fy - 0.3);
      g.quadraticCurveTo(fx + 0.55 * s, fy - 0.12, fx + 0.52 * s, fy + 0.04); g.lineTo(fx - 0.26 * s, fy + 0.04); g.closePath();
      g.fillStyle = metalGrad(g, fx - 0.3, fy, fx + 0.3, fy, 0.3); g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.05; g.stroke();
      g.strokeStyle = M.gold; g.lineWidth = 0.04; g.beginPath(); g.moveTo(fx - 0.2 * s, fy - 0.15); g.lineTo(fx + 0.3 * s, fy - 0.15); g.stroke();
    });

    // faulds & tassets
    for (let i = 2; i >= 0; i--) {
      const y0 = hipY - 0.02 + i * 0.17, w0 = 0.56 + i * 0.06, w1 = w0 + 0.07;
      g.beginPath(); g.moveTo(k0 - w0, y0); g.lineTo(k0 + w0, y0); g.lineTo(k0 + w1, y0 + 0.22); g.quadraticCurveTo(k0, y0 + 0.28, k0 - w1, y0 + 0.22); g.closePath();
      g.fillStyle = metalGrad(g, k0, y0, k0, y0 + 0.2, w1); g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.04; g.stroke();
      if (i === 2) { g.strokeStyle = M.gold; g.lineWidth = 0.045; g.beginPath(); g.moveTo(k0 - w1 + 0.04, y0 + 0.2); g.quadraticCurveTo(k0, y0 + 0.26, k0 + w1 - 0.04, y0 + 0.2); g.stroke(); }
    }

    // breastplate
    const midY = lerp(shY, hipY, 0.45);
    const torso = () => {
      g.beginPath(); g.moveTo(shX - 0.78, shY + 0.1);
      g.quadraticCurveTo(shX - 0.95, midY, k0 - 0.54, hipY);
      g.lineTo(k0 + 0.54, hipY);
      g.quadraticCurveTo(shX + 0.95, midY, shX + 0.78, shY + 0.1);
      g.quadraticCurveTo(shX, shY + 0.28, shX - 0.78, shY + 0.1); g.closePath();
    };
    torso();
    gr = g.createLinearGradient(shX - 0.95, 0, shX + 0.95, 0);
    gr.addColorStop(0, M.mid); gr.addColorStop(0.14, M.li); gr.addColorStop(0.32, M.hi); gr.addColorStop(0.49, M.li); gr.addColorStop(0.51, M.mid); gr.addColorStop(0.78, M.sh); gr.addColorStop(1, M.dk);
    g.fillStyle = gr; g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.05; g.stroke();
    // centre ridge, plackart, trim
    g.strokeStyle = 'rgba(255,255,250,.7)'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(shX - 0.02, shY + 0.3); g.lineTo(lerp(shX, k0, 0.9) - 0.02, lerp(shY, hipY, 0.9)); g.stroke();
    const py = lerp(shY, hipY, 0.62);
    g.strokeStyle = M.goldD; g.lineWidth = 0.05; g.beginPath(); g.moveTo(k0 - 0.6, hipY - 0.05); g.quadraticCurveTo(lerp(shX, k0, 0.6), py - 0.15, k0 + 0.6, hipY - 0.05); g.stroke();
    g.strokeStyle = M.gold; g.lineWidth = 0.035; g.beginPath(); g.moveTo(k0 - 0.6, hipY - 0.09); g.quadraticCurveTo(lerp(shX, k0, 0.6), py - 0.19, k0 + 0.6, hipY - 0.09); g.stroke();
    g.fillStyle = M.goldL; [-0.35, 0.35].forEach((o) => { g.beginPath(); g.arc(lerp(shX, k0, 0.55) + o, lerp(shY, hipY, 0.55), 0.04, 0, 6.283); g.fill(); });
    // belt
    g.fillStyle = M.leather; g.fillRect(k0 - 0.58, hipY - 0.12, 1.16, 0.17);
    g.strokeStyle = M.ink; g.lineWidth = 0.03; g.strokeRect(k0 - 0.58, hipY - 0.12, 1.16, 0.17);
    g.fillStyle = goldGrad(g, k0 - 0.1, hipY - 0.15, k0 + 0.1, hipY + 0.08); g.fillRect(k0 - 0.12, hipY - 0.15, 0.24, 0.23);
    g.fillStyle = M.leather; g.fillRect(k0 - 0.06, hipY - 0.09, 0.12, 0.11);

    // pauldrons
    [-1, 1].forEach((s) => {
      const cx = shX + s * 0.8, cy = shY + 0.02;
      for (let i = 2; i >= 0; i--) {
        const yy = cy + i * 0.14, rx = 0.46 - i * 0.04;
        g.beginPath(); g.ellipse(cx + s * 0.04 * i, yy, rx, 0.32, 0, Math.PI, Math.PI * 2); g.quadraticCurveTo(cx + s * 0.04 * i, yy + 0.12, cx + s * 0.04 * i - rx, yy); g.closePath();
        const pg = g.createRadialGradient(cx - 0.2, yy - 0.2, 0.02, cx, yy, 0.5);
        pg.addColorStop(0, M.hi); pg.addColorStop(0.5, s < 0 ? M.li : M.mid); pg.addColorStop(1, s < 0 ? M.sh : M.dk);
        g.fillStyle = pg; g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.04; g.stroke();
        g.strokeStyle = M.gold; g.lineWidth = 0.035; g.beginPath(); g.moveTo(cx + s * 0.04 * i - rx + 0.04, yy); g.quadraticCurveTo(cx + s * 0.04 * i, yy + 0.1, cx + s * 0.04 * i + rx - 0.04, yy); g.stroke();
      }
    });

    // fur mantle
    const mant = () => {
      g.beginPath(); g.moveTo(shX - 1.05, shY + 0.18);
      g.quadraticCurveTo(shX - 0.95, shY - 0.35, shX, shY - 0.4);
      g.quadraticCurveTo(shX + 0.95, shY - 0.35, shX + 1.05, shY + 0.18);
      for (let i = 0; i <= 14; i++) { const a = 1.05 - i * 2.1 / 14; const depth = 0.18 + 0.32 * (1 - Math.pow(Math.abs(a) / 1.05, 1.4)); g.lineTo(shX + a, shY + depth + (i % 2 ? 0.1 : 0)); }
      g.closePath();
    };
    mant(); gr = g.createLinearGradient(shX - 1, shY - 0.4, shX + 1, shY + 0.4); gr.addColorStop(0, '#7A6047'); gr.addColorStop(0.5, '#5B4533'); gr.addColorStop(1, '#2F231A');
    g.fillStyle = gr; g.fill();
    g.save(); mant(); g.clip();
    g.lineCap = 'round'; g.lineWidth = 0.055;
    FUR.forEach(([a, b, lean, len, col]) => { g.strokeStyle = col; g.beginPath(); g.moveTo(shX + a, shY + b); g.quadraticCurveTo(shX + a + lean, shY + b + len * 0.5, shX + a + lean * 1.6 + a * 0.05, shY + b + len); g.stroke(); });
    g.restore();
    g.lineCap = 'round'; g.lineWidth = 0.05;
    for (let i = 0; i < 16; i++) { const a = -1.0 + i * 0.133, depth = 0.18 + 0.32 * (1 - Math.pow(Math.abs(a) / 1.05, 1.4)); g.strokeStyle = i % 2 ? '#3A2B20' : '#7B6149'; g.beginPath(); g.moveTo(shX + a, shY + depth - 0.06); g.lineTo(shX + a + 0.03, shY + depth + 0.12); g.stroke(); }

    // great helm
    g.save(); g.translate(hdX, headY);
    const helm = () => { g.beginPath(); g.moveTo(-0.43, 0.5); g.lineTo(-0.46, -0.16); g.quadraticCurveTo(-0.47, -0.6, 0, -0.62); g.quadraticCurveTo(0.47, -0.6, 0.46, -0.16); g.lineTo(0.43, 0.5); g.quadraticCurveTo(0, 0.6, -0.43, 0.5); g.closePath(); };
    helm(); gr = g.createLinearGradient(-0.47, 0, 0.47, 0);
    gr.addColorStop(0, M.mid); gr.addColorStop(0.18, M.hi); gr.addColorStop(0.48, M.li); gr.addColorStop(0.52, M.mid); gr.addColorStop(0.85, M.sh); gr.addColorStop(1, M.dk);
    g.fillStyle = gr; g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.05; g.stroke();
    // face grille
    g.fillStyle = '#07090A'; g.beginPath(); g.moveTo(-0.34, -0.12); g.lineTo(0.34, -0.12); g.lineTo(0.32, 0.3); g.quadraticCurveTo(0, 0.36, -0.32, 0.3); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,150,60,.25)'; g.fillRect(-0.3, -0.08, 0.25, 0.08);
    for (let i = 0; i < 7; i++) { const x = -0.27 + i * 0.09; g.strokeStyle = i < 3 ? M.li : M.sh; g.lineWidth = 0.035; g.beginPath(); g.moveTo(x, -0.12); g.lineTo(x * 0.95, 0.31); g.stroke(); }
    g.strokeStyle = goldGrad(g, -0.4, -0.2, 0.4, 0.2); g.lineWidth = 0.07;
    g.beginPath(); g.moveTo(-0.45, -0.15); g.quadraticCurveTo(0, -0.2, 0.45, -0.15); g.stroke();
    g.beginPath(); g.moveTo(-0.43, 0.48); g.quadraticCurveTo(0, 0.57, 0.43, 0.48); g.stroke();
    g.lineWidth = 0.08; g.beginPath(); g.moveTo(0, -0.6); g.lineTo(0, -0.17); g.stroke();
    // crest finial
    g.fillStyle = goldGrad(g, -0.1, -0.85, 0.1, -0.6); g.beginPath(); g.moveTo(-0.08, -0.6); g.quadraticCurveTo(0, -0.95, 0.08, -0.6); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,250,.55)'; g.beginPath(); g.ellipse(-0.26, -0.38, 0.06, 0.14, 0.4, 0, 6.283); g.fill();
    g.restore();

    // sword
    drawSword(g, k, now);

    // arms
    [-1, 1].forEach((s, idx) => {
      const sxu = shX + s * 0.8, syu = shY + 0.15, L = 1.35;
      let hxu = hands[idx][0], hyu = hands[idx][1];
      if (gripping || free) hxu = swx + s * 0.06;
      let dx = hxu - sxu, dy = hyu - syu, d = Math.hypot(dx, dy) || 0.01;
      if (d > 2 * L - 0.02) { const kk = (2 * L - 0.02) / d; hxu = sxu + dx * kk; hyu = syu + dy * kk; dx = hxu - sxu; dy = hyu - syu; d = 2 * L - 0.02; }
      const mx = (sxu + hxu) / 2, my = (syu + hyu) / 2, hh = Math.sqrt(Math.max(0, L * L - d * d / 4));
      const pxn = -dy / d, pyn = dx / d;
      let ex = mx + pxn * hh, ey = my + pyn * hh; const ex2 = mx - pxn * hh, ey2 = my - pyn * hh;
      if (ex2 * s + ey2 * 0.9 > ex * s + ey * 0.9) { ex = ex2; ey = ey2; }
      plate(g, ex, ey, hxu, hyu, 0.17, 0.14, 1);
      plate(g, sxu, syu, ex, ey, 0.2, 0.17, 1);
      joint(g, ex, ey, 0.17);
      // gauntlet
      const gg = g.createRadialGradient(hxu - 0.08, hyu - 0.08, 0.02, hxu, hyu, 0.24);
      gg.addColorStop(0, '#9A968C'); gg.addColorStop(1, '#2E2D2A');
      g.fillStyle = gg; g.beginPath(); g.ellipse(hxu, hyu, 0.21, 0.2, 0, 0, 6.283); g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.04; g.stroke();
      g.strokeStyle = M.gold; g.lineWidth = 0.05; g.beginPath(); const ca = Math.atan2(ey - hyu, ex - hxu); g.arc(hxu, hyu, 0.2, ca - 0.9, ca + 0.9); g.stroke();
    });
    // re-draw grip over the hands so fingers wrap it
    if (gripping || free) {
      g.strokeStyle = 'rgba(30,28,26,.9)'; g.lineWidth = 0.05;
      hands.forEach((_, i) => { const y = k.gripYs[i]; g.beginPath(); g.moveTo(swx - 0.16, y - 0.05); g.lineTo(swx + 0.16, y - 0.05); g.moveTo(swx - 0.16, y + 0.05); g.lineTo(swx + 0.16, y + 0.05); g.stroke(); });
    }
  }

  function drawSword(g, k, now) {
    const {swx, free, guard} = k;
    const bw = 0.3, len = 3.2;
    const blade = (top, bot, tipUp) => {
      g.beginPath();
      if (tipUp) { g.moveTo(swx - bw / 2, bot); g.lineTo(swx - bw / 2, top + 0.4); g.lineTo(swx, top); g.lineTo(swx + bw / 2, top + 0.4); g.lineTo(swx + bw / 2, bot); }
      else { g.moveTo(swx - bw / 2, top); g.lineTo(swx - bw / 2, bot); g.lineTo(swx + bw / 2, bot); g.lineTo(swx + bw / 2, top); }
      g.closePath();
      const gr = g.createLinearGradient(swx - bw / 2, 0, swx + bw / 2, 0);
      gr.addColorStop(0, '#FBFBF6'); gr.addColorStop(0.48, '#E1E4E2'); gr.addColorStop(0.52, '#A4AAAD'); gr.addColorStop(1, '#6D7377');
      g.fillStyle = gr; g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.04; g.stroke();
      g.strokeStyle = 'rgba(70,76,80,.7)'; g.lineWidth = 0.035;
      g.beginPath(); g.moveTo(swx, tipUp ? bot - 0.15 : top + 0.15); g.lineTo(swx, tipUp ? lerp(bot, top, 0.65) : Math.min(bot, top + 2.0)); g.stroke();
    };
    const hilt = (gy, dir) => {
      // grip
      const g1 = gy - dir * 1.0;
      g.fillStyle = M.leather; g.fillRect(swx - 0.1, Math.min(gy, g1), 0.2, Math.abs(g1 - gy));
      g.strokeStyle = '#2A1A10'; g.lineWidth = 0.03;
      for (let y = Math.min(gy, g1) + 0.08; y < Math.max(gy, g1); y += 0.12) { g.beginPath(); g.moveTo(swx - 0.1, y); g.lineTo(swx + 0.1, y + 0.06); g.stroke(); }
      // pommel
      const pg = g.createRadialGradient(swx - 0.06, g1 - dir * 0.12 - 0.06, 0.01, swx, g1 - dir * 0.12, 0.2);
      pg.addColorStop(0, M.goldL); pg.addColorStop(1, M.goldD);
      g.fillStyle = pg; g.beginPath(); g.arc(swx, g1 - dir * 0.12, 0.18, 0, 6.283); g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.04; g.stroke();
      // crossguard
      g.beginPath(); g.moveTo(swx - 0.95, gy + dir * 0.12); g.quadraticCurveTo(swx - 0.5, gy - dir * 0.16, swx, gy - dir * 0.14);
      g.quadraticCurveTo(swx + 0.5, gy - dir * 0.16, swx + 0.95, gy + dir * 0.12); g.lineTo(swx + 0.85, gy + dir * 0.2);
      g.quadraticCurveTo(swx + 0.45, gy + dir * 0.02, swx, gy + dir * 0.1); g.quadraticCurveTo(swx - 0.45, gy + dir * 0.02, swx - 0.85, gy + dir * 0.2); g.closePath();
      g.fillStyle = goldGrad(g, swx - 0.9, gy - 0.2, swx + 0.9, gy + 0.2); g.fill(); g.strokeStyle = M.ink; g.lineWidth = 0.04; g.stroke();
      const gem = g.createRadialGradient(swx - 0.03, gy - 0.03, 0.01, swx, gy, 0.1);
      gem.addColorStop(0, '#FF9AA6'); gem.addColorStop(1, '#8A1426');
      g.fillStyle = gem; g.beginPath(); g.arc(swx, gy, 0.09, 0, 6.283); g.fill();
    };
    if (!free) {
      const gy = guard, bot = Math.min(gy + len, 0.06);
      if (bot > gy) blade(gy, bot, false);
      hilt(gy, 1);
    } else {
      const gy = k.sh[1] - 0.12;
      blade(gy - len - 0.4, gy, true);
      hilt(gy, -1);
    }
  }

  dash.draw('pxknight', {
    mount: (el) => {
      const st = {target: 0, shown: 0, from: 0, animFrom: null, raf: 0, last: 0, alive: true, parts: [], smoke: [], sparks: []};
      const canvas = document.createElement('canvas');
      el.appendChild(canvas); st.canvas = canvas; st.ctx = canvas.getContext('2d');
      const loop = (now) => {
        if (!st.alive) return;
        st.raf = requestAnimationFrame(loop);
        if (document.hidden || !el.offsetWidth || now - st.last < 33) return;
        const dt = st.last ? Math.min(0.1, (now - st.last) / 1000) : 0.033; st.last = now;
        if (st.animFrom != null) {
          const k = Math.min(1, (now - st.animFrom) / 2600);
          st.shown = st.from + (st.target - st.from) * d3.easeCubicInOut(k);
          if (k >= 1) st.animFrom = null;
        }
        st.step(dt); st.render(now);
      };
      st.start = () => { if (!st.raf) st.raf = requestAnimationFrame(loop); };
      window.hdKnightKick = () => { if (!st.motion && st.render) st.render(performance.now()); };

      // fire particles live in unit space around (FX, GY)
      st.step = (dt) => {
        const fy = GY - 0.1;
        for (let n = 0; n < Math.round(90 * dt); n++) {
          const off = (Math.random() - 0.5) * 1.5;
          st.parts.push({x: FX + off, y: fy - 0.1, vx: -off * 0.25 + (Math.random() - 0.5) * 0.2, vy: -(1.6 + Math.random() * 1.6) * (1 - Math.abs(off) * 0.4), age: 0, life: 0.55 + Math.random() * 0.55, s: 0.3 + Math.random() * 0.3, ph: Math.random() * 6.28});
        }
        if (Math.random() < dt * 5) st.smoke.push({x: FX + (Math.random() - 0.5) * 0.6, y: fy - 2.4, vx: 0.15 + Math.random() * 0.2, vy: -0.45 - Math.random() * 0.3, age: 0, life: 3 + Math.random() * 2, s: 0.5});
        if (Math.random() < dt * 9) st.sparks.push({x: FX + (Math.random() - 0.5) * 0.8, y: fy - 0.8, vx: (Math.random() - 0.5) * 0.8, vy: -(2 + Math.random() * 2.5), age: 0, life: 1 + Math.random() * 1.2, ph: Math.random() * 6.28});
        const tick = (arr, f) => { for (let i = arr.length - 1; i >= 0; i--) { const q = arr[i]; q.age += dt / q.life; if (q.age >= 1) { arr.splice(i, 1); continue; } f(q); } };
        tick(st.parts, (q) => { q.x += (q.vx + Math.sin(q.age * 9 + q.ph) * 0.25) * dt; q.y += q.vy * dt; q.vx += (FX - q.x) * 1.8 * dt; });
        tick(st.smoke, (q) => { q.x += q.vx * dt; q.y += q.vy * dt; q.s += dt * 0.35; });
        tick(st.sparks, (q) => { q.x += (q.vx + Math.sin(q.age * 12 + q.ph) * 0.6) * dt; q.y += q.vy * dt; q.vy *= 1 - dt * 0.6; });
      };

      st.render = (now) => {
        const W = el.clientWidth || 600, H = el.clientHeight || 480, dpr = DPR();
        const cv = st.canvas, ctx = st.ctx;
        if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
        const U = Math.max(9, Math.min(H * 0.075, W * 0.058));
        const gy = H - 62;
        const T = gy - GY * U;
        const sx = W * (W >= 760 ? 0.64 : 0.7);
        if (!st.bake || st.bW !== W || st.bH !== H || st.bdpr !== dpr) {
          st.bake = bakeClearing(W, H, dpr, U, sx, T); st.bW = W; st.bH = H; st.bdpr = dpr;
          st.scene = mk(W * dpr, H * dpr);
        }
        const [scv, s] = st.scene;
        const unit = (g) => g.setTransform(dpr * U, 0, 0, dpr * U, dpr * sx, dpr * T);

        const p = clamp(st.shown, 0, 1);
        const free = p >= 0.999;
        const heave = window.hdHeave && now - window.hdHeave < 900;
        const straining = st.motion && (st.animFrom != null || heave);
        const shk = straining ? (Math.sin(now / 40) > 0 ? 0.06 : -0.06) : 0;
        const lift = heave && !free ? Math.max(0, Math.sin((now - window.hdHeave) / 900 * Math.PI)) * 0.15 : 0;
        const flick = st.motion ? 0.85 + 0.15 * Math.sin(now / 90) * Math.sin(now / 37) : 0.9;

        // ---- story pose (same beats as before) ----
        const lp = (A, B, t) => [lerp(A[0], B[0], t), lerp(A[1], B[1], t)];
        const ph = (a, b) => clamp((p - a) / (b - a), 0, 1);
        const walking = st.motion && st.animFrom != null;
        const breathe = st.motion ? Math.sin(now / 900) * 0.04 : 0;
        const pull = ph(0.5, 1);
        const sitPose = () => {
          const hip = [SEAT, GY - 0.95], sh = [SEAT + 0.03, hip[1] - 1.55 + breathe], head = [SEAT + 0.05, sh[1] - 0.6];
          return {hip, sh, head, feet: [[SEAT - 0.75, GY - 0.05], [SEAT + 0.75, GY - 0.05]], hands: [[SEAT - 0.35, hip[1] + 0.1], [SEAT + 0.35, hip[1] + 0.05]], kneeOut: 1.2, standY: GY};
        };
        const standPose = (bx, by, lifts) => {
          const hip = [bx, by - 2.35], sh = [bx, hip[1] - 1.85 + breathe * 0.5], head = [bx, sh[1] - 0.8];
          return {hip, sh, head, feet: [[bx - 0.5, by - 0.05 - (lifts ? lifts[0] : 0)], [bx + 0.5, by - 0.05 - (lifts ? lifts[1] : 0)]], hands: [[bx - 0.98, hip[1] + 0.8], [bx + 0.98, hip[1] + 0.8]], kneeOut: 0.35, standY: by};
        };
        const pullPose = (q) => {
          const hipY = -(1.45 + 0.95 * q) - lift * 0.5;
          const gd = -0.7 - 3.6 * q - lift;
          return {hip: [shk, hipY], sh: [shk, hipY - 1.85], head: [shk, hipY - 2.65], feet: [[-1.02, -0.05], [1.02, -0.05]], hands: [[0.02, gd - 0.4], [0.08, gd - 0.85]], kneeOut: 1.05 + 0.3 * (1 - q), guard: gd, standY: 0};
        };
        const mix = (A, B, t) => ({hip: lp(A.hip, B.hip, t), sh: lp(A.sh, B.sh, t), head: lp(A.head, B.head, t), feet: [lp(A.feet[0], B.feet[0], t), lp(A.feet[1], B.feet[1], t)], hands: [lp(A.hands[0], B.hands[0], t), lp(A.hands[1], B.hands[1], t)], kneeOut: lerp(A.kneeOut, B.kneeOut, t), standY: lerp(A.standY, B.standY, t)});
        let pose, guard = -0.7, gripping = false, seated = false;
        if (p < 0.2) {
          const t = ease(ph(0.1, 0.2));
          pose = mix(sitPose(), standPose(SEAT, GY), t); seated = t < 0.5;
        } else if (p < 0.4) {
          const t = ease(ph(0.2, 0.4)), bx = lerp(SEAT, -2.7, t), cyc = bx * 3.2;
          const lifts = walking ? [Math.max(0, Math.sin(cyc)) * 0.3, Math.max(0, -Math.sin(cyc)) * 0.3] : [0, 0];
          pose = standPose(bx, GY, lifts);
          if (walking) { pose.hands[0][1] += Math.sin(cyc) * 0.15; pose.hands[1][1] -= Math.sin(cyc) * 0.15; pose.hip[1] -= Math.abs(Math.sin(cyc)) * 0.06; }
        } else if (p < 0.5) {
          const t = ease(ph(0.4, 0.5));
          const bx = lerp(-2.7, 0, t), by = lerp(GY, 0, t) - Math.sin(Math.PI * t) * 0.7;
          const a = standPose(bx, by), b = pullPose(0);
          pose = t < 0.55 ? a : mix(a, b, ease((t - 0.55) / 0.45));
          pose.standY = lerp(GY, 0, t);
          gripping = t > 0.75;
        } else if (!free) {
          pose = pullPose(pull); guard = pose.guard; gripping = true;
        } else {
          pose = standPose(0, 0);
          pose.hip[0] = shk; pose.sh[0] = shk; pose.head[0] = shk;
          pose.hands = [[shk + 1.3, pose.sh[1] + 0.62], [shk + 1.3, pose.sh[1] + 0.25]];
        }
        const swx = free ? pose.sh[0] + 1.3 : (gripping ? pose.hip[0] * 0.6 : 0);
        const gripYs = free ? [pose.hands[0][1], pose.hands[1][1]] : [pose.hands[0][1], pose.hands[1][1]];
        if (gripping && !free) { pose.hands = [[swx, guard - 0.35], [swx, guard - 0.78]]; gripYs[0] = guard - 0.35; gripYs[1] = guard - 0.78; }
        const kn = Object.assign({}, pose, {swx, gripping, free, guard, seated, gripYs});

        // ---- compose the lit scene ----
        s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, scv.width, scv.height);
        s.drawImage(st.bake, 0, 0);
        unit(s);
        s.lineJoin = 'round'; s.lineCap = 'round';
        drawKnight(s, kn, now, st.motion);
        // firelight & falloff, only on what's drawn
        s.globalCompositeOperation = 'source-atop';
        const fcx = FX, fcy = GY - 1.0;
        let gr = s.createRadialGradient(fcx, fcy, 0.2, fcx, fcy, 11);
        gr.addColorStop(0, `rgba(255,170,80,${0.55 * flick})`); gr.addColorStop(0.35, `rgba(255,140,60,${0.22 * flick})`); gr.addColorStop(1, 'rgba(255,120,40,0)');
        s.fillStyle = gr; s.fillRect(-20, -12, 40, 20);
        gr = s.createRadialGradient(fcx + 1, fcy, 3, fcx + 2, fcy, 15);
        gr.addColorStop(0, 'rgba(6,12,16,0)'); gr.addColorStop(1, 'rgba(6,12,16,.6)');
        s.fillStyle = gr; s.fillRect(-20, -12, 40, 20);
        // cool moon rim from the upper right
        gr = s.createLinearGradient(6, -6, -2, 3); gr.addColorStop(0, 'rgba(150,200,190,.18)'); gr.addColorStop(1, 'rgba(150,200,190,0)');
        s.fillStyle = gr; s.fillRect(-20, -12, 40, 20);
        if (p > 0.01) {
          gr = s.createRadialGradient(swx, 0, 0.1, swx, 0, 2 + 4 * p);
          gr.addColorStop(0, `rgba(255,205,110,${0.25 + 0.4 * p})`); gr.addColorStop(1, 'rgba(255,205,110,0)');
          s.fillStyle = gr; s.fillRect(-20, -12, 40, 20);
        }
        s.globalCompositeOperation = 'source-over';

        // ---- final frame ----
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.drawImage(scv, 0, 0);
        unit(ctx);
        ctx.lineCap = 'round';
        // ---- armour gleam: sleep goal or water goal hit today (js/camp.js sets window.hdGleam = 0, 1 or 2) ----
        const gl = window.hdGleam || 0;
        if (gl > 0) {
          if (!st.kc || st.kc[0].width !== scv.width || st.kc[0].height !== scv.height) st.kc = mk(scv.width, scv.height);
          const [kcv, k] = st.kc;
          const pulse = st.motion ? 0.82 + 0.18 * Math.sin(now / 650) : 1;
          // the knight's silhouette, filled warm gold-white
          k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, kcv.width, kcv.height);
          unit(k); k.lineJoin = 'round'; k.lineCap = 'round';
          drawKnight(k, kn, now, false);
          k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-in';
          k.fillStyle = gl === 2 ? '#FFEFC4' : '#FFDA94'; k.fillRect(0, 0, kcv.width, kcv.height);
          // halo around him, built on its own layer with his shape cut out, so the armour's detail stays readable
          if (!st.hc || st.hc[0].width !== kcv.width || st.hc[0].height !== kcv.height) st.hc = mk(kcv.width, kcv.height);
          const [hcv, h] = st.hc;
          h.setTransform(1, 0, 0, 1, 0, 0); h.globalCompositeOperation = 'source-over'; h.clearRect(0, 0, hcv.width, hcv.height);
          const far = kcv.width * 4;
          h.shadowOffsetX = far; h.shadowOffsetY = 0;
          h.shadowColor = `rgba(255,200,105,${gl === 2 ? 1 : 0.85})`; h.shadowBlur = dpr * U * (gl === 2 ? 1.7 : 1.35);
          h.drawImage(kcv, -far, 0);
          if (gl === 2) h.drawImage(kcv, -far, 0); // twice for a fuller glow
          h.shadowColor = `rgba(255,240,200,${gl === 2 ? 0.95 : 0.7})`; h.shadowBlur = dpr * U * 0.35;
          h.drawImage(kcv, -far, 0); // tight bright rim
          h.shadowColor = 'transparent'; h.shadowBlur = 0; h.shadowOffsetX = 0;
          h.globalCompositeOperation = 'destination-out'; h.drawImage(kcv, 0, 0);
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = pulse; ctx.drawImage(hcv, 0, 0);
          // the plate itself brightens a little
          ctx.globalAlpha = (gl === 2 ? 0.16 : 0.11) * pulse; ctx.drawImage(kcv, 0, 0); ctx.globalAlpha = 1;
          // a bright sheen sweeping across the armour
          const cyc = st.motion ? (now / 2600) % 1 : 0.45;
          const bx = kn.hip[0] - 2.4 + cyc * 4.8, by = kn.sh[1];
          unit(k); k.globalCompositeOperation = 'source-in';
          const sg = k.createLinearGradient(bx - 0.9, by - 1.2, bx + 0.9, by + 0.6);
          sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.45, 'rgba(255,250,230,.95)'); sg.addColorStop(0.55, 'rgba(255,250,230,.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
          k.fillStyle = sg; k.fillRect(-40, -30, 80, 60);
          ctx.globalAlpha = gl === 2 ? 0.55 : 0.38; ctx.drawImage(kcv, 0, 0); ctx.globalAlpha = 1;
          ctx.restore();
          // twinkling glints on helm, pauldrons and breastplate
          ctx.globalCompositeOperation = 'lighter';
          const pts = [[kn.head[0] + 0.15, kn.head[1] - 0.35], [kn.sh[0] - 0.7, kn.sh[1] + 0.05], [kn.sh[0] + 0.72, kn.sh[1] + 0.1], [kn.hip[0] + 0.2, lerp(kn.sh[1], kn.hip[1], 0.4)], [kn.hip[0] - 0.3, kn.hip[1] + 0.2]];
          const nG = gl === 2 ? pts.length : 3;
          for (let i = 0; i < nG; i++) {
            const [x, y] = pts[i];
            const tw = st.motion ? Math.max(0, Math.sin(now / 520 + i * 2.1)) : 0.8;
            if (tw < 0.05) continue;
            const r = (gl === 2 ? 0.55 : 0.4) * tw;
            blob(ctx, '#FFE7A8', x, y, r * 1.6, 0.5 * tw);
            ctx.strokeStyle = `rgba(255,252,235,${0.95 * tw})`; ctx.lineWidth = 0.05;
            ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x, y + r * 1.3); ctx.stroke();
          }
          ctx.globalCompositeOperation = 'source-over';
        }
        // smoke
        st.smoke.forEach((q) => blob(ctx, '#9AA8A4', q.x, q.y, q.s, Math.sin(q.age * Math.PI) * 0.12));
        ctx.globalCompositeOperation = 'lighter';
        // ground glow & coals
        blob(ctx, '#FF8A30', FX, GY - 0.2, 6.5, 0.18 * flick);
        blob(ctx, '#FFB050', FX, GY - 0.9, 3.2, 0.16 * flick);
        blob(ctx, '#FF5A14', FX, GY - 0.12, 1.2, 0.55);
        blob(ctx, '#FFC070', FX, GY - 0.15, 0.55, 0.45 * flick);
        // flame tongues
        const tt = st.motion ? now / 1000 : 0;
        for (let i = 0; i < 5; i++) {
          const bx = FX + (i - 2) * 0.32, h = (1.3 + 0.9 * Math.abs(Math.sin(tt * (2.3 + i * 0.7) + i * 1.7))) * (1 - Math.abs(i - 2) * 0.17);
          const sw = Math.sin(tt * 5 + i) * 0.22, w = 0.38 - Math.abs(i - 2) * 0.03;
          ctx.beginPath(); ctx.moveTo(bx - w, GY - 0.2);
          ctx.bezierCurveTo(bx - w * 1.1, GY - 0.2 - h * 0.45, bx + sw - w * 0.25, GY - 0.2 - h * 0.7, bx + sw * 1.6, GY - 0.2 - h);
          ctx.bezierCurveTo(bx + sw + w * 0.3, GY - 0.2 - h * 0.65, bx + w * 1.1, GY - 0.2 - h * 0.4, bx + w, GY - 0.2);
          ctx.closePath();
          const fg = ctx.createLinearGradient(0, GY - 0.2, 0, GY - 0.2 - h);
          fg.addColorStop(0, 'rgba(255,236,170,.7)'); fg.addColorStop(0.3, 'rgba(255,170,50,.6)'); fg.addColorStop(0.7, 'rgba(230,80,20,.4)'); fg.addColorStop(1, 'rgba(180,40,10,0)');
          ctx.fillStyle = fg; ctx.fill();
        }
        // flame particles
        const FC = ['#FFF4D6', '#FFD45A', '#FF9A2E', '#E0521C', '#7A2010'];
        st.parts.forEach((q) => {
          const ci = Math.min(4, Math.floor(q.age * 5));
          const sz = q.s * (1 - q.age * 0.7);
          ctx.globalAlpha = (1 - q.age) * 0.32;
          ctx.drawImage(tint(FC[ci]), q.x - sz, q.y - sz, sz * 2, sz * 2);
        });
        ctx.globalAlpha = 1;
        // sparks
        st.sparks.forEach((q) => {
          const a = (1 - q.age) * (0.6 + 0.4 * Math.sin(q.age * 40 + q.ph));
          blob(ctx, '#FFB040', q.x, q.y, 0.16, a);
          ctx.fillStyle = `rgba(255,235,170,${a})`; ctx.fillRect(q.x - 0.025, q.y - 0.025, 0.05, 0.05);
        });
        // glowing cracks + runes
        if (p > 0.01) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.shadowColor = '#FFB347'; ctx.shadowBlur = 10 * dpr;
          ctx.strokeStyle = p > 0.5 ? '#FFE09A' : '#F0A048'; ctx.lineWidth = 0.05;
          CRACKS.slice(0, Math.ceil(p * CRACKS.length)).forEach((pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); });
          RUNES.forEach(([x, y, segs], i) => {
            const lit = clamp((p - i * 0.18) / 0.15, 0, 1);
            if (lit <= 0) return;
            ctx.globalAlpha = lit * (0.75 + 0.25 * Math.sin(now / 400 + i));
            ctx.strokeStyle = '#FFD98A'; ctx.lineWidth = 0.05; drawRune(ctx, x, y, segs);
          });
          ctx.globalAlpha = 1; ctx.shadowBlur = 0;
          ctx.globalCompositeOperation = 'lighter';
          blob(ctx, '#FFC460', swx, 0, (1.2 + 2.5 * p), 0.25 + 0.35 * p);
          for (let k = 0; k < 10; k++) {
            const phs = st.motion ? (now / 2400 + k / 10) % 1 : k / 10;
            const x = swx + Math.sin(k * 1.9 + phs * 4) * (0.3 + phs), y = -phs * (2 + 3 * p);
            blob(ctx, '#FFD27A', x, y, 0.12, (1 - phs) * 0.9);
          }
        }
        // the drawn sword blazes
        if (free) {
          const top = pose.sh[1] - 0.12 - 3.6;
          ctx.save(); ctx.translate(swx, top + 1.2);
          const rot = st.motion ? now / 6000 : 0;
          for (let k = 0; k < 12; k++) {
            ctx.rotate(Math.PI * 2 / 12 + (k === 0 ? rot : 0));
            const rl = 3.5 + 1.5 * Math.sin(k * 2.7 + rot * 3);
            const rg = ctx.createLinearGradient(0, 0, 0, rl); rg.addColorStop(0, 'rgba(255,227,160,.35)'); rg.addColorStop(1, 'rgba(255,227,160,0)');
            ctx.globalAlpha = 0.5 + 0.3 * Math.sin(now / 400 + k);
            ctx.fillStyle = rg;
            ctx.beginPath(); ctx.moveTo(-0.04, 0); ctx.lineTo(0.18, rl); ctx.lineTo(-0.18, rl); ctx.closePath(); ctx.fill();
          }
          ctx.restore(); ctx.globalAlpha = 1;
          blob(ctx, '#FFE6A8', swx, top + 1.4, 3.2, 0.55);
          blob(ctx, '#FFFFFF', swx, top + 0.2, 0.9, 0.7);
          // glint travelling up the blade
          const gl = st.motion ? (now / 1600) % 1 : 0.5;
          blob(ctx, '#FFFFFF', swx, lerp(pose.sh[1] - 0.2, top, gl), 0.45, 0.9);
        }
        ctx.globalCompositeOperation = 'source-over';
      };
      return st;
    },
    update: (el, st) => {
      st.motion = motionOK();
      const ok = dash.data('summit').status === 'ok';
      const tgt = scenePct();
      if (ok && tgt !== st.target) {
        st.from = st.shown; st.target = tgt;
        if (st.motion && !st.first) st.animFrom = performance.now(); else st.shown = tgt;
      }
      st.first = false;
      if (st.motion) st.start();
      else { for (let i = 0; i < 40; i++) st.step(0.033); st.render(performance.now()); }
    },
    unmount: (el, st) => { st.alive = false; cancelAnimationFrame(st.raf); window.hdKnightKick = null; }
  });

  const host = document.querySelector('.hd-knight');
  if (host) host.addEventListener('click', () => { window.hdHeave = performance.now(); if (window.hdKnightKick) window.hdKnightKick(); });
  if (host) host.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); host.click(); } });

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

  // ---- lantern glow: a low warm light that trails the mouse (mouse/trackpad only, never blocks clicks) ----
  (function lantern() {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const g = document.createElement('div');
    g.className = 'hd-lantern';
    g.setAttribute('aria-hidden', 'true');
    g.innerHTML = '<span class="hd-lantern-i"></span>';
    document.body.appendChild(g);
    // over a box the light swells wide and soft; off it, it pulls back into a small bright glow
    const BOX = '.hd-card, .hd-hero, .hd-glass, .hd-top, .hd-summit-hint, .hd-group, .mp-dlg';
    let big = false;
    const setBig = (t) => { const b = !!(t && t.closest && t.closest(BOX)); if (b !== big) { big = b; g.classList.toggle('big', b); } };
    let tx = -999, ty = -999, x = tx, y = ty, raf = 0, on = false;
    const place = () => { g.style.transform = `translate3d(${x}px, ${y}px, 0)`; };
    const tick = () => {
      // ease toward the pointer so the light drifts like a carried lantern
      x += (tx - x) * 0.14; y += (ty - y) * 0.14; place();
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(tick) : 0;
    };
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      setBig(e.target);
      if (!on) { x = tx; y = ty; place(); g.classList.add('on'); on = true; }
      if (!motionOK()) { x = tx; y = ty; place(); return; }
      if (!raf) raf = requestAnimationFrame(tick);
    }, {passive: true});
    const hide = () => { g.classList.remove('on'); on = false; };
    document.documentElement.addEventListener('mouseleave', hide);
    window.addEventListener('blur', hide);
  })();
})();
