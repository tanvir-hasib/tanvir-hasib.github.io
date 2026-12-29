{
  // ---------------------------------------------------------------- saved whole-brain runs
  const D = ROUTE_DATA, by = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, beta = new Int16Array(by(D.beta)), spec = new Int16Array(by(D.spec)), reg = new Uint8Array(by(D.reg)), NN = 73, NF = D.hz[1] - D.hz[0] + 1, CEILING = -2.6;
  const [STN_, GPE, GPI, TH, M1] = [68, 69, 70, 71, 72], S = { lev: $('#lev'), g: $('#g') }, fi = () => Math.round(S.lev.value / 10), gi = () => Math.round(S.g.value * 4), pct = d => 100 * (10 ** d - 1);
  const change = (n, f = fi(), g = gi()) => pct(beta[(g * 6 + f) * NN + n] * 1e-5), curve = (n, f) => Array.from({ length: NF }, (_, k) => [D.hz[0] + k, D.base[n] + D.step * spec[((gi() * 6 + f) * NN + n) * NF + k]]);
  const p = (v, d = Math.abs(v) >= 9.95 ? 0 : 1) => { const a = Math.abs(v).toFixed(d); return (+a === 0 ? '' : v < 0 ? '−' : '+') + a + '%'; }, word = (n, v) => Math.abs(v) < .05 ? 'does not change' : `${v < 0 ? 'falls' : 'rises'} by ${p(Math.abs(v)).slice(1)}`;
  const NODES = { S: ['STN', STN_], G: ['GPe', GPE], I: ['GPi', GPI], T: ['Thalamus', TH], C: ['Motor cortex', M1], D1: ['Striatum D1'], D2: ['Striatum D2'] }, view = () => $('input[name=view]:checked').value, factor = () => 1 - S.lev.value / 100;
  let sel = STN_, liveSel = 'S';

  // ---------------------------------------------------------------- 1. bars
  function bars() {
    const s = change(STN_), m = change(M1), range = (k, i) => D.runs[gi()][fi()][k].map(v => pct(v * 1e-4)), Y = v => 40 + 200 * (1 - v / 100), Z = v => 40 - 50 * v, col = 'var(--on)';
    const full = (x, v, r, name) => `<rect x="${x}" y="${Y(100)}" width="110" height="200" fill="none" stroke="var(--off)" stroke-width="2" stroke-dasharray="6 4"/><rect x="${x}" y="${Y(100 + v)}" width="110" height="${2 * (100 + v)}" fill="${col}"/><path d="M${x + 55} ${Y(100 + r[0])}V${Y(100 + r[1])}" stroke="var(--ink)" stroke-width="2"/><text class="v" x="${x + 55}" y="28" text-anchor="middle">${p(v)}</text><text class="t" x="${x + 55}" y="262" text-anchor="middle">${name}</text>`;
    const R = range(1), under = m > CEILING;
    $('#bars').innerHTML = `<svg viewBox="0 0 400 272" role="img" aria-label="Beta power left on levodopa. STN ${p(s)}, motor cortex ${p(m)}."><text class="s" x="0" y="${Y(100) + 5}">100%</text><text class="s" x="0" y="${Y(50) + 5}">50%</text><text class="s" x="0" y="${Y(0) + 4}">0%</text><path d="M44 ${Y(0)}H400" stroke="var(--trace)"/>${full(80, s, range(0), 'STN')}${full(250, m, R, 'Motor cortex')}</svg>
      <svg viewBox="0 0 440 272" role="img" aria-label="Motor cortex enlarged. Change ${p(m)}, route ceiling ${p(CEILING)}."><text class="t" x="0" y="16">Motor cortex, enlarged</text>${[0, -1, -2, -3, -4].map(v => `<text class="s" x="0" y="${Z(v) + 5}">${v ? '−' + -v : 0}%</text><path d="M44 ${Z(v)}H440" stroke="var(--line)"/>`).join('')}<path d="M44 40H440" stroke="var(--off)" stroke-width="2" stroke-dasharray="6 4"/><rect x="80" y="40" width="110" height="${Math.max(0, Z(m) - 40)}" fill="${col}"/>${fi() && gi() ? `<path d="M135 ${Z(R[0])}V${Z(R[1])}" stroke="var(--ink)" stroke-width="2"/>` : ''}<text class="v" x="204" y="${Math.min(Math.max(Z(m) + 4, 66), 150)}">${p(m)}</text><path d="M44 ${Z(CEILING)}H440" stroke="var(--link)" stroke-width="3" stroke-dasharray="9 5"/><text class="t" x="204" y="${Z(CEILING) + 24}">Ceiling at g = 1: −2.6%</text><text class="s" x="204" y="${Z(CEILING) + 44}">At g = 8: −11.9%</text></svg>`;
    $('#say').textContent = !fi() ? 'No levodopa effect yet. Move the first slider.' : !gi() ? `β in the STN ${word(0, s)}. With the route closed, none of it reaches the motor cortex.` : `β in the STN ${word(0, s)}. In the motor cortex it ${word(0, m)}${under ? '.' : ', at the ceiling for this route strength.'}`;
  }

  // ---------------------------------------------------------------- 2. brain
  const HOT = [[.99, .66, .30], [.90, .22, .05]], COOL = [[.62, .80, .98], [.05, .32, .78]], deep = { S: [12, -13, -7], T: [14, -12, 9] }, side = (a, h) => [h * a[0], a[1], a[2]], heat = n => Math.max(0, Math.min(1, (D.level[n] + (view() === 'on' ? Math.log10(1 + change(n) / 100) : 0) + 6.15) / 1.3)), motorAt = h => D.xyz[D.motor.find(i => /^Prec/.test(D.names[i]) && D.names[i].endsWith(h < 0 ? 'left' : 'right'))];
  const mix = ([a, b], t) => `rgb(${a.map((v, i) => Math.round(255 * (v + (b[i] - v) * t))).join()})`; let spots = [];
  const brain = Brain($('#brain'), { az: 150, el: 34, label: 'Rotatable brain with 68 coloured regions, the STN and their connections', click: v => choose(reg[v] < 255 ? reg[v] : sel), over });
  function over(x, P, W) {
    x.lineCap = 'round'; if ($('#lines').checked) for (const [i, j, w] of D.edges) { const a = P(D.xyz[i]), b = P(D.xyz[j]), on = i === sel || j === sel; x.globalAlpha = on ? .95 : Math.max(.10, Math.min(.5, .3 + (a[2] + b[2]) / 400)); x.strokeStyle = on ? '#74203a' : '#2b4a78'; x.lineWidth = (on ? 1.6 : .6) + 2.4 * w; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
    const s = change(STN_), v = view(), big = v === 'on' ? 1 + s / 100 : 1; spots = [];
    for (const h of [-1, 1]) { const a = P(side(deep.S, h)), t = P(side(deep.T, h)), m = P(motorAt(h)); if (gi()) { x.globalAlpha = .95; for (const [w, c] of [[5 + 5 * S.g.value, '#fff'], [2 + 5 * S.g.value, '#b07a00']]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(t[0], t[1]); x.lineTo(m[0], m[1]); x.stroke(); } }
      x.globalAlpha = 1; x.fillStyle = v === 'change' ? mix(COOL, Math.min(1, -s / 20)) : mix(HOT, v === 'on' ? Math.max(0, 1 + s / 32) : 1); x.strokeStyle = sel === STN_ ? '#14161f' : '#fff'; x.lineWidth = sel === STN_ ? 2.5 : 2; const r = 16 * big; x.beginPath(); x.arc(a[0], a[1], r, 0, 7); x.fill(); x.stroke(); spots.push([a[0], a[1], 18]); if (big < .995) { x.setLineDash([4, 3]); x.lineWidth = 1.5; x.strokeStyle = '#14161f'; x.beginPath(); x.arc(a[0], a[1], 17, 0, 7); x.stroke(); x.setLineDash([]); } }
    const l = spots[+(spots[1][0] > spots[0][0])], lab = 'STN (deep)'; x.globalAlpha = 1; x.font = '600 14px Inter,system-ui,sans-serif'; x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = '#fff'; const lx = Math.min(W - x.measureText(lab).width - 6, l[0] + 24); x.strokeText(lab, lx, l[1] + 5); x.fillStyle = '#14161f'; x.fillText(lab, lx, l[1] + 5);
  }
  // A click on the STN disc selects it before the cortex behind it.
  $('#brain').addEventListener('pointerup', e => { const b = $('#brain').getBoundingClientRect(), X = e.clientX - b.left, Y = e.clientY - b.top; if (still && spots.some(s => Math.hypot(s[0] - X, s[1] - Y) < s[2])) setTimeout(() => choose(STN_), 0); }); let still = true, down = [0, 0];
  $('#brain').addEventListener('pointerdown', e => { still = true; down = [e.clientX, e.clientY]; }, true); $('#brain').addEventListener('pointermove', e => { if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) still = false; }, true);
  function paint() {
    const v = view(), val = Array.from({ length: 68 }, (_, i) => { const t = v === 'change' ? Math.min(1, change(i) / CEILING) : heat(i); return v === 'change' ? (t > .02 ? .5 + .5 * t : 0) : .47 + .53 * t; }); brain.paint(Float32Array.from(reg, r => r === 255 ? 0 : val[r]), ...(v === 'change' ? COOL : HOT)); const c = v === 'change' ? COOL : HOT;
    $('#ramp').style.background = `linear-gradient(90deg,#f0e6de,${mix(c, 0)},${mix(c, 1)})`; $('#r0').textContent = v === 'change' ? '0%' : 'Weak β'; $('#r1').textContent = v === 'change' ? '−2.6% (STN −20%)' : 'Strong β';
    $('#viewSay').textContent = v === 'off' ? 'Off levodopa: β is strong in the STN and in the motor cortex.' : v === 'on' ? 'On levodopa: the STN disc shrinks from its dashed outline. The cortex looks the same as before.' : 'The change on a very fine scale. Even here, only the motor regions show a trace of it.';
  }

  // ---------------------------------------------------------------- region or nucleus shown
  const sorted = h => D.names.map((n, i) => [n, i]).filter(q => q[0].endsWith(h)).sort((a, b) => a[0].localeCompare(b[0]));
  $('#pick').innerHTML = `<optgroup label="Deep nuclei">${[[STN_, 'STN'], [GPE, 'GPe'], [GPI, 'GPi'], [TH, 'Thalamus']].map(q => `<option value="${q[0]}">${q[1]}</option>`).join('')}</optgroup>` + [['left', 'Left cortex'], ['right', 'Right cortex']].map(([h, l]) => `<optgroup label="${l}">${sorted(h).map(q => `<option value="${q[1]}">${q[0]}</option>`).join('')}</optgroup>`).join('');
  const nameOf = n => n < 68 ? D.names[n] : { 68: 'STN', 69: 'GPe', 70: 'GPi', 71: 'Thalamus' }[n], psd = Chart($('#psd'), { h: 260, x: [3, 45], y: [-40, -20], band: [13, 35, 'β band'], xl: 'Frequency (Hz)', xu: 'Hz', yl: 'Power (dB, model units)', fmt: v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(v % 1 ? 1 : 0), series: [] });
  function region() {
    const a = curve(sel, 0), b = curve(sel, fi()), y = [...a, ...b].map(q => q[1]), c = change(sel); psd.update({ y: [Math.floor(Math.min(...y)) - 1, Math.ceil(Math.max(...y)) + 1], series: [{ name: 'Off', col: '--off', pts: a }, { name: 'On', col: '--on', dash: 1, pts: b }] });
    $('#regSay').textContent = `${nameOf(sel)}: β ${fi() ? word(0, c) : 'is at its off-levodopa level'}.${fi() && Math.abs(c) < 3 ? ' The two lines lie almost on top of each other.' : ''}`; $('#pick').value = sel;
    const m = sel < 68 ? D.xyz[sel] : null; brain.marks(m ? [{ p: m, label: nameOf(sel), kind: 'o' }] : []); brain.touch();
  }
  function choose(n) { sel = n; const k = { 68: 'S', 69: 'G', 70: 'I', 71: 'T' }[n]; if (k) liveSel = k; else if (D.motor.includes(n)) liveSel = 'C'; region(); live.pick(); }
  $('#pick').onchange = e => choose(+e.target.value);

  // ---------------------------------------------------------------- 3. live circuit
  const live = (() => {
    const cv = $('#live'), x = cv.getContext('2d'), LEN = 1500, KEYS = ['S', 'G', 'D1', 'D2', 'I', 'T', 'C']; let off, on, R = DSP.rng(41), buf = [], tr, stat = {}, now = {}, play = !calm, seen = true, last = 0, owe = 0, flow = 0, C = {}, hit = [], trip = null;
    const ink = () => { C = Object.fromEntries(['ink', 'off', 'on', 'trace', 'card', 'soft', 'link'].map(k => [k, colour('--' + k)])); }; ink(); themed(() => { ink(); draw(); });
    const sync = () => { Object.assign(off.p, { g: +S.g.value, lev: 1 }); Object.assign(on.p, { g: +S.g.value, lev: factor() }); };
    function step(ms) { buf = R.noise(ROUTE.NOISE * ms); [off, on].forEach((e, r) => { let i = 0; const o = e.next(ms, () => buf[i++]); for (const k of KEYS) { const t = tr[r][k]; t.copyWithin(0, ms); t.set(o[k], LEN - ms); if (r) now[k] = o[k][ms - 1]; } }); }
    function reset() { off = ROUTE.engine({ ...ROUTE.OFF }); on = ROUTE.engine({ ...ROUTE.OFF }); tr = [0, 1].map(() => Object.fromEntries(KEYS.map(k => [k, new Float64Array(LEN)]))); sync(); for (let i = 0; i < 4; i++) step(LEN); for (const k of KEYS) stat[k] = [DSP.mean(tr[0][k]), DSP.sd(tr[0][k]) + 1e-9]; draw(); }
    const POS = { C: [285, 52], D1: [62, 170], D2: [192, 170], G: [192, 296], S: [352, 296], I: [352, 420], T: [508, 296] };
    // edges: points, inhibits, width, colour, label
    function edges() { const g = +S.g.value, lev = factor(), gold = '#b98a1c', t = C.trace; return [[[[62, 80], [62, 132]], 0, 3, t], [[[192, 80], [192, 132]], 0, 3, t], [[[352, 80], [352, 256]], 0, 3, t], [[[192, 208], [192, 256]], 1, 3, t], [[[232, 284], [310, 284]], 0, 3, t], [[[312, 310], [236, 310]].reverse(), 1, 1.5 + 8 * lev, C.link], [[[352, 334], [352, 380]], 0, 4, t], [[[62, 208], [62, 432], [310, 432]], 1, 3, t], [[[192, 334], [192, 408], [310, 408]], 1, 3, t], [[[392, 420], [496, 420], [496, 337]], 1, g ? 1.5 + 5 * g : 0, gold], [[[496, 256], [496, 84]], 0, g ? 1.5 + 5 * g : 0, gold], [[[528, 80], [528, 258]], 0, 2.5, t]]; }
    const along = (P, f) => { const L = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1])), T = L.reduce((a, b) => a + b); let d = f * T; for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const u = Math.min(1, d / L[i]); return [P[i][0] + (P[i + 1][0] - P[i][0]) * u, P[i][1] + (P[i + 1][1] - P[i][1]) * u]; } d -= L[i]; } };
    function edge([P, inh, w, col]) {
      if (!w) { x.setLineDash([4, 6]); w = 1.5; } x.strokeStyle = x.fillStyle = col; x.lineWidth = w; x.lineJoin = 'round'; x.beginPath(); P.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); x.setLineDash([]); const b = P[P.length - 1], a = P[P.length - 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; x.beginPath();
      if (inh) { x.lineWidth = 4; x.moveTo(b[0] - uy * 9, b[1] + ux * 9); x.lineTo(b[0] + uy * 9, b[1] - ux * 9); x.stroke(); } else { x.moveTo(b[0] + ux * 7, b[1] + uy * 7); x.lineTo(b[0] - ux * 5 - uy * 7, b[1] - uy * 5 + ux * 7); x.lineTo(b[0] - ux * 5 + uy * 7, b[1] - uy * 5 - ux * 7); x.fill(); }
      if (w > 2 && !trip) { x.fillStyle = C.card; for (let k = 0; k < 2; k++) { const q = along(P, (flow + k / 2) % 1); x.beginPath(); x.arc(...q, Math.max(1.4, w * .3), 0, 7); x.fill(); } }
    }
    // One pass of the levodopa effect along the route; the dot's size is the saved change at each stop.
    const STOPS = [['G', 5], ['S', 6], ['I', 9], ['T', 10], ['C', null]], LEG = 1.15;
    function follow() { if (!fi()) { S.lev.value = 30; update(); } trip = { t: 0 }; if (calm) { trip = null; draw(); } }
    function pulse() { if (!trip) return; const i = Math.min(4, Math.floor(trip.t / LEG)), f = trip.t / LEG - i, E = edges(); if (trip.t > LEG * 4 + 1.6) { trip = null; return; } const size = k => 4 + 16 * Math.min(1, Math.abs(k === 'G' ? 100 * (1 - factor()) : change(NODES[k][1])) / 30), q = i < 4 ? along(E[STOPS[i][1]][0], Math.min(1, f)) : [496, 84], r = i < 4 ? size(STOPS[i][0]) * (1 - f) + size(STOPS[i + 1][0]) * f : size('C'); if (i === 3 && !gi() || i === 2 && !gi()) return; x.globalAlpha = .3; x.fillStyle = C.off; x.beginPath(); x.arc(...q, r + 7, 0, 7); x.fill(); x.globalAlpha = 1; x.beginPath(); x.arc(...q, r, 0, 7); x.fill(); }
    function draw() {
      const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(devicePixelRatio || 1, 2); if (!w || !tr) return; if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); } x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h);
      const wide = w > 820, z = wide ? 1 : Math.min(1, (w - 4) / 566), ox = wide ? 0 : (w / z - 566) / 2, fs = Math.min(21, 14 / z), font = (s = fs, b = 600) => x.font = `${b} ${s}px Inter,system-ui,sans-serif`; hit = [];
      x.save(); x.scale(z, z); x.translate(ox, 0); for (const e of edges()) edge(e); x.textAlign = 'center'; font(); x.fillStyle = C.link; x.fillText(`×${factor().toFixed(2)}`, 272, 344); x.fillStyle = C.soft;
      for (const [key, q] of Object.entries(POS)) {
        const a = Math.max(-1, Math.min(1, (now[key] - stat[key][0]) / stat[key][1] / 2.2)), on_ = key === liveSel; x.fillStyle = C.card; x.strokeStyle = on_ ? C.off : C.on; x.lineWidth = on_ ? 4 : 2; x.beginPath(); if (key === 'C') x.roundRect(14, 24, 540, 56, 28); else x.arc(...q, 38, 0, 7); x.fill(); x.globalAlpha = .16 + .2 * (a + 1); x.fillStyle = C.on; x.fill(); x.globalAlpha = 1; x.stroke();
        x.fillStyle = C.ink; const n = NODES[key][1], v = n && fi() ? p(change(n)) : '', t = key === 'T' ? (z < .8 ? 'Thal.' : 'Thalamus') : key[0] === 'D' ? key : NODES[key][0]; font(key === 'T' ? Math.min(fs, 15) + (z < .8 ? 5 : 0) : fs); if (key === 'C') x.fillText(v ? `${t}  ${v}` : t, q[0], q[1] + 5); else { x.fillText(t, q[0], q[1] + (v ? -2 : 5)); if (v) { font(fs * .95); x.fillText(v, q[0], q[1] + fs - 1); } } hit.push([key, ...q]);
      }
      font(fs * .93, 400); x.fillStyle = C.soft; x.fillText('Striatum', 127, 232); pulse(); x.restore(); x.textAlign = 'left';
      const L = wide ? 620 : 0, T = wide ? 20 : 470 * z + 6, H = (h - T - (wide ? 20 : 0)) / 2, [mu, sd] = stat[liveSel], nm = NODES[liveSel][0];
      ['off levodopa', 'on, your setting'].forEach((name, r) => { const m = T + H * (r + .5) + 10; x.fillStyle = C.ink; x.font = '600 14px Inter,system-ui,sans-serif'; x.fillText(`${nm}, ${name}`, L, T + H * r + 16); x.strokeStyle = r ? C.on : C.off; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); const y = tr[r][liveSel]; for (let i = 6; i < LEN - 6; i += 3) { let a = 0; for (let j = -6; j <= 6; j++) a += y[i + j]; const X = L + i * (w - L - 4) / LEN, v = Math.max(-1.15, Math.min(1.15, (a / 13 - mu) / sd / 2.8)), Y = m - v * (H - 40) / 2.3; i > 6 ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); });
      cv._at = (X, Y) => { const u = X / z - ox, v = Y / z; if (u > 14 && u < 554 && v > 24 && v < 80) return 'C'; return hit.find(q => q[0] !== 'C' && Math.hypot(q[1] - u, q[2] - v) < 42)?.[0]; };
    }
    cv.onclick = e => { const b = cv.getBoundingClientRect(), k = cv._at?.(e.clientX - b.left, e.clientY - b.top); if (!k) return; liveSel = k; const n = NODES[k][1]; if (n) { sel = k === 'C' ? D.motor.find(i => /^Prec/.test(D.names[i])) : n; region(); } draw(); };
    const io = new IntersectionObserver(e => seen = e[0].isIntersecting); io.observe(cv); new ResizeObserver(draw).observe(cv);
    (function loop(t) { const d = Math.min((t - last) / 1000 || 0, .06); last = t; if (seen && tr && (play || trip)) { if (play) { owe += d * 200; const ms = Math.floor(owe); if (ms) { owe -= ms; step(ms); } flow = (flow + d * .5) % 1; } if (trip) trip.t += d; draw(); } requestAnimationFrame(loop); })(0);
    return { reset, follow, pick: draw, change() { sync(); draw(); }, toggle(b) { play = !play; b.textContent = play ? 'Pause' : 'Play'; }, get playing() { return play; } };
  })();

  // ---------------------------------------------------------------- everything together
  function trail() { const parts = [['GPe→STN link', -S.lev.value], ['STN', change(STN_)], ['GPi', change(GPI)], ['thalamus', change(TH)], ['motor cortex', change(M1)]]; $('#path').innerHTML = parts.map(([n, v]) => `<span>${n} <b>${p(v)}</b></span>`).join('<span aria-hidden="true">→</span>'); }
  function update() { $('#levOut').textContent = fi() ? `GPe→STN ×${factor().toFixed(2)}` : 'none'; $('#gOut').textContent = gi() ? `g = ${(+S.g.value).toFixed(2)}` : 'closed'; bars(); paint(); region(); trail(); live.change(); }
  for (const e of Object.values(S)) e.addEventListener('input', update); document.querySelectorAll('input[name=view]').forEach(e => e.onchange = () => { paint(); brain.touch(); }); $('#lines').onchange = () => brain.touch();
  const go = () => { $('#live').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); live.follow(); }; $('#follow').onclick = $('#follow2').onclick = go; const pb = $('#pause'); pb.textContent = live.playing ? 'Pause' : 'Play'; pb.onclick = () => live.toggle(pb);
  const setView = v => { const e = $(`input[name=view][value="${v}"]`); if (e) e.checked = true; };
  Share($('#share'), { levodopa: S.lev, route: S.g, view: [view, setView], show: [() => sel, v => { if (/^\d+$/.test(v) && +v < 72) { sel = +v; liveSel = { 68: 'S', 69: 'G', 70: 'I', 71: 'T' }[sel] || (D.motor.includes(sel) ? 'C' : 'S'); } }] });
  live.reset(); update();

  // One-minute tour.
  let tour = null; const set = (l, g) => { S.lev.value = l; S.g.value = g; update(); };
  function startTour() {
    tour?.close(); set(0, 1); setView('off'); choose(STN_); if (!live.playing && !calm) live.toggle(pb);
    tour = Tour([
      { at: '#brain', secs: 10, text: 'Off levodopa, a person with Parkinson’s disease has a strong β rhythm in the STN, deep in the brain. The motor cortex has a β rhythm too.', go() { setView('off'); paint(); } },
      { at: '#bars', secs: 11, text: () => 'Now levodopa weakens one link next to the STN, to 70% of its strength. STN β drops by about a fifth.', go() { set(30, 1); } },
      { at: '#bars', secs: 11, text: () => `The motor cortex barely moves: ${p(change(M1))}. At this route strength the largest fall was 2.6%. With a route eight times stronger, it was 11.9%.` },
      { at: '#brain', secs: 9, text: 'Switch to on. The STN shrinks, but the cortex looks the same. EEG records the cortex, so it could hardly see this change.', go() { setView('on'); paint(); brain.touch(); } },
      { at: '#live', secs: 12, text: 'Where does the effect go? Follow the orange dot. It stays large through the GPi, then almost disappears at the thalamus.', go() { live.follow(); } },
      { at: '#bars', secs: 0, text: 'So a large change deep in the brain can stay nearly invisible at the surface. Move the sliders to test it yourself.', links: '<button class="btn" data-a="close" type="button">Try it yourself</button><a class="btn alt" href="../stn-gpe/index.html">See the smaller circuit</a>' }
    ]);
  }
  $('#tour').onclick = startTour; if (new URLSearchParams(location.search).has('tour')) startTour();
}
