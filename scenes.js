/* scenes.js: animated song scenes drawn in code (2.5D: layers, parallax, glow). No image files needed.
   Each scene is draw(ctx, t, D, W, H, meta): t = seconds into the song, D = song length, meta = {title, by, note}.
   Everything is a pure function of t, so the animation can be paused, resumed and scrubbed in sync with the audio. */
(function () {
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const easeOut = (x) => { x = clamp(x); return 1 - Math.pow(1 - x, 3); };
  const back = (x) => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const rnd = (i, s) => { const v = Math.sin(i * 127.1 + (s || 1) * 311.7) * 43758.5453; return v - Math.floor(v); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, k) => { const x = hex(a), y = hex(b); return 'rgb(' + [0, 1, 2].map((i) => Math.round(lerp(x[i], y[i], clamp(k)))).join(',') + ')'; };

  function star(cx, x, y, r, rot, fill) {
    cx.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    cx.closePath(); cx.fillStyle = fill; cx.fill();
  }
  function glow(cx, x, y, r, color, a) {
    const g = cx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0)');
    cx.globalAlpha = a; cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fill(); cx.globalAlpha = 1;
  }
  function roundRect(cx, x, y, w, h, r) {
    cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath();
  }

  /* ---------- shared: sky, stars, lanterns, hearts, final note ---------- */
  function sky(cx, t, D, W, H) {
    const p = clamp(t / D);
    const top = p < 0.3 ? mix('#0a0e2c', '#0a2a4a', p / 0.3) : p < 0.62 ? mix('#0a2a4a', '#2b1f63', (p - 0.3) / 0.32) : mix('#2b1f63', '#7a62d6', (p - 0.62) / 0.3);
    const bot = p < 0.3 ? mix('#2a1b5d', '#3b2a7a', p / 0.3) : p < 0.62 ? mix('#3b2a7a', '#8f7be0', (p - 0.3) / 0.32) : mix('#8f7be0', '#e9b7e8', (p - 0.62) / 0.3);
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot);
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {   // twinkling stars
      const x = rnd(i, 1) * W, y = rnd(i, 2) * H * 0.7, tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + rnd(i, 3)) + i));
      cx.globalAlpha = tw * (1 - p * 0.55); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y, 0.6 + rnd(i, 4) * 1.4, 0, TAU); cx.fill();
    }
    cx.globalAlpha = 1;
  }
  function lanterns(cx, t, D, W, H) {
    const a = ease((t / D - 0.58) / 0.12); if (a <= 0) return;
    for (let i = 0; i < 12; i++) {
      const x = rnd(i, 5) * W + Math.sin(t * 0.5 + i) * 10, y = H + 40 - ((t * (14 + rnd(i, 6) * 14) + rnd(i, 7) * H * 1.4) % (H + 80));
      glow(cx, x, y, 26, '#ffd9a0', 0.55 * a); cx.globalAlpha = a; cx.fillStyle = '#ffb454'; roundRect(cx, x - 6, y - 8, 12, 16, 4); cx.fill(); cx.globalAlpha = 1;
    }
  }
  function floaters(cx, t, D, W, H) {
    const a = ease((t / D - 0.5) / 0.15); if (a <= 0) return;
    cx.textAlign = 'center';
    for (let i = 0; i < 14; i++) {
      const x = rnd(i, 8) * W + Math.sin(t + i) * 12, y = H - ((t * (22 + rnd(i, 9) * 20) + rnd(i, 10) * H) % (H + 40)) + 20;
      cx.globalAlpha = 0.5 * a; cx.fillStyle = i % 3 ? '#ffb3e6' : '#e3d9ff'; cx.font = (12 + rnd(i, 11) * 14) + 'px serif'; cx.fillText(i % 3 ? '♥' : '✦', x, y);
    }
    cx.globalAlpha = 1;
  }
  function title(cx, t, W, H, meta) {
    const a = ease(t / 3) * (1 - ease((t - 9) / 3)); if (a <= 0 || !meta) return;
    cx.globalAlpha = a; cx.textAlign = 'center'; cx.fillStyle = '#f3edff';
    cx.font = '600 ' + Math.round(W * 0.05) + 'px Georgia, serif'; cx.fillText(meta.title || '', W / 2, H * 0.1);
    cx.font = Math.round(W * 0.034) + 'px sans-serif'; cx.fillStyle = '#cdbcff'; cx.fillText(meta.by || '', W / 2, H * 0.1 + W * 0.06); cx.globalAlpha = 1;
  }
  function note(cx, t, D, W, H, meta) {
    const a = ease((t - (D - 30)) / 4); if (a <= 0) return;
    cx.fillStyle = 'rgba(15,8,40,' + 0.45 * a + ')'; cx.fillRect(0, 0, W, H);
    const lines = (meta && meta.note || 'Merry Christmas, Mae').split('\n'); cx.textAlign = 'center';
    cx.shadowColor = '#ffd1f0'; cx.shadowBlur = 24 * a; cx.fillStyle = 'rgba(255,255,255,' + a + ')';
    lines.forEach((l, i) => { cx.font = '700 ' + Math.round(W * (i ? 0.17 : 0.1)) + 'px Caveat, "Segoe Script", Georgia, serif'; cx.fillText(l, W / 2, H * 0.5 + i * W * 0.17); });
    cx.shadowBlur = 0;
    for (let i = 0; i < 26; i++) { const x = rnd(i, 12) * W, y = (rnd(i, 13) * H + (t - (D - 30)) * 30) % H; glow(cx, x, y, 6 + rnd(i, 14) * 6, '#fff', 0.22 * a); }
  }

  /* ---------- the Mistletoe snow globe ---------- */
  function reindeer(cx, x, y, u, dir, t, glowNose) {
    cx.save(); cx.translate(x, y); cx.scale(dir, 1);
    const ph = t * 9, bob = Math.sin(ph * 2) * u * 0.06;
    cx.strokeStyle = '#6b3f26'; cx.lineWidth = u * 0.16; cx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {   // legs
      const a = Math.sin(ph + (k % 2) * Math.PI + (k > 1 ? 0.8 : 0)) * 0.55, lx = (k > 1 ? -0.85 : 0.75) * u;
      cx.beginPath(); cx.moveTo(lx, -0.1 * u + bob); cx.lineTo(lx + Math.sin(a) * u * 0.7, u * 0.8 - Math.max(0, -Math.cos(a)) * u * 0.18); cx.stroke();
    }
    cx.fillStyle = '#9a5b34'; cx.beginPath(); cx.ellipse(0, -0.35 * u + bob, 1.2 * u, 0.62 * u, 0, 0, TAU); cx.fill();   // body
    cx.fillStyle = '#f3e3cf'; cx.beginPath(); cx.ellipse(0.1 * u, -0.15 * u + bob, 0.8 * u, 0.3 * u, 0, 0, TAU); cx.fill();   // belly
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-1.2 * u, -0.6 * u + bob, 0.22 * u, 0, TAU); cx.fill();   // tail
    cx.strokeStyle = '#9a5b34'; cx.lineWidth = u * 0.42; cx.beginPath(); cx.moveTo(0.85 * u, -0.6 * u + bob); cx.lineTo(1.25 * u, -1.15 * u + bob); cx.stroke();   // neck
    cx.fillStyle = '#9a5b34'; cx.beginPath(); cx.ellipse(1.5 * u, -1.25 * u + bob, 0.52 * u, 0.4 * u, -0.2, 0, TAU); cx.fill();   // head
    cx.strokeStyle = '#d9c3a0'; cx.lineWidth = u * 0.1;   // antlers
    for (const s of [0, 1]) { const ax = 1.25 * u + s * 0.35 * u; cx.beginPath(); cx.moveTo(ax, -1.55 * u + bob); cx.lineTo(ax - 0.1 * u, -2.2 * u + bob); cx.moveTo(ax - 0.05 * u, -1.95 * u + bob); cx.lineTo(ax + 0.3 * u, -2.2 * u + bob); cx.stroke(); }
    if (glowNose) glow(cx, 1.95 * u, -1.25 * u + bob, u * 0.9, '#ff5a5a', 0.7);
    cx.fillStyle = '#ff3b3b'; cx.beginPath(); cx.arc(1.95 * u, -1.25 * u + bob, 0.15 * u, 0, TAU); cx.fill();
    cx.fillStyle = '#1b1020'; cx.beginPath(); cx.arc(1.62 * u, -1.35 * u + bob, 0.07 * u, 0, TAU); cx.fill();   // eye
    cx.restore();
  }
  function tree(cx, x, base, h, t, lights) {
    const w = h * 0.62;
    cx.fillStyle = '#5a3a22'; cx.fillRect(x - h * 0.05, base - h * 0.1, h * 0.1, h * 0.12);
    for (let k = 0; k < 3; k++) {
      const top = base - h * (0.95 - k * 0.0) + k * h * 0.18 - (k === 0 ? 0 : 0), by = base - h * 0.12 - (2 - k) * h * 0.0;
      const ty = base - h * (0.98 - k * 0.27), bw = w * (0.52 + k * 0.24), by2 = base - h * (0.2 - k * 0.0) - (2 - k) * h * 0.255 + h * 0.2;
      const g = cx.createLinearGradient(x - bw / 2, ty, x + bw / 2, by2); g.addColorStop(0, '#2f9a63'); g.addColorStop(1, '#14603c');
      cx.fillStyle = g; cx.beginPath(); cx.moveTo(x, ty); cx.lineTo(x + bw / 2, by2); cx.lineTo(x - bw / 2, by2); cx.closePath(); cx.fill();
    }
    const cols = ['#ff5a5a', '#ffd36e', '#6ab7ff', '#ffb3e6', '#fff'];
    for (let i = 0; i < 16; i++) {   // string lights
      const v = i / 15, yy = base - h * (0.22 + v * 0.66), spread = (1 - v) * w * 0.4 + 4, xx = x + Math.sin(i * 2.3) * spread;
      const on = clamp(lights * 1.4 - v * 0.4) * (0.55 + 0.45 * Math.sin(t * 3 + i * 1.7)); if (on <= 0) continue;
      glow(cx, xx, yy, h * 0.07, cols[i % 5], on * 0.9); cx.globalAlpha = on; cx.fillStyle = cols[i % 5]; cx.beginPath(); cx.arc(xx, yy, h * 0.014, 0, TAU); cx.fill(); cx.globalAlpha = 1;
    }
    const sg = 0.6 + 0.4 * Math.sin(t * 2); glow(cx, x, base - h * 1.0, h * 0.22, '#ffe08a', 0.8 * lights * sg); star(cx, x, base - h * 1.0, h * 0.075, t * 0.4, '#ffe08a');
  }
  function gift(cx, x, y, s, col, rib, k) {
    cx.save(); cx.translate(x, y); cx.scale(k, k);
    cx.fillStyle = col; roundRect(cx, -s / 2, -s, s, s, s * 0.12); cx.fill();
    cx.fillStyle = rib; cx.fillRect(-s * 0.07, -s, s * 0.14, s); cx.fillRect(-s / 2, -s * 0.58, s, s * 0.14);
    cx.beginPath(); cx.arc(-s * 0.16, -s * 1.08, s * 0.16, 0, TAU); cx.arc(s * 0.16, -s * 1.08, s * 0.16, 0, TAU); cx.fill();
    cx.restore();
  }

  function globe(cx, t, D, W, H, meta) {
    const p = clamp(t / D), R = Math.min(W * 0.44, H * 0.28), gx = W / 2, gy = H * 0.43, pop = back(t / 3);
    sky(cx, t, D, W, H); lanterns(cx, t, D, W, H); floaters(cx, t, D, W, H);
    const zoom = 1 - 0.1 * ease((t - (D - 30)) / 4);
    cx.save(); cx.translate(gx, gy); cx.scale(zoom * (0.6 + 0.4 * pop), zoom * (0.6 + 0.4 * pop)); cx.translate(-gx, -gy);
    cx.globalAlpha = clamp(t / 2);
    const ground = gy + R * 0.52;
    // base
    const bg = cx.createLinearGradient(0, gy + R * 0.85, 0, gy + R * 1.35); bg.addColorStop(0, '#7a4a2a'); bg.addColorStop(1, '#3d2414');
    cx.fillStyle = bg; cx.beginPath(); cx.moveTo(gx - R * 0.72, gy + R * 0.86); cx.lineTo(gx + R * 0.72, gy + R * 0.86); cx.lineTo(gx + R * 0.95, gy + R * 1.3); cx.lineTo(gx - R * 0.95, gy + R * 1.3); cx.closePath(); cx.fill();
    cx.fillStyle = '#e8c36a'; roundRect(cx, gx - R * 0.3, gy + R * 1.0, R * 0.6, R * 0.17, R * 0.04); cx.fill();
    cx.fillStyle = '#3d2414'; cx.textAlign = 'center'; cx.font = '700 ' + Math.round(R * 0.13) + 'px Georgia, serif'; cx.fillText('Mae', gx, gy + R * 1.13);
    // interior
    cx.save(); cx.beginPath(); cx.arc(gx, gy, R, 0, TAU); cx.clip();
    const ig = cx.createLinearGradient(0, gy - R, 0, gy + R);
    ig.addColorStop(0, mix('#101a52', '#3a2d86', p)); ig.addColorStop(1, mix('#2a2a78', '#c9a8f0', p)); cx.fillStyle = ig; cx.fillRect(gx - R, gy - R, R * 2, R * 2);
    const au = ease((p - 0.28) / 0.12) * (1 - ease((p - 0.78) / 0.12));   // aurora ribbons
    if (au > 0) for (let b = 0; b < 3; b++) {
      cx.globalAlpha = 0.28 * au; cx.strokeStyle = ['#7dffcf', '#b79cff', '#ff9ad5'][b]; cx.lineWidth = R * 0.12; cx.beginPath();
      for (let i = 0; i <= 20; i++) { const x = gx - R + (i / 20) * R * 2, y = gy - R * 0.45 + b * R * 0.18 + Math.sin(i * 0.5 + t * 0.7 + b) * R * 0.12; i ? cx.lineTo(x, y) : cx.moveTo(x, y); }
      cx.stroke();
    }
    cx.globalAlpha = 1;
    cx.fillStyle = 'rgba(235,230,255,.55)'; cx.beginPath(); cx.ellipse(gx - R * 0.5, ground - R * 0.05, R * 0.8, R * 0.22, 0, 0, TAU); cx.fill(); cx.beginPath(); cx.ellipse(gx + R * 0.55, ground - R * 0.02, R * 0.7, R * 0.18, 0, 0, TAU); cx.fill();
    const sg = cx.createLinearGradient(0, ground - R * 0.1, 0, gy + R); sg.addColorStop(0, '#f4f1ff'); sg.addColorStop(1, '#bfb4e6'); cx.fillStyle = sg; cx.beginPath(); cx.ellipse(gx, ground + R * 0.7, R * 1.3, R * 0.85, 0, 0, TAU); cx.fill();
    const tg = ease((t - 6) / 6); if (tg > 0) tree(cx, gx, ground + R * 0.03, R * 1.0 * tg, t, ease((t - 12) / 10));
    // gifts appear one by one, each with a little surprise
    const gt = [0.17, 0.3, 0.44, 0.58].map((f) => f * D), gc = [['#d94b5a', '#ffe08a'], ['#e8c36a', '#d94b5a'], ['#6aa8ff', '#fff'], ['#b79cff', '#ffd1f0']], gp = [[-0.42, 0.12], [0.4, 0.14], [-0.2, 0.2], [0.17, 0.21]], em = ['🍪', '⭐', '💜', '🎶'];
    gt.forEach((ti, i) => {
      if (t < ti) return; const k = back((t - ti) / 1.1), gxp = gx + gp[i][0] * R, gyp = ground + gp[i][1] * R + R * 0.12;
      gift(cx, gxp, gyp, R * 0.23, gc[i][0], gc[i][1], k);
      const s = (t - ti) / 3.2; if (s > 0 && s < 1) { glow(cx, gxp, gyp - R * 0.3, R * 0.5 * s, '#fff', 0.5 * (1 - s)); cx.globalAlpha = 1 - s; cx.font = Math.round(R * 0.2) + 'px serif'; cx.textAlign = 'center'; cx.fillText(em[i], gxp, gyp - R * 0.32 - s * R * 0.5); cx.globalAlpha = 1; }
    });
    // reindeer running its loop around the tree
    const rg = ease((t - 16) / 3);
    if (rg > 0) { const th = (t - 16) * 0.55, dep = 0.85 + 0.15 * Math.sin(th); cx.globalAlpha = rg; reindeer(cx, gx + Math.cos(th) * R * 0.62, ground + R * 0.2 + Math.sin(th) * R * 0.1, R * 0.15 * dep, -Math.sign(Math.sin(th)) || 1, t, true); cx.globalAlpha = 1; }
    // falling snow
    const sn = ease((t - 3) / 4);
    for (let i = 0; i < 90; i++) { const x = gx + (rnd(i, 21) * 2 - 1) * R + Math.sin(t * 0.7 + i) * 7, y = gy - R + ((rnd(i, 22) * R * 2 + t * (16 + rnd(i, 23) * 34)) % (R * 2)); cx.globalAlpha = sn * (0.5 + rnd(i, 24) * 0.5); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y, 0.9 + rnd(i, 25) * 2, 0, TAU); cx.fill(); }
    cx.globalAlpha = 1; cx.restore();
    // glass
    const rim = cx.createLinearGradient(gx - R, gy - R, gx + R, gy + R); rim.addColorStop(0, 'rgba(255,255,255,.7)'); rim.addColorStop(0.5, 'rgba(255,255,255,.12)'); rim.addColorStop(1, 'rgba(255,255,255,.5)');
    cx.strokeStyle = rim; cx.lineWidth = 3; cx.beginPath(); cx.arc(gx, gy, R, 0, TAU); cx.stroke();
    cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 5; cx.lineCap = 'round'; cx.beginPath(); cx.arc(gx, gy, R * 0.86, Math.PI * 1.08, Math.PI * 1.38); cx.stroke();
    cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 3; cx.beginPath(); cx.arc(gx, gy, R * 0.86, Math.PI * 1.45, Math.PI * 1.52); cx.stroke();
    glow(cx, gx, gy, R * 1.35, '#cdbcff', 0.22 + 0.1 * Math.sin(t));
    cx.restore();
    for (let i = 0; i < 28; i++) { const a = rnd(i, 31) * TAU + t * (0.1 + rnd(i, 32) * 0.15), rr = R * (1.08 + rnd(i, 33) * 0.35); glow(cx, gx + Math.cos(a) * rr, gy + Math.sin(a) * rr * 0.9, 5 + rnd(i, 34) * 7, '#fff', (0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i))) * 0.6 * clamp(t / 4)); }
    title(cx, t, W, H, meta); note(cx, t, D, W, H, meta);
  }


  /* ---------- Jimin: "Christmas Love", a bright tree decorated by a little yellow chick ---------- */
  function chick(cx, x, y, u, dir, t, air, hat) {
    cx.save(); cx.translate(x, y); cx.scale(dir, 1);
    const sx = 1 + 0.1 * Math.sin(air * Math.PI) * 0.6 - 0.08 * (1 - Math.sin(air * Math.PI)) * 0.2, wing = Math.sin(t * 16) * (air > 0 ? 0.6 : 0.12);
    cx.scale(1 - (sx - 1) * 0.5, sx);
    cx.strokeStyle = '#ff9a3c'; cx.lineWidth = u * 0.12; cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(-0.25 * u, -0.1 * u); cx.lineTo(-0.28 * u, 0.12 * u); cx.moveTo(0.3 * u, -0.1 * u); cx.lineTo(0.34 * u, 0.12 * u); cx.stroke();
    const bg = cx.createRadialGradient(-0.2 * u, -1.3 * u, 0, 0, -0.9 * u, 1.2 * u); bg.addColorStop(0, '#fff2a0'); bg.addColorStop(1, '#ffc93c');
    cx.fillStyle = bg; cx.beginPath(); cx.ellipse(0, -0.95 * u, 0.98 * u, 0.9 * u, 0, 0, TAU); cx.fill();
    cx.fillStyle = '#ffc93c'; cx.beginPath(); cx.moveTo(-0.1 * u, -1.8 * u); cx.lineTo(0.05 * u, -2.15 * u); cx.lineTo(0.15 * u, -1.8 * u); cx.moveTo(0.1 * u, -1.82 * u); cx.lineTo(0.3 * u, -2.1 * u); cx.lineTo(0.35 * u, -1.75 * u); cx.fill();   // tuft
    cx.save(); cx.translate(-0.35 * u, -0.8 * u); cx.rotate(wing - 0.3); cx.fillStyle = '#ffb41f'; cx.beginPath(); cx.ellipse(0, 0, 0.4 * u, 0.25 * u, 0, 0, TAU); cx.fill(); cx.restore();
    cx.fillStyle = '#ff9a3c'; cx.beginPath(); cx.moveTo(0.85 * u, -1.0 * u); cx.lineTo(1.3 * u, -0.88 * u); cx.lineTo(0.85 * u, -0.74 * u); cx.closePath(); cx.fill();
    cx.fillStyle = 'rgba(255,120,150,.55)'; cx.beginPath(); cx.arc(0.5 * u, -0.7 * u, 0.17 * u, 0, TAU); cx.fill();
    const bl = (t % 3.7) < 0.12; cx.fillStyle = '#2a1a10';
    if (bl) { cx.fillRect(0.28 * u, -1.12 * u, 0.28 * u, 0.04 * u); } else { cx.beginPath(); cx.arc(0.42 * u, -1.1 * u, 0.1 * u, 0, TAU); cx.fill(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(0.45 * u, -1.14 * u, 0.035 * u, 0, TAU); cx.fill(); }
    if (hat) { cx.fillStyle = '#e03a4a'; cx.beginPath(); cx.moveTo(-0.5 * u, -1.65 * u); cx.lineTo(0.2 * u, -2.5 * u); cx.lineTo(0.6 * u, -1.6 * u); cx.closePath(); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(-0.55 * u, -1.72 * u, 1.2 * u, 0.2 * u); cx.beginPath(); cx.arc(0.2 * u, -2.52 * u, 0.15 * u, 0, TAU); cx.fill(); }
    cx.restore();
  }
  const SPOTS = [[-0.55, 0.16], [0.5, 0.22], [-0.2, 0.3], [0.32, 0.4], [-0.45, 0.45], [0.12, 0.52], [-0.18, 0.62], [0.34, 0.66], [-0.05, 0.76], [0.1, 0.86]], ORN = ['#ff5a7a', '#ffd36e', '#6ab7ff', '#b79cff', '#ff9ad5', '#7dffcf'];
  function bigTree(cx, x, base, h, t, lights) {
    const hw = (v) => h * 0.4 * (1 - v) + h * 0.03;
    cx.fillStyle = '#5a3a22'; cx.fillRect(x - h * 0.05, base - h * 0.12, h * 0.1, h * 0.14);
    for (let k = 0; k < 4; k++) {
      const v0 = k * 0.2, v1 = Math.min(1, v0 + 0.36), g = cx.createLinearGradient(x - hw(v0), 0, x + hw(v0), 0); g.addColorStop(0, '#16703f'); g.addColorStop(0.5, '#2fa56a'); g.addColorStop(1, '#14603c');
      cx.fillStyle = g; cx.beginPath(); cx.moveTo(x, base - h * v1 - h * 0.1); cx.lineTo(x + hw(v0) * (1 - v0 * 0.2), base - h * v0 - h * 0.08); cx.lineTo(x - hw(v0) * (1 - v0 * 0.2), base - h * v0 - h * 0.08); cx.closePath(); cx.fill();
    }
    for (let i = 0; i < 22; i++) {   // lights
      const v = 0.08 + (i / 21) * 0.84, xx = x + Math.sin(i * 2.1) * hw(v) * 0.8, yy = base - h * v - h * 0.1, on = clamp(lights * 1.5 - v * 0.5) * (0.5 + 0.5 * Math.sin(t * 3.2 + i * 1.3)); if (on <= 0) continue;
      glow(cx, xx, yy, h * 0.06, ORN[i % 6], on * 0.9); cx.globalAlpha = on; cx.fillStyle = ORN[i % 6]; cx.beginPath(); cx.arc(xx, yy, h * 0.011, 0, TAU); cx.fill(); cx.globalAlpha = 1;
    }
    const sg = 0.65 + 0.35 * Math.sin(t * 2); glow(cx, x, base - h * 1.04, h * 0.25, '#ffe08a', 0.85 * lights * sg); star(cx, x, base - h * 1.04, h * 0.08, t * 0.5, '#ffe08a');
  }
  function treeScene(cx, t, D, W, H, meta) {
    const p = clamp(t / D), base = H * 0.78, h = Math.min(H * 0.52, W * 1.05), tx = W / 2;
    const bgc = mix('#140c33', '#5b3a8c', ease((p - 0.35) / 0.4)), bg2 = mix('#2a1a55', '#f0a8d8', ease((p - 0.4) / 0.5));
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, bgc); g.addColorStop(1, bg2); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    for (let i = 0; i < 24; i++) { const x = rnd(i, 41) * W, y = rnd(i, 42) * H * 0.75; glow(cx, x, y, 22 + rnd(i, 43) * 30, i % 2 ? '#ffd9a0' : '#ffb3e6', (0.06 + 0.08 * Math.abs(Math.sin(t * 0.7 + i))) * clamp(t / 3)); }   // warm bokeh
    for (let i = 0; i < 70; i++) { const x = rnd(i, 44) * W + Math.sin(t * 0.6 + i) * 8, y = ((rnd(i, 45) * H + t * (14 + rnd(i, 46) * 28)) % (H + 20)); cx.globalAlpha = 0.35 + rnd(i, 47) * 0.5; cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y, 0.8 + rnd(i, 48) * 1.8, 0, TAU); cx.fill(); }
    cx.globalAlpha = 1;
    const fg = cx.createLinearGradient(0, base - 20, 0, H); fg.addColorStop(0, '#f4f1ff'); fg.addColorStop(1, '#b9aee0'); cx.fillStyle = fg; cx.beginPath(); cx.ellipse(W / 2, base + 30, W * 0.75, H * 0.12, 0, 0, TAU); cx.fill();
    const tg = ease(t / 6); bigTree(cx, tx, base, h * (0.35 + 0.65 * tg), t, ease((t - 4) / 6));
    // chick decorates: hops spot to spot, each ornament pops when it lands
    const N = SPOTS.length, t0 = 8, step = (D * 0.62 - t0) / N, spot = (k) => { const v = SPOTS[k][1], hw = h * 0.4 * (1 - v) + h * 0.03; return [tx + SPOTS[k][0] * hw, base - h * v - h * 0.1]; };
    let cxp = tx - W * 0.55, cyp = base + 10, air = 0, dir = 1, hat = p > 0.3;
    if (t < t0) { const k = ease(t / t0 * 0.0 + clamp((t - 5) / 3)); cxp = lerp(-W * 0.2, tx - h * 0.45, ease((t - 5) / 3)); cyp = base + 18; air = t > 5 && t < 8 ? (Math.abs(Math.sin((t - 5) * 4))) : 0; }
    else if (t < t0 + N * step) {
      const k = Math.floor((t - t0) / step), f = ((t - t0) % step) / step, a = k === 0 ? [tx - h * 0.45, base + 18] : spot(k - 1), b = spot(k), m = ease(f * 1.4);
      cxp = lerp(a[0], b[0], m); cyp = lerp(a[1], b[1], m) + 6; air = f < 0.7 ? Math.abs(Math.sin(f / 0.7 * Math.PI * 2)) * 0.8 : 0; dir = b[0] >= a[0] ? 1 : -1;
    } else { const sp = spot(N - 1); const cl = ease((t - (t0 + N * step)) / 6); cxp = lerp(sp[0], tx + h * 0.09, cl); cyp = lerp(sp[1], base - h * 1.0 - h * 0.05, cl); air = cl > 0 && cl < 1 ? Math.abs(Math.sin(cl * Math.PI * 4)) : 0; dir = -1; }
    const cu = h * 0.075;
    for (let k = 0; k < N; k++) {   // ornaments
      const placed = t0 + k * step + step * 0.7; if (t < placed) continue; const pp = spot(k), e = back((t - placed) / 0.9), c = ORN[k % 6];
      glow(cx, pp[0], pp[1], h * 0.09 * e, c, 0.6); cx.fillStyle = c; cx.beginPath(); cx.arc(pp[0], pp[1], h * 0.026 * e, 0, TAU); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.7)'; cx.beginPath(); cx.arc(pp[0] - h * 0.008, pp[1] - h * 0.008, h * 0.007 * e, 0, TAU); cx.fill();
      const sp = (t - placed) / 1.6; if (sp > 0 && sp < 1) for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; cx.globalAlpha = 1 - sp; cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(pp[0] + Math.cos(a) * sp * h * 0.1, pp[1] + Math.sin(a) * sp * h * 0.1, 2, 0, TAU); cx.fill(); cx.globalAlpha = 1; }
    }
    const ga = [0.5, 0.58, 0.66]; ga.forEach((f, i) => { if (p < f) return; const e = back((t - f * D) / 1.1); gift(cx, tx + [-0.4, 0.38, 0.0][i] * h * 0.5, base + 16 + [4, 6, 12][i], h * 0.1, [['#d94b5a', '#ffe08a'], ['#6aa8ff', '#fff'], ['#b79cff', '#ffd1f0']][i][0], [['#d94b5a', '#ffe08a'], ['#6aa8ff', '#fff'], ['#b79cff', '#ffd1f0']][i][1], e); });
    cx.fillStyle = 'rgba(40,20,70,.25)'; cx.beginPath(); cx.ellipse(cxp, cyp + 4, cu * 0.9, cu * 0.28, 0, 0, TAU); cx.fill();
    chick(cx, cxp, cyp - air * cu * 1.6, cu, dir, t, air, hat);
    if (p > 0.55) { cx.textAlign = 'center'; for (let i = 0; i < 12; i++) { const x = rnd(i, 51) * W, y = H - ((t * (20 + rnd(i, 52) * 18) + rnd(i, 53) * H) % (H + 30)); cx.globalAlpha = 0.5 * ease((p - 0.55) / 0.1); cx.fillStyle = '#ffb3e6'; cx.font = (12 + rnd(i, 54) * 12) + 'px serif'; cx.fillText('♥', x, y); } cx.globalAlpha = 1; }
    title(cx, t, W, H, meta); note(cx, t, D, W, H, meta);
  }

  /* ---------- Jungkook: "The Christmas Song", a fireplace with a tree and a bunny Santa ---------- */
  function bunny(cx, x, y, u, t) {
    cx.save(); cx.translate(x, y); const br = Math.sin(t * 1.6) * u * 0.02;
    cx.fillStyle = '#fff'; cx.beginPath(); cx.ellipse(0, -0.8 * u + br, 1.0 * u, 1.1 * u, 0, 0, TAU); cx.fill();
    cx.fillStyle = '#f2eaf7'; cx.beginPath(); cx.ellipse(0, -0.5 * u + br, 0.62 * u, 0.7 * u, 0, 0, TAU); cx.fill();
    const tw = Math.sin(t * 0.9) > 0.92 ? 0.25 : 0; for (const s of [-1, 1]) {   // ears
      cx.save(); cx.translate(s * 0.45 * u, -2.0 * u + br); cx.rotate(s * (0.18 + tw) + Math.sin(t * 1.3 + s) * 0.04); cx.fillStyle = '#fff'; cx.beginPath(); cx.ellipse(0, -0.7 * u, 0.28 * u, 0.85 * u, 0, 0, TAU); cx.fill(); cx.fillStyle = '#ffc6dc'; cx.beginPath(); cx.ellipse(0, -0.65 * u, 0.15 * u, 0.62 * u, 0, 0, TAU); cx.fill(); cx.restore();
    }
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(0, -1.75 * u + br, 0.72 * u, 0, TAU); cx.fill();
    cx.fillStyle = '#e03a4a'; cx.beginPath(); cx.moveTo(-0.62 * u, -2.2 * u + br); cx.quadraticCurveTo(-0.1 * u, -3.4 * u, 0.9 * u, -2.7 * u + Math.sin(t * 1.5) * u * 0.05); cx.lineTo(0.62 * u, -2.15 * u + br); cx.closePath(); cx.fill();
    cx.fillStyle = '#fff'; roundRect(cx, -0.72 * u, -2.3 * u + br, 1.45 * u, 0.28 * u, 0.14 * u); cx.fill(); cx.beginPath(); cx.arc(0.92 * u, -2.7 * u, 0.2 * u, 0, TAU); cx.fill();
    const bl = (t % 4.3) < 0.12; cx.fillStyle = '#2a1a22'; if (bl) { cx.fillRect(-0.4 * u, -1.75 * u, 0.25 * u, 0.04 * u); cx.fillRect(0.15 * u, -1.75 * u, 0.25 * u, 0.04 * u); } else { cx.beginPath(); cx.arc(-0.27 * u, -1.75 * u + br, 0.07 * u, 0, TAU); cx.arc(0.27 * u, -1.75 * u + br, 0.07 * u, 0, TAU); cx.fill(); }
    cx.fillStyle = '#ff8fb5'; cx.beginPath(); cx.ellipse(0, -1.55 * u + br, 0.09 * u, 0.06 * u, 0, 0, TAU); cx.fill(); cx.fillStyle = 'rgba(255,140,170,.5)'; cx.beginPath(); cx.arc(-0.5 * u, -1.55 * u, 0.13 * u, 0, TAU); cx.arc(0.5 * u, -1.55 * u, 0.13 * u, 0, TAU); cx.fill();
    cx.fillStyle = '#c9553a'; roundRect(cx, -0.25 * u, -0.9 * u + br, 0.5 * u, 0.45 * u, 0.08 * u); cx.fill(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-0.35 * u, -0.7 * u, 0.2 * u, 0, TAU); cx.arc(0.35 * u, -0.7 * u, 0.2 * u, 0, TAU); cx.fill();
    for (let i = 0; i < 3; i++) { const a = ((t * 0.5 + i / 3) % 1); cx.globalAlpha = 0.5 * (1 - a); cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(-0.1 * u + i * 0.1 * u, -1.0 * u - a * u * 0.9); cx.quadraticCurveTo(0, -1.15 * u - a * u * 0.9, -0.1 * u + i * 0.1 * u, -1.3 * u - a * u * 0.9); cx.stroke(); cx.globalAlpha = 1; }
    cx.restore();
  }
  function fireplace(cx, t, D, W, H, meta) {
    const p = clamp(t / D), fx = W * 0.56, fw = W * 0.62, fy = H * 0.34, fh = H * 0.34, room = ease(t / 5);
    const wall = cx.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, mix('#1a0f1f', '#3a1f3a', p)); wall.addColorStop(1, mix('#2a1218', '#5a2a3a', p)); cx.fillStyle = wall; cx.fillRect(0, 0, W, H);
    const fl = 0.7 + 0.3 * Math.sin(t * 7) * Math.sin(t * 3.1), lit = ease((t - 1) / 5);
    glow(cx, fx, fy + fh * 0.7, W * 0.95, '#ff9a3c', 0.34 * lit * fl);
    cx.fillStyle = '#2a1a14'; cx.fillRect(0, H * 0.78, W, H * 0.22);   // floor + rug
    cx.fillStyle = '#8f2d3a'; cx.beginPath(); cx.ellipse(fx - W * 0.05, H * 0.8, W * 0.46, H * 0.06, 0, 0, TAU); cx.fill(); cx.fillStyle = '#b8485a'; cx.beginPath(); cx.ellipse(fx - W * 0.05, H * 0.8, W * 0.38, H * 0.045, 0, 0, TAU); cx.fill();
    cx.fillStyle = '#7a3b2e'; cx.fillRect(fx - fw / 2, fy - fh * 0.2, fw, fh * 1.25);   // brick surround
    cx.strokeStyle = 'rgba(20,8,8,.45)'; cx.lineWidth = 1.5; for (let r = 0; r < 12; r++) { const yy = fy - fh * 0.2 + r * fh * 0.104; cx.beginPath(); cx.moveTo(fx - fw / 2, yy); cx.lineTo(fx + fw / 2, yy); cx.stroke(); for (let c = 0; c < 8; c++) { const xx = fx - fw / 2 + c * fw / 7 + (r % 2 ? fw / 14 : 0); cx.beginPath(); cx.moveTo(xx, yy); cx.lineTo(xx, yy + fh * 0.104); cx.stroke(); } }
    const ow = fw * 0.64, ox = fx - ow / 2, oy = fy + fh * 0.12, oh = fh * 0.88; cx.fillStyle = '#150a08'; roundRect(cx, ox, oy, ow, oh, ow * 0.08); cx.fill();
    cx.save(); cx.beginPath(); cx.rect(ox, oy, ow, oh); cx.clip();
    cx.fillStyle = '#3a2216'; cx.fillRect(ox + ow * 0.1, oy + oh * 0.88, ow * 0.8, oh * 0.08); cx.fillRect(ox + ow * 0.2, oy + oh * 0.8, ow * 0.6, oh * 0.08);   // logs
    for (let j = 0; j < 7; j++) {   // flames
      const fxp = ox + ow * (0.14 + j * 0.12), ph = t * (5 + j * 0.7) + j * 1.7, hh = oh * (0.45 + 0.3 * Math.abs(Math.sin(ph)) * lit + 0.1 * Math.sin(ph * 2.3)) * (0.35 + 0.65 * lit);
      for (let L = 0; L < 3; L++) { const sc = 1 - L * 0.3; cx.fillStyle = ['#ff5a1f', '#ff9a3c', '#ffe08a'][L]; cx.beginPath(); cx.moveTo(fxp - ow * 0.07 * sc, oy + oh * 0.9); cx.quadraticCurveTo(fxp - ow * 0.07 * sc + Math.sin(ph) * ow * 0.03, oy + oh * 0.9 - hh * 0.6 * sc, fxp + Math.sin(ph * 1.3) * ow * 0.03, oy + oh * 0.9 - hh * sc); cx.quadraticCurveTo(fxp + ow * 0.07 * sc + Math.sin(ph) * ow * 0.03, oy + oh * 0.9 - hh * 0.6 * sc, fxp + ow * 0.07 * sc, oy + oh * 0.9); cx.closePath(); cx.fill(); }
    }
    cx.restore();
    for (let i = 0; i < 16; i++) { const a = ((t * (0.3 + rnd(i, 61) * 0.3) + rnd(i, 62)) % 1), x = ox + ow * (0.2 + rnd(i, 63) * 0.6) + Math.sin(t * 2 + i) * 8, y = oy + oh * 0.8 - a * (oh + H * 0.12); cx.globalAlpha = (1 - a) * lit; cx.fillStyle = '#ffd36e'; cx.beginPath(); cx.arc(x, y, 1.5 + rnd(i, 64) * 1.5, 0, TAU); cx.fill(); cx.globalAlpha = 1; }   // sparks
    cx.fillStyle = '#5a3a22'; roundRect(cx, fx - fw * 0.58, fy - fh * 0.3, fw * 1.16, fh * 0.14, 6); cx.fill();   // mantel
    for (let i = 0; i < 12; i++) { const gx = fx - fw * 0.55 + i * fw * 1.1 / 11, gy = fy - fh * 0.3 + Math.sin(i * 0.9) * 4 + 6, on = 0.5 + 0.5 * Math.sin(t * 3 + i); cx.fillStyle = '#2a8a5a'; cx.beginPath(); cx.arc(gx, gy, 6, 0, TAU); cx.fill(); glow(cx, gx, gy + 2, 14, ORN[i % 6], on * 0.8 * lit); }   // garland lights
    [[-0.38, '#d94b5a'], [0, '#2fa56a'], [0.38, '#d94b5a']].forEach((sk, i) => {   // stockings
      cx.save(); cx.translate(fx + sk[0] * fw, fy - fh * 0.16); cx.rotate(Math.sin(t * 1.2 + i) * 0.06); cx.fillStyle = sk[1]; cx.beginPath(); cx.moveTo(-9, 0); cx.lineTo(9, 0); cx.lineTo(9, 26); cx.quadraticCurveTo(9, 40, -6, 40); cx.lineTo(-9, 36); cx.closePath(); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(-10, -2, 20, 7); cx.restore();
    });
    // tree on the left
    const th = Math.min(H * 0.42, W * 0.8) * ease((t - 3) / 5); if (th > 4) bigTree(cx, W * 0.17, H * 0.79, th, t, ease((t - 7) / 6));
    const g3 = ease((t - D * 0.3) / 3); if (g3 > 0) { gift(cx, W * 0.34, H * 0.8, W * 0.09, '#d94b5a', '#ffe08a', back((t - D * 0.3) / 1)); gift(cx, W * 0.07, H * 0.8, W * 0.08, '#6aa8ff', '#fff', back((t - D * 0.45) / 1)); }
    // window with snow, right
    const wx = W * 0.8, wy = H * 0.12, ww = W * 0.34, wh = H * 0.2; cx.fillStyle = mix('#0a1030', '#3a2d86', p); roundRect(cx, wx - ww / 2, wy, ww, wh, 8); cx.fill();
    cx.save(); cx.beginPath(); cx.rect(wx - ww / 2, wy, ww, wh); cx.clip(); for (let i = 0; i < 30; i++) { const x = wx - ww / 2 + rnd(i, 71) * ww, y = wy + ((rnd(i, 72) * wh + t * (12 + rnd(i, 73) * 20)) % wh); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x, y, 1 + rnd(i, 74), 0, TAU); cx.fill(); } cx.restore();
    cx.strokeStyle = '#5a3a22'; cx.lineWidth = 5; roundRect(cx, wx - ww / 2, wy, ww, wh, 8); cx.stroke(); cx.beginPath(); cx.moveTo(wx, wy); cx.lineTo(wx, wy + wh); cx.moveTo(wx - ww / 2, wy + wh / 2); cx.lineTo(wx + ww / 2, wy + wh / 2); cx.stroke();
    // the bunny hops in and settles on the rug
    const bt = (t - 9) / 3, bx = lerp(-W * 0.1, fx - W * 0.12, ease(bt)), by = H * 0.8 + 8 - (bt > 0 && bt < 1 ? Math.abs(Math.sin(bt * Math.PI * 4)) * H * 0.04 : 0);
    if (bt > 0) bunny(cx, bx, by, Math.min(W * 0.125, H * 0.07), t);
    if (p > 0.55) { cx.textAlign = 'center'; for (let i = 0; i < 12; i++) { const x = rnd(i, 81) * W, y = H - ((t * (18 + rnd(i, 82) * 16) + rnd(i, 83) * H) % (H + 30)); cx.globalAlpha = 0.45 * ease((p - 0.55) / 0.1); cx.fillStyle = '#ffd1f0'; cx.font = (12 + rnd(i, 84) * 12) + 'px serif'; cx.fillText('♥', x, y); } cx.globalAlpha = 1; }
    title(cx, t, W, H, meta); note(cx, t, D, W, H, meta);
  }

  window.SCENES = { globe, tree: treeScene, fireplace };
  window.SCENE_UTIL = { clamp, ease, easeOut, back, rnd, lerp, mix, glow, star, roundRect };
})();
