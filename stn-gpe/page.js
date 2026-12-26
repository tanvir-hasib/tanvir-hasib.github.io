{
  const who = $('#who'), S = { lev: $('#lev'), gs: $('#gs'), cs: $('#cs'), kd: $('#kd'), sl: $('#sl') }, names = ['β power above background (log10)', 'β peak frequency (Hz)', 'β burst duration (s)', 'β bursts per second', 'Fast/slow HFO ratio (log10)'], sg = (v, d = 3) => (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(v).toFixed(d), num = (v, d = 3) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  who.innerHTML = STN_PATIENTS.map((p, i) => `<option value="${i}">${p.id}</option>`).join(''); who.value = STN_PATIENTS.findIndex(p => p.id === '2IhVOz · left');
  const params = p => Object.fromEntries(STN_PARAMS.map((k, i) => [k, p.off[i]])); let th, seed = 1, job = 0;
  const psd = Chart($('#psd'), { x: [3, 45], y: [-40, -20], band: [13, 35, 'β band'], xl: 'Frequency (Hz)', xu: 'Hz', yl: 'Power (dB, model units)', fmt: v => num(v, v % 1 ? 1 : 0), series: [] });
  function load() { th = params(STN_PATIENTS[who.value]); S.gs.value = th.w_GS; S.cs.value = th.w_CS; S.kd.value = th.k_d; S.sl.value = th.sig_slow; Object.values(S).forEach(r => r.show()); }
  async function run() {
    const id = ++job; $('#say').textContent = 'Measuring…'; await tick(); await tick(); if (id !== job) return; const t = { ...th, w_GS: +S.gs.value, w_CS: +S.cs.value, k_d: +S.kd.value, sig_slow: +S.sl.value }, X = [STN.run(t, seed)]; await tick(); if (id !== job) return; X.push(STN.run({ ...t, w_GS: t.w_GS * S.lev.value }, seed));
    const A = X.map(STN.stats), B = X.map(x => DSP.bandpass(x, 13, 35, 1000));
    const P = X.map(x => { const w = DSP.welch(x, 1000, 2000); return Array.from(w.f, (f, i) => [f, 10 * Math.log10(w.P[i])]).filter(q => q[0] >= 3 && q[0] <= 45); }), v = P.flat().map(q => q[1]); psd.update({ y: [Math.floor(Math.min(...v)) - 1, Math.ceil(Math.max(...v)) + 1], series: [{ name: 'Off', col: '--off', pts: P[0] }, { name: 'On', col: '--on', pts: P[1] }] });
    $('#tab').innerHTML = names.map((n, i) => { const d = i === 1 ? 1 : 3; return `<tr><td>${n}</td><td>${num(A[0][i], d)}</td><td>${num(A[1][i], d)}</td><td>${sg(A[1][i] - A[0][i], d)}</td></tr>`; }).join('');
    const pw = B.map(b => b.reduce((s, q) => s + q * q, 0)), c = Math.round(100 * (pw[1] / pw[0] - 1)); $('#say').textContent = Math.abs(c) < 3 ? 'β power hardly changes.' : `β power ${c < 0 ? 'falls' : 'rises'} by ${Math.abs(c)}% when GPe→STN coupling is multiplied by ${(+S.lev.value).toFixed(2)}.`;
  }
  const now = () => ({ ...th, w_GS: +S.gs.value, w_CS: +S.cs.value, k_d: +S.kd.value, sig_slow: +S.sl.value });
  // Live view: the off and on circuits run side by side on the same random input, five times slower than real time.
  const live = (() => {
    const cv = $('#live'), x = cv.getContext('2d'), LEN = 1500; let off, on, R = DSP.rng(1), buf, i0, trace, scale = 1, mid = 0, play = !calm, seen = true, last = 0, owe = 0, flow = 0, state = { S: 17, G: 75, E: 10 }, C = {};
    const ink = () => { C = Object.fromEntries(['ink', 'off', 'on', 'trace', 'line', 'card', 'soft', 'link'].map(k => [k, colour('--' + k)])); }; ink(); themed(() => { ink(); draw(); });
    const sync = () => { const t = STN.circuitParams(now()); Object.assign(off.p, t); Object.assign(on.p, t, { w_GS: t.w_GS * S.lev.value }); };
    function step(ms) { buf = R.noise(20 * ms); const go = e => { i0 = 0; return e.next(ms, () => buf[i0++]); }, a = go(off), b = go(on); for (const [t, q] of [[trace[0], a.uS], [trace[1], b.uS]]) { t.copyWithin(0, ms); t.set(q.subarray(q.length - Math.min(ms, LEN)), LEN - ms); } state = { S: b.S[ms - 1], G: b.G[ms - 1], E: b.E[ms - 1] }; }
    function reset() { off = STN.engine({}); on = STN.engine({}); R = DSP.rng(seed + 40); trace = [new Float64Array(LEN), new Float64Array(LEN)]; sync(); for (let q = 0; q < 4; q++) step(LEN); mid = DSP.mean(trace[0]); scale = 1 / (3.2 * DSP.sd(trace[0]) + 1e-9); draw(); }
    function edge(a, b, side, w, col, inh, label) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, nx = -uy * side, ny = ux * side, p = [a[0] + ux * 44 + nx, a[1] + uy * 44 + ny], q = [b[0] - ux * 47 + nx, b[1] - uy * 47 + ny], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      x.strokeStyle = x.fillStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.stroke(); x.beginPath(); if (inh) { x.lineWidth = 4; x.moveTo(q[0] - uy * 9, q[1] + ux * 9); x.lineTo(q[0] + uy * 9, q[1] - ux * 9); x.stroke(); } else { x.moveTo(q[0] + ux * 7, q[1] + uy * 7); x.lineTo(q[0] - ux * 5 - uy * 7, q[1] - uy * 5 + ux * 7); x.lineTo(q[0] - ux * 5 + uy * 7, q[1] - uy * 5 - ux * 7); x.fill(); }
      x.fillStyle = C.card; for (let k = 0; k < 3; k++) { const f = (flow + k / 3) % 1; x.beginPath(); x.arc(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, Math.max(1.6, w * .32), 0, 7); x.fill(); } if (label) { x.fillStyle = C.ink; x.font = '600 14px Inter,system-ui,sans-serif'; x.textAlign = 'center'; x.fillText(label, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 26); x.textAlign = 'left'; } }
    function node(p, name, z) { const a = Math.max(-1, Math.min(1, z)); x.globalAlpha = .18 + .16 * (a + 1); x.fillStyle = C.on; x.beginPath(); x.arc(...p, 36 + 7 * a, 0, 7); x.fill(); x.globalAlpha = 1; x.lineWidth = 2; x.strokeStyle = C.on; x.stroke(); x.fillStyle = C.ink; x.font = '600 15px Inter,system-ui,sans-serif'; x.textAlign = 'center'; x.fillText(name, p[0], p[1] + 5); x.textAlign = 'left'; }
    function draw() {
      const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(devicePixelRatio || 1, 2); if (!w || !trace) return; if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); } x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h);
      const wide = w > 600, z = wide ? 1 : .66, ox = wide ? 0 : (w / z - 290) / 2, c = [ox + 145, 48], s = [ox + 48, 236], g = [ox + 242, 236], lev = +S.lev.value, wg = q => Math.min(11, 1.5 + 2.2 * q);
      x.save(); x.scale(z, z); edge(c, s, 9, 1.5 + 1.5 * S.cs.value, C.trace, false); edge(s, c, 9, 1.5 + .5 * th.w_TC, C.trace, false); edge(s, g, -11, 4, C.trace, false); edge(g, s, -11, wg(S.gs.value * lev), C.link, true, `GPe→STN ×${lev.toFixed(2)}`);
      node(c, 'Cortex', (state.E - 10) / 8); node(s, 'STN', (state.S - 17) / 14); node(g, 'GPe', (state.G - 75) / 45); x.restore();
      const L = wide ? 330 : 0, T = wide ? 0 : 200, H = (h - T) / 2; ['Off', 'On'].forEach((name, r) => { const m = T + H * (r + .5) + 8, col = r ? C.on : C.off; x.fillStyle = C.ink; x.font = '600 14px Inter,system-ui,sans-serif'; x.fillText(r ? 'STN activity, your levodopa setting' : 'STN activity, off medication', L, T + H * r + 16); x.strokeStyle = col; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i < LEN; i += 3) { const X = L + i * (w - L - 4) / LEN, v = Math.max(-1.15, Math.min(1.15, (trace[r][i] - mid) * scale)), Y = m - v * (H - 34) / 2.3; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); });
    }
    const io = new IntersectionObserver(e => seen = e[0].isIntersecting); io.observe(cv); const ro = new ResizeObserver(draw); ro.observe(cv);
    (function loop(t) { const d = Math.min((t - last) / 1000 || 0, .06); last = t; if (play && seen && trace) { owe += d * 200; const ms = Math.floor(owe); if (ms) { owe -= ms; step(ms); } flow = (flow + d * .5) % 1; draw(); } requestAnimationFrame(loop); })(0);
    return { reset, change() { sync(); draw(); }, toggle(b) { play = !play; b.textContent = play ? 'Pause' : 'Play'; }, get playing() { return play; } };
  })();
  const phone = matchMedia('(max-width: 860px)'), place = () => { const b = $('#liveBox'), f = $('.ctl'); phone.matches ? f.before(b) : $('.out').prepend(b); }; place(); phone.addEventListener('change', place);
  load(); who.onchange = () => { load(); live.reset(); run(); }; Object.values(S).forEach(r => { r.addEventListener('input', live.change); r.addEventListener('change', run); }); $('#again').onclick = () => { seed++; live.reset(); run(); }; const pb = $('#pause'); pb.textContent = live.playing ? 'Pause' : 'Play'; pb.onclick = () => live.toggle(pb);
  Share($('#share'), { patient: [() => STN_PATIENTS[who.value].id.replace(' · ', '-'), v => { const i = STN_PATIENTS.findIndex(p => p.id.replace(' · ', '-') === v); if (i >= 0) { who.value = i; load(); } }], levodopa: S.lev, gs: S.gs, cs: S.cs, delay: S.kd, slow: S.sl, seed: [() => seed, v => seed = Math.min(1e6, Math.max(1, parseInt(v) || 1))] }); live.reset(); run();

  // One-minute tour. It resets the page to the default patient so the words match what is on screen.
  let tour = null; const setLev = v => { S.lev.value = v; S.lev.show(); live.change(); };
  function startTour() {
    tour?.close(); seed = 1; who.value = STN_PATIENTS.findIndex(p => p.id === '2IhVOz · left'); load(); setLev(1); live.reset(); if (!live.playing && !calm) live.toggle(pb); const drop = () => Math.round(100 * (1 - S.lev.value));
    tour = Tour([
      { at: '#live', secs: 10, text: 'These are two small structures deep in the brain, the STN and the GPe. The STN excites the GPe, and the GPe inhibits the STN. Going round this loop creates a rhythm.' },
      { at: '#live', secs: 10, text: 'The orange trace is this circuit in Parkinson’s disease, off medication. Most of those waves are the β rhythm, 13 to 35 waves a second. It is linked to slow, stiff movement.' },
      { at: '#live', secs: 12, text: 'Now add levodopa, the main medication. My study suggests it weakens one link, from the GPe to the STN, to about 76% of its strength. Watch the thick link get thinner.', go() { if (calm) { setLev(.76); live.reset(); run(); return; } const t0 = performance.now(); (function f(t) { const u = Math.min(1, Math.max(0, (t - t0 - 2000) / 5000)); setLev((1 - .24 * u).toFixed(2)); if (u < 1 && $('.tour')) requestAnimationFrame(f); else { setLev(.76); run(); } })(t0); } },
      { at: '#live', secs: 11, text: 'The blue trace is the same circuit with the same random input. Only that one link is weaker, and its waves are smaller.' , go() { setLev(.76); } },
      { at: '#psd', secs: 11, text: () => $('#say').textContent.replace(/ when .*/, '') + ' in this patient’s circuit. In the chart, the hump inside the β band shrinks the most.' },
      { at: '#live', secs: 0, text: 'So one weaker link can explain most of the fall in β. It cannot explain everything: the study also found changes in faster rhythms that this model misses.', links: '<button class="btn" data-a="close" type="button">Try it yourself</button><a class="btn alt" href="../fit-the-circuit/index.html">Fit a patient</a>' }
    ]);
  }
  $('#tour').onclick = startTour; if (new URLSearchParams(location.search).has('tour')) startTour();

  // All hemispheres, one after another.
  const box = [-.45, .2], scat = Chart($('#scat'), { h: 400, x: box, y: box, hover: false, xl: 'Measured change in β power (log10)', yl: 'Predicted change in β power (log10)', fmt: v => num(v, 1), series: [{ name: 'Perfect prediction', col: '--trace', dash: 1, pts: [[box[0], box[0]], [box[1], box[1]]] }, { name: 'One hemisphere', col: '--on', dots: 1, pts: [] }] });
  $('#all').onclick = async e => {
    e.target.disabled = true; $('#read').hidden = true; const pts = [], H = [];
    for (const [i, p] of STN_PATIENTS.entries()) { $('#prog').textContent = `Hemisphere ${i + 1} of ${STN_PATIENTS.length}`; await tick(); const t = params(p), a = STN.stats(STN.run(t, 100 + i)); await tick(); const b = STN.stats(STN.run({ ...t, w_GS: t.w_GS * .76 }, 100 + i)), m = p.mOn[0] - p.mOff[0]; pts.push([m, b[0] - a[0], `${p.id}: measured ${sg(m)}, predicted ${sg(b[0] - a[0])}`]); H.push([p.mOn[4] - p.mOff[4], b[4] - a[4]]);
      const s = scat, lo = Math.min(box[0], ...pts.flatMap(q => q.slice(0, 2))) , hi = Math.max(box[1], ...pts.flatMap(q => q.slice(0, 2))); s.update({ x: [lo, hi], y: [lo, hi], series: [{ name: 'Perfect prediction', col: '--trace', dash: 1, pts: [[lo, lo], [hi, hi]] }, { name: 'One hemisphere', col: '--on', dots: 1, pts }] }); }
    const M = f => DSP.mean(pts.map(f)), top = [...pts].sort((a, b) => a[0] - b[0]).slice(0, 5); $('#coh').hidden = false; $('#coh').innerHTML = [[M(q => q[0]), 'measured mean β change'], [M(q => q[1]), 'predicted mean β change'], [DSP.mean(H.map(q => q[0])), 'measured HFO ratio change'], [DSP.mean(H.map(q => q[1])), 'predicted HFO ratio change']].map(([v, l]) => `<div><b>${sg(v)}</b><span>${l}</span></div>`).join('');
    $('#read').hidden = false; $('#read').textContent = `The coupling change can account for most of the average fall in β, but not for the HFO shift. It also underestimates the largest falls: in the five biggest, the mean was ${sg(DSP.mean(top.map(q => q[0])))} measured and ${sg(DSP.mean(top.map(q => q[1])))} predicted.`; $('#prog').textContent = 'Done. Point at a dot to see its values.'; e.target.disabled = false;
  };
}
