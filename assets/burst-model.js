// Beta-burst simulation, detection and source localisation: a JavaScript port of beta_burst_sim.ipynb.
if (typeof require !== 'undefined') globalThis.DSP = require('./dsp.js');
const BURST = (() => {
  const FS = 512, N = 32768, BETA = [13, 30], bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)); let H = null;
  function head() {
    if (H) return H;
    const G = q => { const v = new Int16Array(bytes(q.d).buffer); return { n: q.n, at: (s, c) => v[s * 32 + c] * q.scale }; };
    const p = new Int16Array(bytes(HEAD.posInv).buffer); H = { bg: G(HEAD.bg), post: bytes(HEAD.bgPost), inv: G(HEAD.inv), kept: new Uint16Array(bytes(HEAD.kept).buffer), pos: Float64Array.from(p, v => v / 100) };
    const U = []; for (let j = 1; j < 32; j++) { const u = new Float64Array(32), s = 1 / Math.sqrt(j * (j + 1)); for (let i = 0; i < j; i++) u[i] = s; u[j] = -j * s; U.push(u); } H.U = U;   // average-reference basis
    H.Gr = U.map(u => { const r = new Float64Array(H.inv.n); for (let s = 0; s < H.inv.n; s++) { let q = 0; for (let c = 0; c < 32; c++) q += u[c] * H.inv.at(s, c); r[s] = q; } return r; });
    return H;
  }
  function eigh(A) {                                 // Jacobi eigen-decomposition; returns values and row vectors
    const n = A.length, a = A.map(r => Float64Array.from(r)), V = a.map((_, i) => { const r = new Float64Array(n); r[i] = 1; return r; });
    for (let s = 0; s < 60; s++) { let off = 0, dg = 0; for (let i = 0; i < n; i++) { dg += a[i][i] ** 2; for (let j = 0; j < i; j++) off += a[i][j] ** 2; } if (off < 1e-22 * dg) break;
      for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) { if (Math.abs(a[p][q]) < 1e-300) continue; const t0 = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(t0 || 1) / (Math.abs(t0) + Math.sqrt(t0 * t0 + 1)), c = 1 / Math.sqrt(t * t + 1), s1 = t * c;
        for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s1 * y; a[k][q] = s1 * x + c * y; }
        for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s1 * y; a[q][k] = s1 * x + c * y; }
        for (let k = 0; k < n; k++) { const x = V[p][k], y = V[q][k]; V[p][k] = c * x - s1 * y; V[q][k] = s1 * x + c * y; } } }
    return { w: a.map((r, i) => r[i]), V };
  }
  function cov(X, mask) { const n = X.length, C = X.map(() => new Float64Array(n)), idx = []; for (let t = 0; t < X[0].length; t++) if (!mask || mask[t]) idx.push(t); const Z = X.map(x => { const z = Float64Array.from(idx, t => x[t]), m = DSP.mean(z); return z.map(v => v - m); }); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = 0; const a = Z[i], b = Z[j]; for (let t = 0; t < a.length; t++) s += a[t] * b[t]; C[i][j] = C[j][i] = s / (idx.length - 1); } return C; }
  function whiten(C) { const { w, V } = eigh(C), m = Math.max(...w) * 1e-10; return V.map((v, i) => v.map(x => x / Math.sqrt(Math.max(w[i], m)))); }
  const mul = (A, B) => A.map(r => { const o = new Float64Array(B[0].length); r.forEach((v, k) => { const b = B[k]; for (let j = 0; j < o.length; j++) o[j] += v * b[j]; }); return o; });
  function inverse(A) { const n = A.length, M = A.map((r, i) => { const o = new Float64Array(2 * n); o.set(r); o[n + i] = 1; return o; }); for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; for (let j = 0; j < 2 * n; j++) M[i][j] /= d; for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i]; if (f) for (let j = 0; j < 2 * n; j++) M[k][j] -= f * M[i][j]; } } return M.map(r => r.slice(n)); }

  function bursts(R) {                               // OFF-state bursts: Hann-windowed events with sharpened troughs
    const s = new Float64Array(N), ev = [], ex = () => -Math.log(1 - R.uniform()), sg = Math.sqrt(Math.log(1 + (.12 / .25) ** 2)), mu = Math.log(.25) - sg * sg / 2; let t = Math.floor(ex() * FS);
    for (;;) { const d = Math.min(1, Math.max(.06, Math.exp(mu + sg * R.normal()))), L = Math.floor(d * FS); if (t + L >= N - 1) break;
      const f = 16 + 8 * R.uniform(), a = 1.3 * Math.exp(-.045 + .3 * R.normal()), p0 = 2 * Math.PI * R.uniform(); let lo = 9, at = t;
      for (let i = 0; i < L; i++) { const th = 2 * Math.PI * f * i / FS + p0, v = a * (.5 - .5 * Math.cos(2 * Math.PI * i / (L - 1))) * -(Math.cos(th) + .3 * Math.cos(2 * th)) / 1.3; s[t + i] = v; if (v < lo) { lo = v; at = t + i; } }
      ev.push({ onset: t, offset: t + L, trough: at }); t += L + Math.floor(ex() * FS); }
    return { s, ev };
  }
  function record(region, snr, seed) {               // 64 s of 32-channel, average-referenced scalp EEG
    const h = head(), R = DSP.rng(seed * 6151 + 11), X = Array.from({ length: 32 }, () => new Float64Array(N)), used = new Set();
    const order = Array.from({ length: h.bg.n }, (_, i) => i); for (let i = 0; i < 300; i++) { const j = i + Math.floor(R.uniform() * (h.bg.n - i)); [order[i], order[j]] = [order[j], order[i]]; }
    // Sources are generated two at a time: real and imaginary parts of one inverse transform.
    const pinkG = f => 1 / Math.sqrt(f * N / FS), gb = f => DSP.bpGain(f, ...BETA, FS), ga = f => DSP.bpGain(f, 8.5, 11.5, FS), g1 = new Float64Array(N), g2 = new Float64Array(N), g3 = new Float64Array(N); let v1 = 0;
    for (let k = 0; k < N; k++) { const f = Math.min(k, N - k) * FS / N; g1[k] = pinkG(Math.max(f, FS / N)); v1 += g1[k] ** 2 / N; g2[k] = f < FS / 2 ? .9 * gb(f) : 0; g3[k] = f < FS / 2 ? 9 * ga(f) : 0; }
    const sc = 1 / Math.sqrt(v1);
    for (let i = 0; i < 300; i += 2) {
      const a = order[i], b = order[i + 1], re = R.noise(N), im = R.noise(N), r2 = R.noise(N), i2 = R.noise(N); DSP.fft(re, im); DSP.fft(r2, i2);
      const pa = h.post[a] || h.post[b];             // posterior alpha uses the same independent second draw
      for (let k = 0; k < N; k++) { const q = g2[k] + (pa ? g3[k] : 0); re[k] = re[k] * g1[k] * sc + r2[k] * q; im[k] = im[k] * g1[k] * sc + i2[k] * q; } DSP.fft(re, im, true);
      for (let c = 0; c < 32; c++) { const ga_ = h.bg.at(a, c), gb_ = h.bg.at(b, c), x = X[c]; for (let t = 0; t < N; t++) x[t] += ga_ * re[t] + gb_ * im[t]; }
    }
    const ref = () => { for (let t = 0; t < N; t++) { let m = 0; for (let c = 0; c < 32; c++) m += X[c][t]; m /= 32; for (let c = 0; c < 32; c++) X[c][t] -= m; } }; ref();
    let v = 0; for (const x of X) for (const y of x) v += y * y; v = 1 / Math.sqrt(v / 32 / N); for (const x of X) for (let t = 0; t < N; t++) x[t] *= v;
    const { s, ev } = bursts(R), g0 = HEAD.regions[region].g, gm = DSP.mean(g0), g = g0.map(q => q - gm); let best = 0; g.forEach((q, i) => { if (Math.abs(q) > Math.abs(g[best])) best = i; });
    const bgb = DSP.sd(DSP.bandpass(X[best], ...BETA, FS)); let e = 0, ne = 0; for (const q of s) if (q !== 0) { e += (g[best] * q) ** 2; ne++; }
    const k = 10 ** (snr / 20) * bgb / Math.sqrt(e / ne); for (let c = 0; c < 32; c++) for (let t = 0; t < N; t++) X[c][t] += k * g[c] * s[t] + .05 * R.normal(); ref();
    return { X, s, ev, region, snr };
  }
  function fromSignal(x) {
    const { x: b, env } = DSP.bandpass(x, ...BETA, FS, true), thr = DSP.pct(env, 75), runs = []; let a = -1;
    for (let t = 0; t <= N; t++) if (env[t] > thr) { if (a < 0) a = t; } else if (a >= 0) { const l = runs[runs.length - 1]; if (l && a - l[1] < .05 * FS) l[1] = t; else runs.push([a, t]); a = -1; }
    const ev = runs.filter(r => r[1] - r[0] >= .1 * FS).map(([o, f]) => { let m = o; for (let t = o; t < f; t++) if (b[t] < b[m]) m = t; return { onset: o, offset: f, trough: m }; }); return { sig: b, env, thr, ev };
  }
  function detect(rec, how) {
    if (how === 'channel') return fromSignal(rec.X[HEAD.ch.indexOf('C3')]);
    const h = head(), Xr = mul(h.U, rec.X), Xb = DSP.bandpassAll(Xr, ...BETA, FS), Cb = cov(Xb), Ca = cov(Xr); let tr = 0; Ca.forEach((r, i) => tr += r[i]); Ca.forEach((r, i) => r[i] += 1e-6 * tr / 31);
    const W = whiten(Ca), B = mul(mul(W, Cb), W[0].length ? W[0].reduce((o, _, j) => (o.push(Float64Array.from(W, r => r[j])), o), []) : []), { w, V } = eigh(B); let k = 0; w.forEach((q, i) => { if (q > w[k]) k = i; });
    const f = mul([V[k]], W)[0], out = fromSignal(mul([f], Xr)[0]); return how === 'true' ? { ...out, ev: rec.ev } : out;
  }
  function f1(truth, det) { const used = new Set(); let h = 0; for (const d of det) { let b = -1, m = 1e9; truth.forEach((e, i) => { const q = Math.abs(e.trough - d.trough); if (!used.has(i) && q < m) { m = q; b = i; } }); if (m <= .1 * FS) { used.add(b); h++; } } return { f1: 2 * h / (truth.length + det.length || 1), hits: h }; }
  function localise(rec, ev, method) {               // dSPM or sLORETA map from trough-aligned averages
    const h = head(), Xe = DSP.bandpassAll(mul(h.U, rec.X), 1, 45, FS), half = Math.floor(.3 * FS), wn = Math.floor(.025 * FS), tr = ev.map(e => e.trough).filter(t => t >= half && t < N - half); if (tr.length < 5) return null;
    const free = new Uint8Array(N).fill(1); for (const e of ev) free.fill(0, Math.max(0, e.onset - half), Math.min(N, e.offset + half));
    let nf = 0; for (const q of free) nf += q; const W = whiten(cov(Xe, nf > 2000 ? free : null)), Gw = mul(W, h.Gr), m = h.inv.n, n2 = new Float64Array(m); for (const r of Gw) for (let j = 0; j < m; j++) n2[j] += r[j] ** 2;
    const Rj = n2.map(v => v ** -.8); let mn = Infinity; for (const v of Rj) if (v < mn) mn = v; let q = 0; for (let j = 0; j < m; j++) { Rj[j] = Math.min(Rj[j], mn * 10); q += n2[j] * Rj[j]; } for (let j = 0; j < m; j++) Rj[j] *= 31 / q;
    const A = Gw.map((a, i) => { const o = new Float64Array(31); for (let k = 0; k < 31; k++) { let s = 0; const b = Gw[k]; for (let j = 0; j < m; j++) s += a[j] * Rj[j] * b[j]; o[k] = s + (i === k ? 1 / 9 : 0); } return o; });
    const Kt = mul(inverse(A), Gw); for (const r of Kt) for (let j = 0; j < m; j++) r[j] *= Rj[j];   // kernel transposed: 31 x sources
    const ev_ = Xe.map(x => { const o = new Float64Array(2 * wn + 1); for (const t of tr) for (let k = -wn; k <= wn; k++) o[k + wn] += x[t + k]; return o.map(v => v / tr.length * Math.sqrt(tr.length)); }), y = mul(W, ev_), map = new Float64Array(m), nm = new Float64Array(m);
    if (method === 'sLORETA') { const KA = mul(A, Kt); for (let i = 0; i < 31; i++) for (let j = 0; j < m; j++) nm[j] += Kt[i][j] * KA[i][j]; } else for (const r of Kt) for (let j = 0; j < m; j++) nm[j] += r[j] ** 2;
    for (let k = 0; k <= 2 * wn; k++) { const e = new Float64Array(m); for (let i = 0; i < 31; i++) { const v = y[i][k], r = Kt[i]; for (let j = 0; j < m; j++) e[j] += r[j] * v; } for (let j = 0; j < m; j++) map[j] += e[j] ** 2 / nm[j]; }
    let pk = 0; for (let j = 0; j < m; j++) { map[j] = Math.sqrt(map[j] / (2 * wn + 1)); if (map[j] > map[pk]) pk = j; }
    const at = [0, 1, 2].map(k => h.pos[3 * pk + k]), c = HEAD.regions[rec.region].c, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const near = Object.entries(HEAD.regions).filter(e => !e[1].deep).sort((a, b) => dist(at, a[1].c) - dist(at, b[1].c))[0][0]; return { map, peak: at, error: dist(at, c), near, n: tr.length };
  }
  return { FS, N, record, detect, localise, f1, head };
})();
if (typeof module !== 'undefined') module.exports = BURST;
