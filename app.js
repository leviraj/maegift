(function () {
  'use strict';
  const S = window.STORY, $ = (s) => document.querySelector(s);
  if (!S || !S.threads) { document.body.textContent = 'story.js failed to load.'; return; }
  const app = $('#app'), rowsEl = $('#rows'), feed = $('#feed'), dock = $('#dock'), subEl = $('#peerSub'), sheetBody = $('#sheetBody');
  const KEY = 'mae.msgr.v3', MAX = 300, GROUP_MS = 300000, CANCEL = {};
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pad = (n) => String(n).padStart(2, '0');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- clock: the phone's local time (?date=YYYY-MM-DD&hour=H&theme=xmas to preview) ---------- */
  const qs = new URLSearchParams(location.search);
  function now() {
    const d = new Date(), q = (qs.get('date') || '').split('-').map(Number);
    if (q.length === 3 && q[0]) d.setFullYear(q[0], q[1] - 1, q[2]);
    if (qs.get('hour')) d.setHours(+qs.get('hour'));
    return d;
  }
  const dkey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function period() { const h = now().getHours(); return h >= 5 && h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 22 ? 'evening' : 'night'; }
  function unlocked(sc) {
    const d = now(), k = dkey(d);
    if (sc.unlock > k) return false;
    return !(sc.unlock === k && sc.at && pad(d.getHours()) + ':' + pad(d.getMinutes()) < sc.at);
  }
  const fmtTime = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const prettyDate = (k) => new Date(k + 'T12:00:00').toLocaleDateString([], { month: 'long', day: 'numeric' });
  function fmtDay(ts) {
    const k = dkey(new Date(ts)), n = now();
    if (k === dkey(n)) return 'Today';
    if (k === dkey(new Date(n.getTime() - 864e5))) return 'Yesterday';
    return new Date(ts).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  }
  const listTime = (ts) => { const k = dkey(new Date(ts)), n = now(); return k === dkey(n) ? fmtTime(ts) : k === dkey(new Date(n.getTime() - 864e5)) ? 'Yesterday' : new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' }); };

  /* ---------- helpers ---------- */
  const name = () => (S.config && S.config.userName) || 'you';
  function resolve(t) {
    if (t && typeof t === 'object') t = t[period()] || t.default;
    return String(t == null ? '' : t).replace(/\{name\}/g, name()).replace(/\{from\}/g, (S.config && S.config.senderName) || '');
  }
  const mem = (id) => (has(S.members, id) ? S.members[id] : { name: id, color: '#8b93a7', avatar: { emoji: '?' } });
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function avatar(id, size) {
    const th = has(S.threads, id) && S.threads[id].type === 'group' ? S.threads[id] : null, g = !!th, m = g ? { color: th.color || '#c0453b', avatar: { emoji: th.emoji || S.groupEmoji } } : mem(id), a = el('span', 'av');
    a.style.setProperty('--s', size + 'px'); a.style.setProperty('--c', m.color);
    if (m.avatar && m.avatar.img) a.style.backgroundImage = 'url(' + m.avatar.img + ')'; else a.textContent = (m.avatar && m.avatar.emoji) || '?';
    return a;
  }
  const L = (who, text) => ({ who, text });
  const sceneById = (id, sid) => S.threads[id].scenes.find((s) => s.id === sid);
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const stickerById = (id) => (S.stickers || []).find((x) => x.id === id);

  /* ---------- state ---------- */
  const freshThread = () => ({ messages: [], done: {}, cur: null });
  function freshState() { const t = {}; for (const id in S.threads) t[id] = freshThread(); return { threads: t, picks: [], tally: {}, liked: {}, seen: 0 }; }
  function cleanMsg(m) {
    if (!m || typeof m.who !== 'string' || typeof m.text !== 'string' || !Number.isFinite(m.ts)) return null;
    const o = { id: typeof m.id === 'string' ? m.id : newId(), who: m.who, text: m.text.slice(0, 1000), ts: m.ts };
    if (m.react === true) o.react = true;
    if (['sticker', 'voice', 'poll', 'card', 'letter', 'chapter', 'song'].includes(m.type)) o.type = m.type;
    for (const k of ['sticker', 'voiceId', 'pollId', 'card', 'songId']) if (typeof m[k] === 'string' && m[k].length < 40) o[k] = m[k];
    if (Number.isInteger(m.vote)) o.vote = m.vote;
    if (m.opened === true) o.opened = true;
    return o;
  }
  function validCur(id, c) {
    if (!c || typeof c !== 'object') return null;
    const sc = sceneById(id, c.scene);
    if (!sc || !Number.isInteger(c.idx) || c.idx < 0 || c.idx > sc.steps.length) return null;
    if (c.waiting && !(sc.steps[c.idx] && sc.steps[c.idx].type === 'choices')) return null;
    return { scene: c.scene, idx: c.idx, waiting: !!c.waiting };
  }
  function load() {
    const f = freshState();
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!d || !d.threads) return f;
      f.picks = Array.isArray(d.picks) ? d.picks.slice(-60) : []; f.tally = d.tally && typeof d.tally === 'object' ? d.tally : {};
      f.liked = d.liked && typeof d.liked === 'object' ? d.liked : {}; f.seen = Number.isInteger(d.seen) ? d.seen : 0;
      for (const id in f.threads) {
        const s = d.threads[id];
        if (!s || !Array.isArray(s.messages)) continue;
        f.threads[id] = { messages: s.messages.map(cleanMsg).filter(Boolean).slice(-MAX), done: s.done && typeof s.done === 'object' ? s.done : {}, cur: validCur(id, s.cur) };
      }
    } catch (e) {}
    return f;
  }
  let state = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 3, storyVersion: S.version, threads: state.threads, picks: state.picks, tally: state.tally, liked: state.liked, seen: state.seen })); } catch (e) {} }
  const nextScene = (id) => S.threads[id].scenes.find((sc) => !state.threads[id].done[sc.id] && unlocked(sc) && !(sc.until && dkey(now()) >= sc.until));
  const visible = (id) => !S.threads[id].secret || state.threads[id].messages.length || state.threads[id].cur || !!nextScene(id);
  function pendingInfo(id) {
    const t = state.threads[id];
    if (t.cur && t.cur.waiting) return { n: 1, turn: true };
    const sc = t.cur ? sceneById(id, t.cur.scene) : nextScene(id);
    if (!sc) return { n: 0 };
    let n = 0, peek = null;
    for (let i = t.cur ? t.cur.idx : 0; i < sc.steps.length; i++) {
      const s = sc.steps[i];
      if (s.type === 'choices') break;
      if (s.type === 'say' && (!s.only || s.only.includes(period()))) { n++; if (!peek) peek = s; }
    }
    return { n: Math.max(n, 1), peek };
  }

  /* ---------- themes: normal / eve / xmas / ny, chosen by date ---------- */
  let theme = 'normal';
  const seenKey = 'mae.themeSeen';
  function themeFor() { const k = dkey(now()), f = qs.get('theme'); return (S.themes || []).find((t) => (f ? t.id === f : t.date ? t.date === k : t.from <= k && k <= t.to)) || { id: 'normal' }; }
  function buildLights() {
    const box = $('#lights'); box.replaceChildren();
    if (theme !== 'eve' && theme !== 'xmas') return;
    const cols = ['#ff5a5a', '#ffd36e', '#5affb0', '#6ab7ff', '#ff8fd6'];
    for (let i = 0; i < 12; i++) {
      const b = el('button', 'bulb'); b.type = 'button'; b.setAttribute('aria-label', 'Light'); b.dataset.c = String(i % cols.length);
      b.style.setProperty('--bc', cols[i % cols.length]); b.style.setProperty('--k', String(i));
      b.addEventListener('click', () => {
        b.dataset.c = String((+b.dataset.c + 1) % cols.length); b.style.setProperty('--bc', cols[+b.dataset.c]);
        b.classList.remove('swing'); void b.offsetWidth; b.classList.add('swing');
        const r = b.getBoundingClientRect(); fx.burst(r.left + 6, r.top + 14, cols[+b.dataset.c], 8, 's');
      });
      box.appendChild(b);
    }
  }
  function splash(t) {
    $('#splashSub').textContent = t.sub || ''; $('#splashTitle').textContent = t.title || '';
    const sp = $('#splash'), go = $('#splashGo'); sp.classList.add('show'); document.body.classList.add('overfx');
    go.hidden = !t.fireworks; go.textContent = t.button || 'Continue';
    const close = () => { sp.classList.remove('show'); document.body.classList.remove('overfx'); };
    go.onclick = close;
    if (t.fireworks) { let n = 0; const loop = () => { if (!sp.classList.contains('show')) return; fx.launchRandom(); setTimeout(loop, n++ < 14 ? 380 : 1600); }; setTimeout(loop, 300); }
    else { setTimeout(close, reduce ? 1200 : 2800); if (!reduce) setTimeout(() => fx.burst(innerWidth / 2, innerHeight / 2, '#ffd36e', 40, 's'), 500); }
  }
  function applyTheme(initial) {
    const t = themeFor();
    if (t.id === theme && !initial) return;
    theme = t.id; document.body.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--bg1').trim() || '#0b1026';
    buildLights(); fx.setTheme(theme);
    if (theme !== 'normal') {
      let seen = ''; try { seen = localStorage.getItem(seenKey) || ''; } catch (e) {}
      const list = seen.split(',');
      if (qs.get('date') || qs.get('theme') || !list.includes(theme)) { try { localStorage.setItem(seenKey, list.concat(theme).join(',')); } catch (e) {} splash(t); }
    }
  }

  /* ---------- ambient particles: snow / embers / glitter. tap = burst, drag in New Year = sparkler ---------- */
  const fx = (function () {
    const cv = $('#fx'), cx = cv.getContext && cv.getContext('2d');
    let W = 0, H = 0, parts = [], th = 'normal', wind = 0, down = false, last = 0;
    const PAL = { normal: ['#ffffff', '#cfd6ff'], eve: ['#ffe2b0', '#ffb454', '#fff1d6'], xmas: ['#ffffff', '#f6d365', '#ffd1d1'], ny: ['#e3d9ff', '#cdbcff', '#ffffff', '#ffd1f0', '#b79cff'] };
    const LAV = ['#cdbcff', '#e3d9ff', '#ffffff', '#ffd1f0', '#b79cff', '#ffe08a'], TYPES = ['peony', 'ring', 'willow', 'heart', 'spark', 'double'];
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    function size() { if (!cx) return; const r = window.devicePixelRatio || 1; W = innerWidth; H = innerHeight; cv.width = W * r; cv.height = H * r; cx.setTransform(r, 0, 0, r, 0, 0); }
    function burst(x, y, color, n, kind) {
      if (reduce || !cx) return;
      for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(1.5, 4.5); parts.push({ k: kind === 'h' ? 'h' : 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'h' ? 2.2 : 0.5), g: kind === 'h' ? -0.02 : 0.06, life: rand(40, 85), max: 85, c: color || pick(PAL[th]), r: rand(1.5, 3.2), sz: rand(12, 22) }); }
    }
    function explode(x, y, type) {
      if (reduce || !cx) return;
      const add = (vx, vy, o) => parts.push(Object.assign({ k: 's', x, y, vx, vy, g: 0.05, dr: 0.985, tr: true, life: rand(60, 90), max: 90, c: pick(LAV), r: rand(1.6, 2.8) }, o));
      if (type === 'ring') for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; add(Math.cos(a) * 4.6, Math.sin(a) * 4.6); }
      else if (type === 'willow') for (let i = 0; i < 40; i++) { const a = rand(0, 6.283), v = rand(1.5, 3.6); add(Math.cos(a) * v, Math.sin(a) * v, { g: 0.035, life: rand(110, 150), max: 150, c: '#ffe08a' }); }
      else if (type === 'heart') for (let i = 0; i < 46; i++) { const t = i / 46 * 6.283; add(16 * Math.pow(Math.sin(t), 3) * 0.27, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.27, { g: 0.02, dr: 1, life: rand(80, 100), max: 100, c: '#ffb3e6' }); }
      else if (type === 'spark') for (let i = 0; i < 70; i++) { const a = rand(0, 6.283), v = rand(1, 6); add(Math.cos(a) * v, Math.sin(a) * v, { g: 0.07, life: rand(35, 55), max: 55, r: rand(1, 1.8), tr: false }); }
      else if (type === 'double') for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; add(Math.cos(a) * 5, Math.sin(a) * 5, { c: '#cdbcff' }); add(Math.cos(a) * 2.6, Math.sin(a) * 2.6, { c: '#ffffff' }); }
      else for (let i = 0; i < 52; i++) { const a = rand(0, 6.283), v = rand(2, 5.5); add(Math.cos(a) * v, Math.sin(a) * v); }
    }
    function launch(x, y, type) { if (reduce || !cx) return; parts.push({ k: 'r', x: x + rand(-25, 25), y: H + 10, vx: 0, vy: -rand(11, 14), ty: y, type: type || pick(TYPES), life: 240, max: 240 }); }
    const launchRandom = () => launch(rand(W * 0.12, W * 0.88), rand(H * 0.15, H * 0.5));
    function confetti() { if (reduce || !cx) return; const cols = ['#cdbcff', '#ffd1f0', '#ffffff', '#b79cff', '#ffe08a']; for (let i = 0; i < 70; i++) parts.push({ k: 'c', x: rand(0, W), y: -10, vx: rand(-1.5, 1.5), vy: rand(2, 5), g: 0.03, life: 140, max: 140, c: pick(cols), w: rand(5, 9), rot: rand(0, 6), vr: rand(-.2, .2) }); }
    function flake() { parts.push({ k: 'f', x: rand(0, W), y: -8, vx: rand(-.3, .3), vy: rand(.4, 1.3), r: rand(1.4, 3.6), c: pick(PAL[th]), a: rand(.35, .9), w: rand(0, 6) }); }
    function frame() {
      requestAnimationFrame(frame);
      if (document.hidden || !cx) return;
      cx.clearRect(0, 0, W, H);
      let flakes = 0; for (const p of parts) if (p.k === 'f') flakes++;
      if (flakes < (th === 'ny' ? 26 : 42) && Math.random() < .25) flake();
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i], ox = p.x, oy = p.y;
        if (p.k === 'f') { p.w += .03; p.x += p.vx + Math.sin(p.w) * .4 + wind; p.y += p.vy * (th === 'ny' ? .7 : 1); cx.globalAlpha = p.a; cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.28); cx.fill(); if (p.y > H + 10 || p.x < -20 || p.x > W + 20) parts.splice(i, 1); continue; }
        if (p.k === 'r') {   // firework rocket
          p.y += p.vy; p.vy *= 0.985; p.life--;
          cx.globalAlpha = 1; cx.strokeStyle = '#ffffff'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(ox, oy + 10); cx.lineTo(p.x, p.y); cx.stroke();
          if (p.y <= p.ty || p.vy > -2 || p.life <= 0) { explode(p.x, p.y, p.type); parts.splice(i, 1); }
          continue;
        }
        p.life--; p.x += p.vx; p.y += p.vy; p.vy += p.g; if (p.dr) { p.vx *= p.dr; p.vy *= p.dr; } if (p.k === 'c') { p.rot += p.vr; p.vx *= .99; }
        if (p.life <= 0 || p.y > H + 20) { parts.splice(i, 1); continue; }
        cx.globalAlpha = Math.max(0, Math.min(1, p.life / 40)); cx.fillStyle = p.c;
        if (p.k === 'h') { cx.font = p.sz + 'px serif'; cx.textAlign = 'center'; cx.fillText('♥', p.x, p.y); }
        else if (p.k === 'c') { cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillRect(-p.w / 2, -2, p.w, 4); cx.restore(); }
        else if (p.tr) { cx.strokeStyle = p.c; cx.lineWidth = p.r; cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(p.x, p.y); cx.stroke(); }
        else { cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 6.28); cx.fill(); }
      }
      cx.globalAlpha = 1;
    }
    function scatter(x, y) { for (const p of parts) if (p.k === 'f') { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy); if (d < 110) { p.vx += dx / (d + 1) * 3; p.vy += dy / (d + 1) * 1.5 - 1; } } }
    function tapAt(e) {
      const av = e.target.closest && e.target.closest('.av');
      if (av) { burst(e.clientX, e.clientY, getComputedStyle(av).getPropertyValue('--c').trim(), 7, 'h'); return; }
      if (e.target.closest && e.target.closest('button,a,.opt,.bw,.post,.paper,#letter,#wait,.members')) return;
      scatter(e.clientX, e.clientY);
      if (th === 'ny') launch(e.clientX, e.clientY);
      else { burst(e.clientX, e.clientY, th === 'normal' ? '#ff7ab8' : '#f6d365', 6, 'h'); burst(e.clientX, e.clientY, null, 8, 's'); }
    }
    if (cx) { size(); addEventListener('resize', size); requestAnimationFrame(frame); }
    document.addEventListener('pointerdown', (e) => { down = true; tapAt(e); });
    document.addEventListener('pointerup', () => { down = false; });
    document.addEventListener('pointermove', (e) => { if (down && th === 'ny' && Date.now() - last > 40) { last = Date.now(); burst(e.clientX, e.clientY, pick(LAV), 2, 's'); } });
    addEventListener('deviceorientation', (e) => { if (e.gamma != null) wind = Math.max(-1, Math.min(1, e.gamma / 45)) * .8; });
    return { burst, confetti, launch, launchRandom, setTheme(t) { th = t; parts = parts.filter((p) => p.k !== 'f'); } };
  })();

  /* ---------- home: hero, advent strip, chat list, toasts ---------- */
  const typing = {}, verbs = {}, runs = {}, queues = {};
  let view = null, gen = 0, introDone = false, tab = 'chats';
  const days = () => S.days || [];
  function todayDay() { const k = dkey(now()); let d = days().find((x) => x.date === k); if (!d) for (const x of days()) if (x.date < k) d = x; return d || days()[0]; }
  const isDone = (d) => !!state.threads[d.thread].done[d.scene];
  function renderHero() {
    const hero = $('#hero'), d = todayDay(); hero.replaceChildren();
    if (!d) { hero.hidden = true; return; }
    hero.hidden = false;
    const n = days().indexOf(d) + 1, done = isDone(d);
    hero.append(el('div', 'hero-k', 'Day ' + n + ' of ' + days().length + (done ? ' · done ✓' : ' · today')), el('div', 'hero-t', resolve(d.title)), el('p', 'hero-s', resolve(d.teaser || '')));
    const b = el('button', 'hero-b', done ? 'Open the chat' : 'Open today’s episode'); b.type = 'button';
    b.addEventListener('click', () => { location.hash = '#/t/' + d.thread; }); hero.appendChild(b);
    if (done && d === days()[days().length - 1]) { const f = el('button', 'hero-b alt', '💜 Final note'); f.type = 'button'; f.addEventListener('click', showFinale); hero.appendChild(f); }
  }
  function renderAdvent() {
    const box = $('#advent'), k = dkey(now()); box.replaceChildren();
    days().forEach((d, i) => {
      const st = d.date > k ? 'locked' : d.date === k ? 'today' : isDone(d) ? 'done' : 'open';
      const b = el('button', 'dot ' + st, st === 'done' ? '✓' : String(i + 1)); b.type = 'button'; b.setAttribute('aria-label', 'Day ' + (i + 1));
      b.addEventListener('click', () => { if (st === 'locked') toast({ title: 'Day ' + (i + 1), text: 'Opens on ' + prettyDate(d.date) + ' ✨', who: 'group' }); else location.hash = '#/t/' + d.thread; });
      box.appendChild(b);
    });
  }
  const lastReal = (msgs) => { for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].type !== 'chapter') return msgs[i]; return null; };
  function renderList() {
    rowsEl.replaceChildren();
    const ids = Object.keys(S.threads).filter(visible).sort((a, b) => (S.threads[b].pinned ? 1 : 0) - (S.threads[a].pinned ? 1 : 0));
    ids.forEach((id, i) => {
      const th = S.threads[id], grp = th.type === 'group', lastM = lastReal(state.threads[id].messages), pend = pendingInfo(id);
      let prev, cls = 'cprev';
      if (typing[id]) { prev = (grp ? mem(typing[id]).name + ' ' : '') + 'is ' + (verbs[id] || 'typing') + '…'; cls += ' typ'; }
      else if (pend.turn) { prev = 'Your turn ↩'; cls += ' new'; }
      else if (pend.n) { prev = (grp && pend.peek ? mem(pend.peek.who).name + ': ' : '') + (pend.peek ? previewOf(pend.peek) : 'New message'); cls += ' new'; }
      else if (lastM) prev = (lastM.who === 'me' ? 'You: ' : grp ? mem(lastM.who).name + ': ' : '') + lastM.text;
      else prev = 'No messages yet';
      const row = el('button', 'crow' + (!introDone ? ' slidein' : '')); row.type = 'button'; row.style.setProperty('--i', String(i));
      const meta = el('span', 'cmeta'), l1 = el('span', 'cl1'), l2 = el('span', 'cl2'), nm = el('span', 'cname', grp ? (th.title || S.groupName) : mem(th.with).name);
      if (th.pinned) nm.appendChild(el('span', 'pin', '📌'));
      l1.append(nm, el('span', 'ctime', lastM ? listTime(lastM.ts) : pend.n ? 'now' : '')); l2.appendChild(el('span', cls, prev));
      if (pend.n) l2.appendChild(el('span', 'badge', pend.turn ? '1' : pend.n > 9 ? '9+' : String(pend.n)));
      meta.append(l1, l2); row.append(avatar(grp ? id : th.with, 50), meta);
      row.addEventListener('click', () => { location.hash = '#/t/' + id; });
      rowsEl.appendChild(row);
    });
    introDone = true;
  }
  const previewOf = (s) => (s.sticker ? 'Sticker' : s.voice ? '🎤 Voice note' : s.poll ? '📊 Poll' : s.card ? '✨ New card' : s.song ? '🎵 A song for you' : s.letter ? '💌 A letter for you' : resolve(s.text));
  function toast(o) {
    const t = el('div', 'toast'), box = el('span');
    box.append(el('b', null, o.title), el('em', null, o.text)); t.append(avatar(o.who || 'group', 34), box);
    t.addEventListener('click', () => { if (o.id) location.hash = '#/t/' + o.id; t.remove(); });
    $('#toasts').appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, 3800);
  }
  function arrivalToasts() {
    const d = todayDay(), ids = Object.keys(S.threads).filter(visible).filter((id) => pendingInfo(id).n && !pendingInfo(id).turn);
    ids.sort((a, b) => (d && b === d.thread) - (d && a === d.thread));
    ids.slice(0, 3).forEach((id, i) => setTimeout(() => {
      const th = S.threads[id], p = pendingInfo(id), who = th.type === 'group' ? (p.peek ? p.peek.who : 'group') : th.with;
      toast({ id, who, title: th.type === 'group' ? (th.title || S.groupName) : mem(th.with).name, text: p.peek ? previewOf(p.peek) : 'New message' });
    }, 1700 + i * 900));
  }
  function refresh() { renderList(); renderHero(); renderAdvent(); if (view) renderDock(); if (tab === 'moments') renderMoments(); updateDots(); }

  /* ---------- chat view ---------- */
  let last = null, lastDay = null, typingRow = null, stick = true, ignoreUntil = 0;
  const nearBottom = () => feed.scrollHeight - feed.scrollTop - feed.clientHeight < 120;
  function scrollBottom(smooth) { stick = true; requestAnimationFrame(() => { ignoreUntil = Date.now() + (smooth ? 450 : 60); feed.scrollTo({ top: feed.scrollHeight, behavior: smooth && !reduce ? 'smooth' : 'auto' }); }); }
  feed.addEventListener('scroll', () => { if (Date.now() >= ignoreUntil) stick = nearBottom(); }, { passive: true });
  const insert = (n) => feed.insertBefore(n, typingRow);
  const isGroup = () => S.threads[view.id].type === 'group';

  function setReact(bw, on) {
    const cur = bw.querySelector('.react');
    if (on && !cur) { bw.appendChild(el('span', 'react', '💜')); bw.classList.add('reacted'); } else if (!on && cur) { cur.remove(); bw.classList.remove('reacted'); }
  }
  /* poll / card / letter bubbles */
  function pollEl(msg) {
    const p = S.polls[msg.pollId], box = el('div', 'poll'), voted = Number.isInteger(msg.vote), counts = p.votes.slice();
    if (voted) counts[msg.vote]++;
    const tot = counts.reduce((a, b) => a + b, 0); box.appendChild(el('b', 'pq', p.q));
    p.options.forEach((o, i) => {
      const b = el('button', 'popt' + (voted && msg.vote === i ? ' mine' : '')); b.type = 'button'; b.disabled = voted;
      if (voted) { const bar = el('span', 'pbar'); bar.style.width = Math.round(counts[i] / tot * 100) + '%'; b.appendChild(bar); }
      b.appendChild(el('span', 'ptxt', o)); if (voted) b.appendChild(el('span', 'pct', String(counts[i])));
      b.addEventListener('click', () => votePoll(msg, i, box)); box.appendChild(b);
    });
    box.appendChild(el('small', 'psub', voted ? tot + ' votes' : 'Tap to vote'));
    return box;
  }
  function votePoll(msg, i, box) {
    if (Number.isInteger(msg.vote) || !view) return;
    const p = S.polls[msg.pollId], id = view.id;
    msg.vote = i; state.picks.push({ t: id, s: 'poll', l: p.options[i] }); save(); box.replaceWith(pollEl(msg));
    const r = (p.react || {})[i] || (p.react || {})._; if (r) (queues[id] = queues[id] || []).push(r); pump(id);
  }
  function updateCd(n) {
    const d = now(), t = new Date(d.getFullYear() + (d.getMonth() === 0 ? 0 : 1), 0, 1), ms = t - d;
    if (ms <= 0) { n.textContent = '🎉 Happy New Year!'; return; }
    const s = Math.floor(ms / 1000), dd = Math.floor(s / 86400);
    n.textContent = (dd ? dd + 'd ' : '') + pad(Math.floor(s % 86400 / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60);
  }
  setInterval(() => document.querySelectorAll('.cd[data-ny]').forEach(updateCd), 1000);
  function cardEl(msg) {
    const c = S.cards[msg.card], box = el('div', 'card'); box.appendChild(el('b', 'ctitle', c.title));
    if (msg.card === 'countdown') { const t = el('div', 'cd'); t.dataset.ny = '1'; box.appendChild(t); updateCd(t); box.appendChild(el('small', null, "until midnight on your phone's clock")); }
    else if (msg.card === 'recap') {
      const all = Object.values(state.threads).flatMap((t) => t.messages), mine = all.filter((m) => m.who === 'me');
      const first = all.reduce((a, m) => Math.min(a, m.ts), Infinity), dd = Math.max(1, Math.round((now().getTime() - first) / 864e5) + 1), g = el('div', 'stats');
      for (const [n, l] of [[dd, 'days together'], [mine.length, 'choices you made'], [all.filter((m) => m.react).length, '💜 reactions'], [Object.keys(state.tally.clue || {}).length, 'clues found']]) { const x = el('div', 'stat'); x.append(el('b', null, String(n)), el('span', null, l)); g.appendChild(x); }
      box.appendChild(g); const pk = state.picks.slice(-6);
      if (pk.length) { box.appendChild(el('small', null, 'Things you picked')); const row = el('div', 'tags'); pk.forEach((x) => row.appendChild(el('span', 'tag', x.l))); box.appendChild(row); }
    }
    return box;
  }
  function songEl(msg) {
    const sg = (S.songs || {})[msg.songId], b = el('button', 'songcard'); b.type = 'button'; if (!sg) { b.textContent = '🎵 Song'; return b; }
    const t = el('span'); t.append(el('b', null, sg.title), el('small', null, sg.by + ' · tap to watch and listen')); b.append(el('span', 'sic', '🎵'), t);
    b.addEventListener('click', () => openStage(msg.songId)); return b;
  }
  function letterEl(msg) {
    const b = el('button', 'envcard'); b.type = 'button';
    b.append(el('span', 'envic', '💌'), el('span', null, msg.opened ? 'A letter for you · open again' : 'A letter for you · tap to open'));
    b.addEventListener('click', () => { msg.opened = true; save(); openLetter(); }); return b;
  }
  /* voice notes: one at a time, audio created inside the tap so phones allow it */
  const voiceData = (msg) => (msg.voiceId && S.voices && has(S.voices, msg.voiceId) ? S.voices[msg.voiceId] : null);
  let current = null;
  const fmtDur = (n) => { n = Math.max(0, Math.round(n || 0)); return Math.floor(n / 60) + ':' + pad(n % 60); };
  function voiceEl(v) {
    const box = el('div', 'voice'), row = el('div', 'vrow'), btn = el('button', 'vplay', '▶'), track = el('div', 'track'), fill = el('div', 'fill'), thumb = el('div', 'thumb'),
      time = el('span', 'vtime', fmtDur(v.duration)), tb = el('button', 'vtx', 'Aa'), tx = el('div', 'vtext', resolve(v.transcript));
    btn.type = 'button'; btn.setAttribute('aria-label', 'Play voice note'); tb.type = 'button'; tx.hidden = true;
    track.append(fill, thumb); row.append(btn, track, time, tb); box.append(row, tx); tb.addEventListener('click', () => { tx.hidden = !tx.hidden; });
    let audio = null, playing = false, raf = 0, pending = 0, drag = false; const api = { pause };
    const total = () => (audio && isFinite(audio.duration) && audio.duration > 0 ? audio.duration : v.duration || 0);
    const frac = () => (audio && audio.readyState > 0 && total() ? audio.currentTime / total() : pending);
    function paint() { const f = Math.min(1, Math.max(0, frac())); fill.style.width = f * 100 + '%'; thumb.style.left = f * 100 + '%'; time.textContent = fmtDur(f > 0 ? total() * (1 - f) : total()); }
    function ensure() {
      if (audio) return audio; audio = new Audio(); audio.preload = 'metadata'; audio.src = v.audioSrc;
      audio.addEventListener('loadedmetadata', () => { if (pending && total()) audio.currentTime = pending * total(); paint(); });
      audio.addEventListener('ended', () => { pause(); audio.currentTime = 0; pending = 0; paint(); });
      audio.addEventListener('error', () => { pause(); btn.disabled = true; btn.textContent = '–'; tx.hidden = false; time.textContent = 'no audio'; });
      return audio;
    }
    function pause() { playing = false; cancelAnimationFrame(raf); if (audio) audio.pause(); btn.textContent = '▶'; if (current === api) current = null; paint(); }
    function tick() { paint(); if (playing) raf = requestAnimationFrame(tick); }
    btn.addEventListener('click', () => {
      if (playing) { pause(); return; }
      const a = ensure(); if (current && current !== api) current.pause(); current = api;
      const pr = a.play(); playing = true; btn.textContent = '❚❚'; tick(); if (pr && pr.catch) pr.catch(() => pause());
    });
    const seekTo = (e) => { const r = track.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); if (audio && audio.readyState > 0 && total()) audio.currentTime = f * total(); else { pending = f; ensure(); } paint(); };
    track.addEventListener('pointerdown', (e) => { drag = true; try { track.setPointerCapture(e.pointerId); } catch (_) {} seekTo(e); });
    track.addEventListener('pointermove', (e) => { if (drag) seekTo(e); });
    ['pointerup', 'pointercancel'].forEach((t) => track.addEventListener(t, () => { drag = false; }));
    return box;
  }

  function addMessage(msg, animate) {
    const near = stick || nearBottom(), dk = dkey(new Date(msg.ts));
    if (dk !== lastDay) { insert(el('div', 'divider', fmtDay(msg.ts))); lastDay = dk; last = null; }
    if (msg.type === 'chapter') { const c = el('div', 'chapter'); c.append(el('small', null, msg.text.split('|')[0]), el('b', null, msg.text.split('|')[1] || '')); insert(c); last = null; if (near) scrollBottom(animate); return; }
    const me = msg.who === 'me', grp = isGroup(), grouped = !!last && last.who === msg.who && msg.ts - last.ts < GROUP_MS;
    if (grouped) last.timeEl.classList.add('hide');
    const row = el('div', 'row ' + (me ? 'me' : 'other') + (grouped ? ' grouped' : '') + (animate ? ' enter' : '')); row.dataset.id = msg.id;
    if (!me) { row.style.setProperty('--c', mem(msg.who).color); if (grp) row.appendChild(grouped ? el('span', 'spacer') : avatar(msg.who, 30)); }
    const body = el('div', 'body'); if (!me && grp && !grouped) body.appendChild(el('div', 'name', mem(msg.who).name));
    const line = el('div', 'line'), time = el('span', 'time', fmtTime(msg.ts)), bw = el('div', 'bw');
    const st = msg.type === 'sticker' ? stickerById(msg.sticker) : null, vd = msg.type === 'voice' ? voiceData(msg) : null;
    if (msg.type === 'poll' || msg.type === 'card' || msg.type === 'letter' || msg.type === 'song') { const b = el('div', 'bubble cardb'); b.appendChild(msg.type === 'poll' ? pollEl(msg) : msg.type === 'card' ? cardEl(msg) : msg.type === 'song' ? songEl(msg) : letterEl(msg)); bw.appendChild(b); }
    else if (st) { const sk = el('div', 'sticker'); sk.append(el('div', 'se', st.emoji), el('div', 'sl', st.label)); bw.appendChild(sk); }
    else { const b = el('div', 'bubble' + (vd ? ' vb' : '')); if (vd) b.appendChild(voiceEl(vd)); else b.appendChild(el('span', null, msg.type === 'voice' ? '🎤 Voice note' : msg.text)); bw.appendChild(b); }
    setReact(bw, !!msg.react); line.append(bw, time); body.appendChild(line); row.appendChild(body); insert(row);
    last = { who: msg.who, ts: msg.ts, timeEl: time }; if (near || me) scrollBottom(animate);
  }
  function peerSub() { const th = S.threads[view.id]; return th.type === 'group' ? th.subtitle || '' : resolve(mem(th.with).status); }
  function showTyping(who, verb) {
    hideTyping(); verb = verb || 'typing';
    const m = mem(who), grp = isGroup(), row = el('div', 'row other typing'), body = el('div', 'body'); row.style.setProperty('--c', m.color);
    const dots = el('div', 'bubble dots'); dots.append(el('i'), el('i'), el('i'));
    if (grp) { row.appendChild(avatar(who, 30)); body.appendChild(el('div', 'name', m.name + ' is ' + verb + '…')); }
    body.appendChild(dots); row.appendChild(body); feed.appendChild(row); typingRow = row;
    subEl.textContent = m.name + ' is ' + verb + '…'; subEl.classList.add('typing'); if (stick) scrollBottom(true);
  }
  function hideTyping() { if (typingRow) { typingRow.remove(); typingRow = null; } if (view) { subEl.textContent = peerSub(); subEl.classList.remove('typing'); } }
  function setTyping(id, who, verb) {
    if (who) { typing[id] = who; verbs[id] = verb || 'typing'; } else { delete typing[id]; delete verbs[id]; }
    if (view && view.id === id) { if (who) showTyping(who, verb); else hideTyping(); }
    renderList();
  }
  function openChat(id) {
    const th = S.threads[id], grp = th.type === 'group';
    view = { id }; last = null; lastDay = null; typingRow = null; stick = true; feed.replaceChildren();
    $('#peerAv').replaceChildren(avatar(grp ? id : th.with, 40)); $('#peerName').textContent = grp ? (th.title || S.groupName) : mem(th.with).name;
    subEl.textContent = peerSub(); subEl.classList.remove('typing');
    for (const m of state.threads[id].messages) addMessage(m, false);
    scrollBottom(false); if (typing[id]) showTyping(typing[id], verbs[id]);
    app.classList.add('chatting'); renderDock(); pump(id);
  }
  function closeChat() { setTray(false); view = null; typingRow = null; app.classList.remove('chatting'); dock.replaceChildren(); refresh(); }

  /* ---------- playback engine ---------- */
  const wait = async (ms, g) => { await sleep(ms); if (g !== gen) throw CANCEL; };
  function push(id, msg) {
    msg.id = msg.id || newId(); const t = state.threads[id]; t.messages.push(msg);
    if (t.messages.length > MAX) t.messages.splice(0, t.messages.length - MAX);
    if (view && view.id === id) addMessage(msg, true); renderList();
  }
  async function say(id, line, g) {
    let extra, verb = 'typing', ms;
    if (line.sticker) { const st = stickerById(line.sticker); if (!st) return; extra = { type: 'sticker', sticker: st.id, text: 'Sticker · ' + st.label }; ms = 900; }
    else if (line.poll) { if (!(S.polls || {})[line.poll]) return; extra = { type: 'poll', pollId: line.poll, text: '📊 Poll' }; ms = 1000; }
    else if (line.card) { if (!(S.cards || {})[line.card]) return; extra = { type: 'card', card: line.card, text: '✨ ' + S.cards[line.card].title }; ms = 900; }
    else if (line.song) { const sg = (S.songs || {})[line.song]; if (!sg) return; extra = { type: 'song', songId: line.song, text: '🎵 ' + sg.title }; ms = 1400; }
    else if (line.letter) { extra = { type: 'letter', text: '💌 A letter for you' }; verb = 'writing'; ms = 2200; }
    else if (line.voice) { if (!(S.voices || {})[line.voice]) return; extra = { type: 'voice', voiceId: line.voice, text: '🎤 Voice note' }; verb = 'recording'; ms = 1600; }
    else { const text = resolve(line.text); if (!text) return; extra = { text }; ms = Math.min(2600, Math.max(700, 450 + text.length * 32)); }
    await wait(line.pause != null ? line.pause : rand(260, 620), g);
    setTyping(id, line.who, verb); await wait(line.typing != null ? line.typing : ms, g); setTyping(id, null);
    push(id, Object.assign({ who: line.who, ts: now().getTime() }, extra));
    if (line.clue) {   // a clue in the secret Operation Mae arc
      const c = (state.tally.clue = state.tally.clue || {}); c[line.clue] = 1; save();
      push(id, { who: 'system', type: 'chapter', text: 'Operation Mae|Clue ' + Object.keys(c).length + ' of ' + (S.clueTotal || 7) + ' found', ts: now().getTime() });
    }
  }
  const dayOf = (id, sid) => days().find((d) => d.thread === id && d.scene === sid);
  function endScene(id) {
    const t = state.threads[id]; if (!t.cur) return;
    t.done[t.cur.scene] = true; const d = dayOf(id, t.cur.scene); t.cur = null; save();
    if (d) { fx.confetti(); renderHero(); renderAdvent(); }
  }
  async function step(id, g) {
    const t = state.threads[id], c = t.cur, sc = sceneById(id, c.scene), s = sc && sc.steps[c.idx];
    if (!s) { endScene(id); return; }
    if (s.only && !s.only.includes(period())) { c.idx++; return; }
    const hit = (k) => { const [q, v] = k.split(':'); return !!(state.tally[q] || {})[v]; };   // remembers her earlier picks
    if ((s.when && !hit(s.when)) || (s.unless && hit(s.unless)) || (s.before && dkey(now()) >= s.before) || (s.since && dkey(now()) < s.since)) { c.idx++; return; }
    if (s.type === 'say') { await say(id, s, g); c.idx++; save(); }
    else if (s.type === 'goto') { const i = sc.steps.findIndex((x) => x.type === 'label' && x.id === s.to); if (i < 0) endScene(id); else c.idx = i; }
    else if (s.type === 'choices') { c.waiting = true; save(); }
    else if (s.type === 'end') endScene(id);
    else if (s.type === 'verdict') {
      const tl = state.tally[s.quiz] || {}; let best = null, bn = -1;
      for (const k in tl) if (tl[k] > bn) { best = k; bn = tl[k]; }
      const res = ((S.quizzes || {})[s.quiz] || {}).results || {}, lines = res[best] || res._;
      c.idx++; save(); for (const l of lines || []) await say(id, l, g); save();
    } else c.idx++;
  }
  async function pump(id) {
    if (runs[id]) return;
    runs[id] = true; const g = gen, t = state.threads[id]; queues[id] = queues[id] || [];
    try {
      while (g === gen) {
        if (queues[id].length) { for (const l of queues[id].shift()) { await say(id, l, g); save(); } continue; }
        if (!t.cur) {
          const sc = nextScene(id); if (!sc) break;
          t.cur = { scene: sc.id, idx: 0, waiting: false }; save();
          const d = dayOf(id, sc.id);
          if (d) { await wait(500, g); push(id, { who: 'system', type: 'chapter', text: 'Day ' + (days().indexOf(d) + 1) + '|' + resolve(d.title), ts: now().getTime() }); await wait(700, g); }
        }
        if (t.cur.waiting) break;
        await step(id, g);
      }
    } catch (e) { if (e !== CANCEL) console.error(e); }
    finally { if (g === gen) { runs[id] = false; setTyping(id, null); refresh(); } }
  }

  /* ---------- tap-only dock: choices + stickers ---------- */
  function choose(id, o, card) {
    const t = state.threads[id];
    if (!t.cur || !t.cur.waiting || runs[id]) return;
    if (card) { card.classList.add('picked'); card.parentNode.classList.add('done'); const r = card.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, getComputedStyle(document.body).getPropertyValue('--accent').trim(), 16, 'h'); }
    t.cur.waiting = false;
    if (o.tag) { const [q, k] = o.tag.split(':'); (state.tally[q] = state.tally[q] || {})[k] = (state.tally[q][k] || 0) + 1; }
    state.picks.push({ t: id, s: t.cur.scene, l: o.label }); if (state.picks.length > 60) state.picks.shift();
    push(id, { who: 'me', text: o.say || o.label, ts: now().getTime() });
    const sc = sceneById(id, t.cur.scene), i = o.goto ? sc.steps.findIndex((x) => x.type === 'label' && x.id === o.goto) : -1;
    if (i >= 0) t.cur.idx = i; else t.cur.idx++;
    save(); setTimeout(() => pump(id), 250);
  }
  function renderDock() {
    dock.replaceChildren(); if (!view) return;
    const id = view.id, t = state.threads[id], c = t.cur; let status = '';
    if (!runs[id] && c && c.waiting) {
      const box = el('div', 'opts');
      (sceneById(id, c.scene).steps[c.idx].options || []).forEach((o, i) => { const b = el('button', 'opt', o.label); b.type = 'button'; b.style.setProperty('--i', String(i)); b.addEventListener('click', () => choose(id, o, b)); box.appendChild(b); });
      dock.appendChild(box);
    } else if (!runs[id] && !c && !nextScene(id)) status = '✓ You are all caught up';
    const tray = el('div', 'dockbar'), sb = el('button', 'st-btn', '😊'); sb.type = 'button'; sb.id = 'stBtn'; sb.setAttribute('aria-label', 'Stickers'); sb.addEventListener('click', () => setTray(!$('#tray')));
    tray.append(sb, el('span', 'done', status)); dock.appendChild(tray);
    if (stick) scrollBottom(false);
  }
  function setTray(open) {
    const cur = $('#tray'); if (cur) cur.remove(); const sb = $('#stBtn'); if (sb) sb.classList.toggle('on', open);
    if (!open || !view) return;
    const tray = el('div'); tray.id = 'tray';
    for (const st of S.stickers || []) { const b = el('button', 'st'); b.type = 'button'; b.append(el('span', 'se', st.emoji), el('span', 'sl', st.label)); b.addEventListener('click', () => sendSticker(view.id, st.id)); tray.appendChild(b); }
    dock.insertBefore(tray, dock.lastChild);
  }
  const lastPick = {};
  function pick(key, seqs) { if (!seqs || !seqs.length) return null; let i = Math.floor(Math.random() * seqs.length); if (seqs.length > 1 && i === lastPick[key]) i = (i + 1) % seqs.length; lastPick[key] = i; return seqs[i]; }
  const ownLines = (seqs, who) => (seqs || []).map((q) => q.filter((x) => x.who === who)).filter((l) => l.length);
  function stickerReply(id, st) {
    const th = S.threads[id], seqs = (S.stickerReplies || {})[st.mood];
    if (th.type === 'group') return pick('st:' + st.mood, seqs);
    const own = ownLines(seqs, th.with); if (own.length) return pick(id + ':st:' + st.mood, own);
    return pick(id + ':dst', ((S.dmSticker || {})[th.with] || []).map((t) => [L(th.with, t)]));
  }
  function sendSticker(id, stId) {
    const st = stickerById(stId); if (!st) return; setTray(false);
    push(id, { who: 'me', type: 'sticker', sticker: st.id, text: 'Sticker · ' + st.label, ts: now().getTime() }); save();
    const r = stickerReply(id, st); if (r) (queues[id] = queues[id] || []).push(r); pump(id);
  }

  /* double-tap a bubble = 💜 */
  let down = null, tap = { id: '', t: 0 };
  feed.addEventListener('pointerdown', (e) => { const r = e.target.closest('.row'); down = r && e.target.closest('.bubble,.sticker') && !e.target.closest('.dots,button,.track') ? { id: r.dataset.id, x: e.clientX, y: e.clientY } : null; });
  feed.addEventListener('pointerup', (e) => {
    const p = down; down = null; if (!p || Math.abs(e.clientX - p.x) > 10 || Math.abs(e.clientY - p.y) > 10) return;
    const n = Date.now();
    if (tap.id === p.id && n - tap.t < 320) {
      tap.id = ''; const m = state.threads[view.id].messages.find((x) => x.id === p.id), bw = feed.querySelector('.row[data-id="' + p.id + '"] .bw');
      if (m && bw) { if (m.react) delete m.react; else m.react = true; setReact(bw, !!m.react); save(); fx.burst(e.clientX, e.clientY, '#ff7ab8', 7, 'h'); }
    } else tap = { id: p.id, t: n };
  });

  /* ---------- tabs + Moments ---------- */
  const mfeed = $('#mfeed'), momDot = $('#momDot');
  const openMoments = () => (S.moments || []).filter(unlocked).sort((a, b) => (b.unlock + (b.at || '')).localeCompare(a.unlock + (a.at || '')));
  function renderMoments() {
    mfeed.replaceChildren(); const list = openMoments();
    if (!list.length) mfeed.appendChild(el('p', 'empty', 'Nothing here yet. Check back soon.'));
    for (const m of list) {
      const mm = mem(m.who), c = el('article', 'post'), head = el('div', 'phead'), art = el('div', 'art', m.art || '✨'), who = el('span', 'pwho');
      art.style.setProperty('--c', mm.color); who.append(el('b', null, mm.name), el('small', null, prettyDate(m.unlock))); head.append(avatar(m.who, 36), who);
      const liked = !!state.liked[m.id], lb = el('button', 'like' + (liked ? ' on' : ''), (liked ? '💜 ' : '🤍 ') + ((m.likes || 7) + (liked ? 1 : 0))); lb.type = 'button';
      lb.addEventListener('click', (e) => { if (state.liked[m.id]) delete state.liked[m.id]; else { state.liked[m.id] = 1; fx.burst(e.clientX, e.clientY, '#ff7ab8', 8, 'h'); } save(); renderMoments(); });
      c.append(head, art, el('p', 'pt', resolve(m.text)));
      for (const cm of m.comments || []) { const p = el('p', 'cmt'); p.append(el('b', null, mem(cm.who).name + ' '), document.createTextNode(resolve(cm.text))); c.appendChild(p); }
      if (m.song && (S.songs || {})[m.song]) { const wb = el('button', 'like on', '▶ Watch the song scene again'); wb.type = 'button'; wb.addEventListener('click', () => openStage(m.song)); c.appendChild(wb); c.appendChild(document.createTextNode(' ')); }
      c.appendChild(lb); mfeed.appendChild(c);
    }
  }
  function updateDots() { momDot.hidden = tab === 'moments' || openMoments().length <= state.seen; }
  function setTab(t) {
    tab = t; document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    $('#home').hidden = t !== 'chats'; mfeed.hidden = t !== 'moments';
    if (t === 'moments') { renderMoments(); state.seen = openMoments().length; save(); } updateDots();
  }
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

  /* ---------- profile sheet ---------- */
  function openProfile(id) {
    const gt = has(S.threads, id) && S.threads[id].type === 'group' ? S.threads[id] : null, g = !!gt, m = g ? { name: gt.title || S.groupName, status: gt.subtitle, bio: '' } : mem(id);
    sheetBody.replaceChildren(avatar(id, 96), el('h2', null, m.name), el('p', 'status', resolve(m.status)));
    if (m.bio) sheetBody.appendChild(el('p', 'bio', resolve(m.bio)));
    if (g) {
      const box = el('div', 'members');
      for (const k of (gt.members || Object.keys(S.members))) { if (!S.members[k] || S.members[k].hidden) continue; const b = el('button', 'mrow'); b.type = 'button'; b.append(avatar(k, 38), el('span', null, S.members[k].name)); b.addEventListener('click', () => openProfile(k)); box.appendChild(b); }
      sheetBody.appendChild(box);
    } else { const b = el('button', 'btn', 'Message'); b.type = 'button'; b.addEventListener('click', () => { closeProfile(); if (!view || view.id !== id) location.hash = '#/t/' + id; }); sheetBody.appendChild(b); }
    app.classList.add('profiling');
  }
  const closeProfile = () => app.classList.remove('profiling');
  $('#scrim').addEventListener('click', closeProfile);
  $('#peer').addEventListener('click', () => { if (view) openProfile(S.threads[view.id].type === 'group' ? view.id : S.threads[view.id].with); });

  /* ---------- animated letter ---------- */
  const lov = $('#letter'), ptext = $('#ptext'), signEl = $('#sign');
  let lrun = 0;
  (function () { const h = $('#hearts'); for (let i = 0; i < 18; i++) { const x = el('span', 'fh', i % 3 ? '💜' : '❄️'); x.style.left = rand(0, 100) + '%'; x.style.animationDelay = rand(0, 8) + 's'; x.style.animationDuration = rand(7, 13) + 's'; x.style.fontSize = rand(12, 26) + 'px'; h.appendChild(x); } })();
  function openLetter() { lrun++; lov.className = ''; ptext.replaceChildren(); signEl.textContent = ''; void lov.offsetWidth; lov.className = 'show'; }
  async function readLetter() {
    const r = lrun, Lt = S.letter || { lines: [] };
    lov.classList.add('opened'); await sleep(reduce ? 50 : 1100); if (r !== lrun) return;
    lov.classList.add('reading'); await sleep(reduce ? 50 : 700);
    for (const line of Lt.lines) { const p = el('p'); ptext.appendChild(p); for (const ch of resolve(line)) { if (r !== lrun) return; p.textContent += ch; if (!reduce) await sleep(34); } await sleep(reduce ? 0 : 500); }
    if (r !== lrun) return; signEl.textContent = '— ' + ((S.config && S.config.senderName) || ''); lov.classList.add('done'); fx.confetti();
  }
  $('#envelope').addEventListener('click', () => { if (!lov.classList.contains('opened')) readLetter(); });
  $('#lreplay').addEventListener('click', () => { openLetter(); setTimeout(readLetter, 500); });
  $('#lclose').addEventListener('click', () => { const done = lov.classList.contains('done'); lrun++; lov.className = ''; if (done && !(state.tally.finale || {}).seen) { (state.tally.finale = state.tally.finale || {}).seen = 1; save(); setTimeout(showFinale, 600); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeProfile(); closeStage(); if (lov.classList.contains('show')) { lrun++; lov.className = ''; } } });


  /* ---------- song scene stage: the animation runs in sync with the audio file (or on its own clock if there is none) ---------- */
  const stage = $('#stage'), stc = $('#stCanvas'), stx = stc.getContext && stc.getContext('2d');
  let st = null;
  const fmtT = (n) => Math.floor(n / 60) + ':' + pad(Math.floor(n % 60));
  function sizeStage() { if (!stx) return; const r = window.devicePixelRatio || 1; stc.width = innerWidth * r; stc.height = innerHeight * r; stx.setTransform(r, 0, 0, r, 0, 0); }
  addEventListener('resize', () => { if (st) sizeStage(); });
  const stDur = () => (st.audio && !st.errored && isFinite(st.audio.duration) && st.audio.duration > 0 ? st.audio.duration : st.song.duration);
  const stTime = () => (st.audio && !st.errored && st.audio.readyState > 0 ? st.audio.currentTime : st.t);
  function stIcon() { $('#stPlay').textContent = !st || st.playing ? '❚❚' : (st && stTime() >= stDur() - 0.2 ? '↻' : '▶'); }
  function stFrame(now) {
    if (!st) return;
    const dt = Math.min(0.1, (now - st.last) / 1000); st.last = now;
    if (st.playing && (st.errored || !st.audio || st.audio.readyState === 0)) st.t = Math.min(stDur(), st.t + dt);
    const t = stTime(), D = stDur(), sc = window.SCENES && window.SCENES[st.song.scene];
    if (sc && stx) sc(stx, t, D, innerWidth, innerHeight, { title: st.song.title, by: st.song.by, note: st.song.note });
    $('#stFill').style.width = Math.min(100, t / D * 100) + '%'; $('#stTime').textContent = fmtT(t) + ' / ' + fmtT(D);
    if (st.playing && t >= D - 0.05 && (st.errored || !st.audio || st.audio.readyState === 0 || st.audio.ended)) { st.playing = false; stIcon(); }
    st.raf = requestAnimationFrame(stFrame);
  }
  function openStage(id) {
    const song = (S.songs || {})[id]; if (!song) return;
    closeStage(); if (current) current.pause();
    st = { id, song, t: 0, last: performance.now(), playing: true, audio: null, errored: false, raf: 0 };
    stage.classList.add('show'); sizeStage(); $('#stNote').textContent = '';
    const a = new Audio(); a.preload = 'auto'; a.src = song.audioSrc; st.audio = a;
    const fail = () => { if (st && st.audio === a) { st.errored = true; $('#stNote').textContent = 'Audio is not available: showing the animation only'; } };
    a.addEventListener('error', fail);
    a.addEventListener('ended', () => { if (st) { st.playing = false; stIcon(); } });
    const pr = a.play(); if (pr && pr.catch) pr.catch(() => { if (a.error) fail(); else if (st) { st.playing = false; stIcon(); } });
    stIcon(); st.raf = requestAnimationFrame(stFrame);
  }
  function closeStage() { if (!st) return; cancelAnimationFrame(st.raf); if (st.audio) st.audio.pause(); st = null; stage.classList.remove('show'); }
  function stSeek(f) { if (!st) return; const D = stDur(), t = Math.max(0, Math.min(D, f * D)); st.t = t; if (st.audio && !st.errored && st.audio.readyState > 0) st.audio.currentTime = t; }
  $('#stPlay').addEventListener('click', () => {
    if (!st) return;
    if (st.playing) { st.playing = false; if (st.audio) st.audio.pause(); }
    else { if (stTime() >= stDur() - 0.2) stSeek(0); st.playing = true; if (st.audio && !st.errored) { const p = st.audio.play(); if (p && p.catch) p.catch(() => {}); } }
    stIcon();
  });
  let stDrag = false; const stBar = $('#stBar');
  const stAt = (e) => { const r = stBar.getBoundingClientRect(); stSeek((e.clientX - r.left) / r.width); };
  stBar.addEventListener('pointerdown', (e) => { stDrag = true; try { stBar.setPointerCapture(e.pointerId); } catch (_) {} stAt(e); });
  stBar.addEventListener('pointermove', (e) => { if (stDrag) stAt(e); });
  ['pointerup', 'pointercancel'].forEach((n) => stBar.addEventListener(n, () => { stDrag = false; }));
  $('#stClose').addEventListener('click', closeStage);

  /* ---------- the big final note ---------- */
  const fin = $('#finale');
  function showFinale() {
    const F = S.finale || {}; $('#finSub').textContent = resolve(F.sub || ''); $('#finTitle').textContent = resolve(F.title || '');
    const box = $('#finLines'); box.replaceChildren();
    (F.lines || []).forEach((l, i) => { const p = el('p', null, resolve(l)); p.style.animationDelay = (1.2 + i * 1.3) + 's'; box.appendChild(p); });
    const sg = $('#finSign'); sg.textContent = resolve(F.sign || ''); sg.style.animationDelay = (1.6 + (F.lines || []).length * 1.3) + 's';
    fin.classList.remove('show'); void fin.offsetWidth; fin.classList.add('show'); document.body.classList.add('overfx');
    let n = 0; const loop = () => { if (!fin.classList.contains('show')) return; fx.launchRandom(); setTimeout(loop, n++ < 10 ? 500 : 1700); }; setTimeout(loop, 400);
  }
  $('#finClose').addEventListener('click', () => { fin.classList.remove('show'); document.body.classList.remove('overfx'); });

  /* ---------- reset, routing, waiting screen, viewport, start ---------- */
  function resetAll() {
    gen++; if (current) current.pause(); closeStage(); setTray(false);
    for (const o of [runs, typing, verbs, queues]) for (const k in o) delete o[k];
    state = freshState(); save(); const v = view; view = null; if (v) openChat(v.id); introDone = false; refresh();
  }
  $('#listReset').addEventListener('click', () => { if (confirm('Reset everything and start over?')) resetAll(); });
  $('#back').addEventListener('click', () => { location.hash = '#/'; });
  function route() {
    closeProfile();
    const m = /^#\/t\/([\w-]+)/.exec(location.hash);
    if (m && has(S.threads, m[1]) && visible(m[1])) { if (!view || view.id !== m[1]) openChat(m[1]); } else if (view) closeChat();
  }
  addEventListener('hashchange', route);
  function checkWait() {
    const first = days()[0], w = $('#wait'); if (!first) return;
    const t = new Date(first.date + 'T00:00:00'), d = now(), ms = t - d;
    if (ms > 0 && !qs.get('date')) { w.classList.add('show'); $('#waitDate').textContent = prettyDate(first.date); const s = Math.floor(ms / 1000); $('#waitCd').textContent = Math.floor(s / 86400) + 'd ' + pad(Math.floor(s % 86400 / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); }
    else if (dkey(d) < first.date) { w.classList.add('show'); $('#waitDate').textContent = prettyDate(first.date); $('#waitCd').textContent = ''; } else w.classList.remove('show');
  }
  const vv = window.visualViewport;
  function fit() { if (!vv) return; app.style.height = vv.height + 'px'; app.style.transform = 'translateY(' + vv.offsetTop + 'px)'; if (view && stick) scrollBottom(false); }
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  function homeScreen() {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 512, 512);
      g.addColorStop(0, '#2a1b4d'); g.addColorStop(1, '#6a4cff'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
      x.font = '300px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('💬', 256, 276);
      const url = c.toDataURL('image/png'); $('#touchIcon').href = url;
      const mf = { name: 'Messages', short_name: 'Messages', display: 'standalone', start_url: location.href.split('#')[0], scope: new URL('.', location.href).href, background_color: '#0b1026', theme_color: '#0b1026', icons: [{ src: url, sizes: '512x512', type: 'image/png' }] };
      const l = document.createElement('link'); l.rel = 'manifest'; l.href = URL.createObjectURL(new Blob([JSON.stringify(mf)], { type: 'application/manifest+json' })); document.head.appendChild(l);
    } catch (e) {}
  }
  function tick() { applyTheme(false); checkWait(); refresh(); if (view && !runs[view.id]) pump(view.id); }
  setInterval(tick, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

  $('#hello').textContent = 'Hi, ' + name(); $('#today').textContent = now().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  applyTheme(true); checkWait(); setTab('chats'); homeScreen(); fit(); renderHero(); renderAdvent(); renderList(); route();
  if (!view && !$('#wait').classList.contains('show')) setTimeout(arrivalToasts, 300);
})();
