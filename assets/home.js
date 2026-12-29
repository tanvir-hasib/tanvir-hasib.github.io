{
  // Projects come from projects.js.
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  $('#jobs').innerHTML = PROJECTS.map(p => `<article class="job"><h3>${esc(p.title)}</h3><b class="n">${esc(p.number)}</b><p class="cap">${esc(p.caption)}</p><p>${esc(p.text)}</p>${p.demo ? `<div class="row"><a class="btn" href="${esc(p.demo)}">${esc(p.demoText || 'Try it')}</a></div>` : ''}${p.link ? `<a href="${esc(p.link)}">Code on GitHub</a>` : ''}</article>`).join('');

  // Clickable cortex: a burst fires where the visitor clicks and reaches 32 simulated EEG channels.
  const FS = 128, N = 4096, WIN = 4, cv = $('#eeg'), hint = $('#hint'); let src = null, lead = null, bg = null, next = 1.2, clock = 0, bursts = [], fire = -9, top = [];
  const brain = Brain($('#brain'), { az: 158, el: 42, zoom: .96, click: v => aim(brain.at(v), v), frame: (S, t) => { if (!S.dragged) S.az = 158 + 20 * Math.sin(t * .22); const d = clock - fire; S.gain = d < 0 ? 0 : d < .15 ? d / .15 : Math.max(0, 1 - (d - .5) / 1.3); } });
  function aim(p, v) {                               // choose the source nearest to a point, then fire
    if (v === undefined) { v = 0; let m = 1e9; for (let i = 0; i < 20484; i++) { const q = brain.at(i), d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (d < m) { m = d; v = i; } } p = brain.at(v); }
    src = p; brain.glow(v, 9); if (bg) { project(); shoot(); hint.textContent = `β burst fired. ${top.slice(0, 3).map(i => HEAD.ch[i]).join(', ')} pick it up best. Try another spot.`; }
  }
  let G, P; const by = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  function field(s) { const g = Array.from({ length: 32 }, (_, c) => G[32 * s + c]), m = DSP.mean(g); return g.map(v => v - m); }
  function project() { let s = 0, m = 1e9; for (let i = 0; i < P.length / 3; i++) { const d = Math.hypot(P[3 * i] / 100 - src[0], P[3 * i + 1] / 100 - src[1], P[3 * i + 2] / 100 - src[2]); if (d < m) { m = d; s = i; } } const g = field(s), k = Math.max(...g.map(Math.abs)); lead = g.map(v => v / k); top = [...lead.keys()].sort((a, b) => Math.abs(lead[b]) - Math.abs(lead[a])).slice(0, 6); }
  function shoot() { fire = clock; bursts.push({ t: clock, g: lead, top, f: 18 + 4 * Math.random() }); bursts = bursts.filter(b => clock - b.t < WIN + 1); next = clock + 3.6 + Math.random(); if (calm) { clock += 1.2; brain.S.gain = 1; brain.touch(); draw(); } }
  function draw() {
    const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(devicePixelRatio || 1, 2); if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); } const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); x.lineJoin = 'round';
    const n = WIN * FS, t0 = Math.floor(clock * FS) - n, last = bursts[bursts.length - 1], hot = last && clock - last.t < 3.4 ? last.top : [], row = (h - 24) / 32;
    for (const lit of [0, 1]) for (let c = 0; c < 32; c++) { if (+hot.includes(c) !== lit) continue; x.strokeStyle = lit ? '#ffc08a' : 'rgba(255,255,255,.42)'; x.lineWidth = lit ? 1.7 : 1; x.beginPath(); for (let i = 0; i <= n; i++) { const j = t0 + i; let v = bg[c][(j % N + N) % N]; for (const b of bursts) { const u = j / FS - b.t; if (u > 0 && u < .5) v += 5 * b.g[c] * (.5 - .5 * Math.cos(4 * Math.PI * u)) * Math.sin(2 * Math.PI * b.f * u); } const X = i / n * w, Y = 12 + row * (c + .5) - v * row * .75; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); }
    x.font = '600 13px Inter,system-ui,sans-serif'; x.lineWidth = 4; x.strokeStyle = '#74203a'; x.fillStyle = '#ffc08a'; let ly = -99; for (const c of [...hot.slice(0, 4)].sort((a, b) => a - b)) { const Y = Math.max(ly + 14, 16 + row * (c + .5)); ly = Y; x.strokeText(HEAD.ch[c], 10, Y); x.fillText(HEAD.ch[c], 10, Y); }
  }
  function start() {                                 // runs once the lead fields have loaded
    const q = new Int16Array(by(HEAD.inv.d)); G = Float64Array.from(q, v => v * HEAD.inv.scale); P = new Int16Array(by(HEAD.posInv)); const R = DSP.rng(7); bg = Array.from({ length: 32 }, () => new Float64Array(N));
    for (let s = 0; s < 60; s++) { const g = field(Math.floor(R.uniform() * HEAD.inv.n)), y = DSP.shaped(N, FS, R, f => f > 40 ? 0 : 1 / Math.sqrt(Math.max(f, .8))); for (let c = 0; c < 32; c++) for (let t = 0; t < N; t++) bg[c][t] += g[c] * y[t]; }
    const m = DSP.mean(bg.map(DSP.sd)); for (const y of bg) for (let t = 0; t < N; t++) y[t] /= m; if (!src) { src = [-38, -22, 56]; const p = src; src = null; let v = 0, d0 = 1e9; for (let i = 0; i < 20484; i++) { const a = brain.at(i), d = Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]); if (d < d0) { d0 = d; v = i; } } src = brain.at(v); brain.glow(v, 9); } project();
    let last = 0, seen = true; const io = new IntersectionObserver(e => seen = e.some(q => q.isIntersecting)); io.observe(cv); clock = 5; next = 5.6; draw(); if (calm) return;
    (function loop(t) { const d = Math.min((t - last) / 1000 || 0, .1); last = t; clock += d; if (clock > next) shoot(); if (seen) draw(); requestAnimationFrame(loop); })(0);
  }
  $('#spots').onclick = e => { const p = e.target.dataset.p; if (!p) return; brain.S.dragged = true; const q = p.split(',').map(Number); brain.view(q[1] < -60 ? 215 : q[1] > 20 ? 130 : 158, q[1] < -60 ? 15 : 38); aim(q); };
  const hd = document.createElement('script'); hd.src = 'assets/head-data.js'; hd.onload = () => setTimeout(start, 30); document.body.append(hd);
  // Whole-brain model: change in β at five levodopa strengths, route fully open. Values from assets/route-data.js.
  Chart($('#t6'), { h: 230, x: [48, 102], y: [-40, 2], xt: [100, 90, 80, 70, 60, 50], yt: [0, -10, -20, -30, -40], xf: v => '×' + (v / 100).toFixed(1), xl: 'Strength of the GPe→STN link (levodopa weakens it)', yl: 'Change in β power (%), saved simulations', fmt: v => (v < 0 ? '−' : '') + Math.abs(v), series: [{ name: 'STN', col: '--off', mark: 1, pts: [[100, 0], [90, -7.3], [80, -13.9], [70, -20.1], [60, -25.7], [50, -30.8]] }, { name: 'Motor cortex', col: '--on', mark: 1, pts: [[100, 0], [90, -0.4], [80, -0.7], [70, -1.1], [60, -1.4], [50, -1.7]] }] });
  Chart($('#t4'), { ...DBS_COST, h: 230 });
  Chart($('#t2'), { h: 220, x: [-10.5, 5.5], y: [0, 125], xt: [-10, -5, 0, 5], yt: [0, 50, 100], xf: v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), xl: 'Burst strength (dB, compared with background β)', xu: 'dB', yl: 'Error of the map (mm), left motor cortex', series: [['Detected bursts', '--off', 'dSPM'], ['True burst times', '--on', 'dSPM_oracle']].map(([name, col, m]) => ({ name, col, mark: 1, pts: BURST_REF.L_M1_hand[m].map((v, i) => [-10 + 5 * i, v[0]]) })) });
  (async () => {
    await tick(); const p = STN_PATIENTS.find(q => q.id.startsWith('2IhVOz') && q.id.endsWith('left')), th = Object.fromEntries(STN_PARAMS.map((k, i) => [k, p.off[i]])), n = 8192, X = [STN.run(th, 3, n), STN.run({ ...th, w_GS: th.w_GS * .76 }, 3, n)].map(x => DSP.bandpass(x, 13, 35, 1000, true)), thr = DSP.pct(X[0].env, 75), mx = DSP.pct(X[0].env, 99.8);
    Strip($('#t1'), { fs: 1000, win: 3, speed: .5, rows: X.map((q, i) => ({ label: ['Off', 'On'][i], col: ['--off', '--on'][i], y: q.x.map(v => v / mx), hot: Uint8Array.from(q.env, v => v > thr) })) });
    const fits = []; for (const v of [[3.2, -.3, .9], [2.6, -.1, .9]]) { await tick(); fits.push(FIT.spectrum(v, 77).map((q, i) => [FIT.hz[i], q])); }
    const fy = fits.flat().map(q => q[1]); Chart($('#t5'), { h: 230, x: [3, 45], y: [Math.floor(Math.min(...fy)) - 1, Math.ceil(Math.max(...fy)) + 1], band: [13, 35, 'β band'], xl: 'Frequency (Hz)', xu: 'Hz', yl: 'Power (dB, model units)', fmt: v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(v % 1 ? 1 : 0), series: [{ name: 'Coupling 3.2, noise 0.50', col: '--off', pts: fits[0] }, { name: 'Coupling 2.6, noise 0.79', col: '--on', pts: fits[1] }] });
    await tick(); PAC.init(); await tick(); const r = PAC.sim(PAC.OFF, 8000, 2);
    Strip($('#t3'), { fs: 1000, win: 2, speed: .25, gutter: 24, rows: columnRows(r) });
  })();
  function columnRows(r) { return [['δ', '--third', r.d], ['β', '--off', r.b], ['γ', '--on', r.g]].map(([label, col, y]) => { const m = DSP.mean(y), k = DSP.pct(y.map(v => Math.abs(v - m)), 99.5); return { label, col, y: y.map(v => Math.max(-1, Math.min(1, (v - m) / k))) }; }); }
}
