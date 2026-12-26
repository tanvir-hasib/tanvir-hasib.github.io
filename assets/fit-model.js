// "Fit the patient yourself": three unknown settings of the STN-GPe circuit, everything else fixed at the median of the 35 fits.
if (typeof require !== 'undefined') { globalThis.DSP = require('./dsp.js'); globalThis.STN = require('./stn-model.js'); }
const FIT = (() => {
  const KEYS = ['w_GS', 'log10_sig', 'k_d'], LO = [1, -.4, .65], HI = [5, .3, 1.3], N = 32768;
  const BASE = { w_GS: 2, w_CS: 1.354, w_TC: 3.035, log10_sig: -.27, log10_aH: -1.39, snr_S: -6, chi_S: 1.817, k_d: .858, g_ctx: 2.536, log10_flS: -.767, f_H: 290.6, lam_H: .506, sig_slow: .307, f_T: 5.66, w_TS: .781, bw_T: 1.8, kappa_H: .49, nu_H: 19.8 };
  // Spectrum of one 33-second recording: 42 bins of 1 Hz from 3 to 45 Hz, in dB.
  function spectrum(v, seed) { const th = { ...BASE }; KEYS.forEach((k, i) => th[k] = v[i]); const { P } = DSP.welch(STN.run(th, seed, N), 1000, 2000); return Array.from({ length: 42 }, (_, i) => 10 * Math.log10((P[2 * i + 6] + P[2 * i + 7]) / 2)); }
  const draw = R => LO.map((a, i) => a + (HI[i] - a) * R.uniform()), gap = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);
  // The trained network turns a spectrum into a mixture of Gaussians over the three settings (in logit space). Returns n posterior samples.
  function posterior(y, n = 4000, R = DSP.rng(11)) {
    const W = FIT_NET, K = W.K; let h = y.map((v, i) => (v - W.mean[i]) / W.sd[i]);
    W.layers.forEach(([w, b], l) => { h = b.map((c, j) => { let s = c; for (let i = 0; i < h.length; i++) s += h[i] * w[i][j]; return l < W.layers.length - 1 ? Math.tanh(s) : s; }); });
    const m = Math.max(...h.slice(0, K)), p = h.slice(0, K).map(v => Math.exp(v - m)), tot = p.reduce((a, b) => a + b);
    return Array.from({ length: n }, () => { let u = R.uniform() * tot, k = 0; while (k < K - 1 && (u -= p[k]) > 0) k++; const q = h.slice(K + 9 * k, K + 9 * k + 9), e = [R.normal(), R.normal(), R.normal()], z = [q[0] + Math.exp(q[3]) * e[0], q[1] + q[6] * e[0] + Math.exp(q[4]) * e[1], q[2] + q[7] * e[0] + q[8] * e[1] + Math.exp(q[5]) * e[2]]; return z.map((v, i) => LO[i] + (HI[i] - LO[i]) / (1 + Math.exp(-v))); });
  }
  return { posterior, KEYS, LO, HI, BASE, spectrum, draw, gap, hz: Array.from({ length: 42 }, (_, i) => 3.25 + i) };
})();
if (typeof module !== 'undefined') module.exports = FIT;
