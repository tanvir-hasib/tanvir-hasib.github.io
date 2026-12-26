// Delta-beta-gamma neural mass model: a JavaScript port of the hierarchical PAC model (three coupled columns).
if (typeof require !== 'undefined') globalThis.DSP = require('./dsp.js');
const PAC = (() => {
  const FS = 1000, DT = 1e-4, BURN = 2, N = 65536, C = 135, W = [1, 3, 1.5], OFF = { K_db: 150, K_bg: 300, mu_b: 420 };
  const S = v => 5 / (1 + Math.exp(.56 * (6 - v)));
  const kd = .2, kb = 2, kg = 2.6;
  const rate = [100 * kd, 100 * kd, 50 * kd, 100 * kb, 100 * kb, 50 * kb, 100 * kg, 100 * kg, 50 * kg, 500 * kg, 50 * kg];
  const gain = [3.25 * kd, 3.25 * kd, 22 * kd, 3.25 * kb, 3.25 * kb, 22 * kb, 5 * kg, 5 * kg, 5 * kg, 60 * kg, 5 * kg];
  const ga = gain.map((g, i) => g * rate[i]), ta = rate.map(a => 2 * a), aa = rate.map(a => a * a);
  let start = null, Sref = 0;                        // settled state and mean delta output, from a pilot run
  function sim(p, samples, seed, burn = BURN) {
    const Y = new Float64Array(11), Z = new Float64Array(11), I = new Float64Array(11), R = DSP.rng(seed * 104729 + 7), q = Math.sqrt(DT);
    if (start) { Y.set(start[0]); Z.set(start[1]); }
    const s1 = ga[1] * 15 * q, s4 = ga[4] * .3 * q, s7 = ga[7] * q, al = DT / .02; let m1 = S(Y[4] - Y[5]), m2 = 0;
    const n0 = burn * FS, d = new Float64Array(samples), b = new Float64Array(samples), g = new Float64Array(samples);
    for (let r = 0; r < n0 + samples; r++) {
      let ad = 0, ab = 0, ag = 0;
      for (let j = 0; j < 10; j++) {
        const vd = Y[1] - Y[2], vb = Y[4] - Y[5], vg = Y[7] - Y[8] - Y[9], Sd = S(vd), Sb = S(vb), h1 = Sb - m1, h2 = h1 - m2; m1 += al * h1; m2 += al * h2;
        I[0] = Sd; I[1] = 420 + .8 * C * S(C * Y[0]); I[2] = .25 * C * S(.25 * C * Y[0]);
        I[3] = Sb; I[4] = p.mu_b + p.K_db * (Sd - Sref) + .8 * C * S(C * Y[3]); I[5] = .25 * C * S(.25 * C * Y[3]);
        const s9 = S(.25 * C * Y[6]);
        I[6] = S(vg); I[7] = 200 + p.K_bg * h2 + .8 * C * S(C * Y[6]); I[8] = .25 * C * s9; I[9] = .8 * C * S(.3 * C * Y[6] - .1 * C * Y[10]); I[10] = s9;
        for (let i = 0; i < 11; i++) { const dz = ga[i] * I[i] - ta[i] * Z[i] - aa[i] * Y[i]; Y[i] += DT * Z[i]; Z[i] += DT * dz; }
        Z[1] += s1 * R.normal(); Z[4] += s4 * R.normal(); Z[7] += s7 * R.normal(); ad += vd; ab += vb; ag += vg;
      }
      if (r >= n0) { d[r - n0] = ad / 10; b[r - n0] = ab / 10; g[r - n0] = ag / 10; }
    }
    return { d, b, g, state: [Y, Z] };
  }
  function init() { if (start) return; const r = sim({ K_db: 0, K_bg: 300, mu_b: 420 }, 60000, 999); let s = 0; for (const v of r.d) s += S(v); Sref = s / r.d.length; start = r.state; }
  const mix = r => { const x = new Float64Array(r.d.length); for (let i = 0; i < x.length; i++) x[i] = W[0] * r.d[i] + W[1] * r.b[i] + W[2] * r.g[i]; const m = DSP.mean(x); return x.map(v => v - m); };
  const betaPower = x => { const { f, P } = DSP.welch(x, FS, 4096); let s = 0; f.forEach((v, i) => { if (v >= 13 && v <= 30) s += P[i]; }); return s; };
  // Mean-vector-length coupling, z-scored against 200 circular shifts.
  function coupling(x, pb, ab, seed) {
    const p = DSP.bandpass(x, ...pb, FS, true).ph, a = DSP.bandpass(x, ...ab, FS, true).env, n = Math.floor((x.length - 2 * FS) / 4), cs = new Float64Array(n), sn = new Float64Array(n), am = new Float64Array(n), bins = new Float64Array(18), nb = new Float64Array(18);
    for (let i = 0; i < n; i++) { const k = FS + 4 * i; cs[i] = Math.cos(p[k]); sn[i] = Math.sin(p[k]); am[i] = a[k]; const b = Math.min(17, Math.floor((p[k] + Math.PI) / (2 * Math.PI) * 18)); bins[b] += a[k]; nb[b]++; }
    const mvl = s => { let r = 0, q = 0; for (let i = 0; i < n; i++) { const v = am[i - s < 0 ? i - s + n : i - s]; r += v * cs[i]; q += v * sn[i]; } return Math.hypot(r, q) / n; };
    const R = DSP.rng(seed + 5), z = []; for (let i = 0; i < 200; i++) z.push(mvl(500 + Math.floor(R.uniform() * (n - 1000))));
    const h = bins.map((v, i) => v / Math.max(nb[i], 1)), mh = DSP.mean(h); return { z: (mvl(0) - DSP.mean(z)) / DSP.sd(z), bins: Array.from(h, v => v / mh - 1) };
  }
  // One seed: the Off state and the altered state share input noise and 1/f background.
  function pair(p, seed) {
    init(); const pink = DSP.shaped(N, FS, DSP.rng(seed * 31 + 3), f => 1 / Math.sqrt(f)), a = sim(OFF, N, seed), b = sim(p, N, seed), xa = mix(a), xb = mix(b), s = DSP.sd(xa) / Math.sqrt(10);
    const m = (x, r) => { const y = x.map((v, i) => v + s * pink[i]); return { db: coupling(y, [.5, 4], [13, 30], seed), bg: coupling(y, [13, 30], [70, 110], seed), pow: betaPower(y), x: y, col: r }; };
    return { off: m(xa, a), now: m(xb, b) };
  }
  // Beta-column input that keeps beta power at the Off level, found on a grid as in the study.
  function matchPower(p, step) {
    init(); const seeds = [1, 2, 3], n = 16384, L = q => DSP.mean(seeds.map(s => Math.log(betaPower(mix(sim(q, n, s)))))), t = L(OFF), g = []; 
    return new Promise(async ok => { for (let i = 0; i < 10; i++) { const mu = 280 + i * 140 / 9; g.push([L({ ...p, mu_b: mu }), mu]); if (step) await step(i / 10); }
      g.sort((a, b) => a[0] - b[0]); if (t <= g[0][0]) return ok(g[0][1]); for (let i = 1; i < 10; i++) if (g[i][0] >= t) { const [y0, m0] = g[i - 1], [y1, m1] = g[i]; return ok(m0 + (m1 - m0) * (t - y0) / (y1 - y0)); } ok(g[9][1]); });
  }
  return { FS, OFF, pair, matchPower, sim, init };
})();
if (typeof module !== 'undefined') module.exports = PAC;
