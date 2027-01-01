// Shortcut audit of Alzheimer's EEG datasets: (1) a simulated study whose model trains in the browser, (2) the paper's real band-power model.
if (typeof require !== 'undefined') { globalThis.DSP = require('./dsp.js'); globalThis.AUDIT = require('./audit-weights.js'); }
const SHORTCUT = (() => {
  const G = ['AD', 'FTD', 'CN'], WIDTH = [3, 4, 5, 17, 15], log = Math.log10, NTRAIN = 60, NTEST = 200;
  // 1. Simulated people. Bands: delta, theta, alpha, beta, 30-45 Hz. The first four bands (means, spread, AD and FTD differences) come from ds004504; the last one is illustrative.
  const BASE = [-1.123, -1.537, -1.012, -1.903, -2.6], SHIFT = { AD: [.188, .334, -.343, -.14, 0], FTD: [.103, .191, -.257, -.017, 0], CN: [0, 0, 0, 0, 0] }, AMP = .308;
  const COV = [[.0716, .025, -.0481, -.0102, 0], [.025, .0426, -.0245, -.0192, 0], [-.0481, -.0245, .0646, .0119, 0], [-.0102, -.0192, .0119, .053, .03], [0, 0, 0, .03, .0625]];
  const L = COV.map(r => r.map(() => 0)); for (let i = 0; i < 5; i++) for (let j = 0; j <= i; j++) { let s = COV[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; }
  function people(seed) { const R = DSP.rng(seed * 7919 + 3), make = n => G.flatMap((g, k) => Array.from({ length: n }, () => { const z = [0, 0, 0, 0, 0].map(() => R.normal()), a = R.normal() * AMP; return { g, k, e: L.map((r, i) => a + BASE[i] + r.reduce((s, v, j) => s + v * z[j], 0)) }; })); return { train: make(NTRAIN), same: make(NTEST), other: make(NTEST) }; }
  // What is stored in a person's file. Only patient files of hospital A (odd = true) are louder or filtered differently.
  const file = (p, o, odd) => p.e.map((v, b) => v + o.disease * SHIFT[p.g][b] + (odd && p.k < 2 ? log(o.loud) - (b === 4 ? o.filter / 10 : 0) : 0));
  const features = (x, o) => { const n = o.low ? 4 : 5, y = x.slice(0, n); if (!o.level) return y; const t = log(y.reduce((s, v, b) => s + WIDTH[b] * 10 ** v, 0)); return y.map(v => v - t); };
  const soft = l => { const m = Math.max(...l), e = l.map(v => Math.exp(v - m)), s = e[0] + e[1] + e[2]; return e.map(v => v / s); };
  // Three-group logistic regression by gradient descent. Returns the model after each of the steps in `keep`.
  function train(X, y, keep = [400]) {
    const d = X[0].length, n = X.length, mu = X[0].map((_, j) => X.reduce((s, x) => s + x[j], 0) / n), sd = mu.map((m, j) => Math.sqrt(X.reduce((s, x) => s + (x[j] - m) ** 2, 0) / n) + 1e-9), Z = X.map(x => x.map((v, j) => (v - mu[j]) / sd[j])), W = [0, 1, 2].map(() => new Array(d + 1).fill(0)), out = [];
    const model = () => { const w = W.map(r => r.slice()); return x => soft(w.map(r => r[d] + x.reduce((s, v, j) => s + r[j] * (v - mu[j]) / sd[j], 0))); }; if (keep[0] === 0) out.push(model());
    for (let t = 1; t <= keep[keep.length - 1]; t++) { const g = W.map(r => r.map((v, j) => j < d ? .01 * v : 0)); Z.forEach((z, i) => { const p = soft(W.map(r => r[d] + z.reduce((s, v, j) => s + v * r[j], 0))); for (let k = 0; k < 3; k++) { const e = (p[k] - (y[i] === k ? 1 : 0)) / n; for (let j = 0; j < d; j++) g[k][j] += e * z[j]; g[k][d] += e; } }); W.forEach((r, k) => r.forEach((_, j) => r[j] -= 1.2 * g[k][j])); if (keep.includes(t)) out.push(model()); }
    return out;
  }
  function auc(a, b) { const s = [...a.map(v => [v, 1]), ...b.map(v => [v, 0])].sort((p, q) => p[0] - q[0]); let r = 0; for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j][0] === s[i][0]) j++; for (let k = i; k < j; k++) if (s[k][1]) r += (i + j + 1) / 2; i = j; } return (r - a.length * (a.length + 1) / 2) / (a.length * b.length); }
  function scores(P, Q) { const pair = (a, b) => { const s = k => Q.filter((_, i) => P[i].k === k).map(q => q[a] / (q[a] + q[b] + 1e-300)); return auc(s(a), s(b)); }; return { adcn: pair(0, 2), ftdcn: pair(1, 2), adftd: pair(0, 1), acc: Q.filter((q, i) => q.indexOf(Math.max(...q)) === P[i].k).length / Q.length }; }
  function study(pop, o, keep) { const f = (P, odd) => P.map(p => features(file(p, o, odd), o)), A = f(pop.same, true), B = f(pop.other, false), m = train(f(pop.train, true), pop.train.map(p => p.k), keep); return m.map(h => { const a = A.map(h), b = B.map(h); return { a, b, same: scores(pop.same, a), other: scores(pop.other, b) }; }); }

  // 2. The real model. Features: log10 power of 19 channels in 4 bands, after the median channel is scaled to the same power.
  const CH = ['Fp1', 'Fp2', 'F7', 'F3', 'Fz', 'F4', 'F8', 'T3', 'C3', 'Cz', 'C4', 'T4', 'T5', 'P3', 'Pz', 'P4', 'T6', 'O1', 'O2'];
  const power = f => { const p = CH.map((_, c) => [0, 1, 2, 3].reduce((s, b) => s + WIDTH[b] * 10 ** f[19 * b + c], 0)).sort((a, b) => a - b); return log(p[9]); };
  // start: 'A', 'C' or 'F' (group average); gain: 4 band multipliers; amp: overall multiplier of the amplitude.
  function person(start, gain, amp) {
    const M = AUDIT, f0 = M.avg[start], raw = f0.map((v, i) => v + log(gain[Math.floor(i / 19)]) + 2 * log(amp)), shift = power(f0) - power(raw), f = raw.map(v => v + shift), part = f.map((v, i) => M.w[i] * (v - M.mean[i]) / M.sd[i]), sum = (a, g) => a.reduce((s, v, i) => s + (g(i) ? v : 0), 0);
    const bands = [0, 1, 2, 3].map(b => sum(part, i => Math.floor(i / 19) === b)), chans = CH.map((_, c) => sum(part, i => i % 19 === c)), z = [0, 1, 2, 3].map(b => sum(f, i => Math.floor(i / 19) === b) / 19 - M.bm[b]), odd = z.reduce((s, a, i) => s + z.reduce((t, c, j) => t + a * M.bi[i][j] * c, 0), 0);
    return { raw, score: 1 / (1 + Math.exp(-(M.b + bands.reduce((s, v) => s + v, 0)))), bands, chans, odd: odd > M.bmax };
  }
  return { G, WIDTH, CH, people, file, study, person, auc };
})();
if (typeof module !== 'undefined') module.exports = SHORTCUT;
