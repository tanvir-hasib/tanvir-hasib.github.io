// Cortex-STN-GPe circuit and STN-LFP observation model: a JavaScript port of pd-stn-circuit-sbi v5.1.
if (typeof require !== 'undefined') globalThis.DSP = require('./dsp.js');
const STN = (() => {
  const FS = 1000, DT = 2e-4, BURN = 2, TAU_SLOW = .5, K = 3, UREF = 50, BREF = 50, HFO_BW = 25;
  const c = { tS: 6e-3, tG: 14e-3, tE: 10e-3, tI: 15e-3, MS: 300, BS: 17, MG: 400, BG: 75, ME: 100, BE: 10, MI: 100, BI: 10, SG: 6e-3, GS: 6e-3, GG: 4e-3, CS: 5.5e-3, SC: 20e-3 };
  const F = (x, M, B) => M / (1 + ((M - B) / B) * Math.exp(-4 * x / M));
  // One running circuit. p can be changed at any time: w_GS w_CS w_TC sig k_d g_ctx sig_slow.
  // next(n, noise) advances n milliseconds and returns the STN drive uS and the STN, GPe and cortex rates at 1 kHz.
  function engine(p) {
    const Y = new Float64Array(20), A = new Float64Array(20), B = new Float64Array(20), Q = new Float64Array(20), src = [0, 1, 1, 2, 0], base = [c.BS, c.BG, c.BE, c.BI];
    for (let i = 0; i < 4; i++) Y[i] = base[i]; for (let h = 0; h < 5; h++) for (let j = 0; j < 3; j++) Y[4 + 3 * h + j] = base[src[h]];
    let tS, tG, kr, wIE, wEI, g0, g1, g2, g3, uS = 0, prev = null; const q = Math.sqrt(DT);
    function set() { const k = p.k_d; tS = c.tS * k; tG = c.tG * k; kr = [K / c.SG / k, K / c.GS / k, K / c.GG / k, K / c.CS, K / c.SC]; wIE = 2 * p.g_ctx; wEI = 2 * p.g_ctx; g0 = p.sig / tS * q; g1 = p.sig / tG * q; g2 = p.sig / c.tE * q; g3 = p.sig_slow * Math.sqrt(2 / TAU_SLOW) * q; }
    const drift = (Y, d) => {
      const D = p.dbs, cs = D ? D.mix(0, Y[15]) : Y[15], gs = D ? D.mix(1, Y[9]) : Y[9], sg = D ? D.mix(2, Y[6]) : Y[6];   // optional stimulation, see dbs-model.js
      uS = p.w_CS * (cs - c.BE) - p.w_GS * Math.exp(Y[19]) * (gs - c.BG);
      const uG = 4.87 * (sg - c.BS) - .53 * (Y[12] - c.BG), uE = (Y[2] - c.BE) - wIE * (Y[3] - c.BI) - p.w_TC * (Y[18] - c.BS), uI = wEI * (Y[2] - c.BE) - .5 * (Y[3] - c.BI);
      d[0] = (F(uS, c.MS, c.BS) - Y[0]) / tS; d[1] = (F(uG, c.MG, c.BG) - Y[1]) / tG; d[2] = (F(uE, c.ME, c.BE) - Y[2]) / c.tE; d[3] = (F(uI, c.MI, c.BI) - Y[3]) / c.tI;
      for (let h = 0, r = 4; h < 5; h++, r += 3) { d[r] = kr[h] * (Y[src[h]] - Y[r]); d[r + 1] = kr[h] * (Y[r] - Y[r + 1]); d[r + 2] = kr[h] * (Y[r + 1] - Y[r + 2]); }
      d[19] = -Y[19] / TAU_SLOW;
    };
    return { p, next(n, noise) {
      set(); const oU = new Float64Array(n), oS = new Float64Array(n), oG = new Float64Array(n), oE = new Float64Array(n);
      for (let r = 0; r < n; r++) {
        let a = 0, b = 0, up = 0, down = 0;
        for (let j = 0; j < 5; j++) {
          if (p.dbs) p.dbs.tick(DT);
          const n0 = noise() * g0, n1 = noise() * g1, n2 = noise() * g2, n3 = noise() * g3;
          drift(Y, A); a += uS; b += Y[0]; up += uS * (j + 1); down += uS * (4 - j);
          for (let i = 0; i < 20; i++) Q[i] = Y[i] + DT * A[i];
          Q[0] += n0; Q[1] += n1; Q[2] += n2; Q[19] += n3; drift(Q, B);
          for (let i = 0; i < 20; i++) Y[i] += .5 * DT * (A[i] + B[i]);
          Y[0] += n0; Y[1] += n1; Y[2] += n2; Y[19] += n3;
        }
        oU[r] = p.dbs ? ((prev ?? a * 3) + down) / 25 : a / 5; prev = up;   // stimulated runs: 2 ms triangular filter, so pulses do not alias
        oS[r] = b / 5; oG[r] = Y[1]; oE[r] = Y[2];
      }
      return { uS: oU, S: oS, G: oG, E: oE };
    } };
  }
  const circuit = (p, seconds, noise) => engine(p).next(Math.round(seconds * FS), noise);
  const circuitParams = th => ({ w_GS: th.w_GS, w_CS: th.w_CS, w_TC: th.w_TC, sig: 10 ** th.log10_sig, k_d: th.k_d, g_ctx: th.g_ctx, sig_slow: th.sig_slow });
  const NOTCH = [50, 100, 150, 200, 250, 300, 350, 400, 450, 293, 307, 314, 321];
  const keep = f => NOTCH.every(q => Math.abs(f - q) > 2);
  function notchGain(f) {                           // product of iirnotch(f0, Q = f0) gains, forwards and backwards
    let g = 1; const w = 2 * Math.PI * f / FS;
    for (const f0 of NOTCH) { const c0 = Math.cos(2 * Math.PI * f0 / FS), be = Math.tan(Math.PI / FS), G = 1 / (1 + be), cr = Math.cos(w), sr = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w), a1 = -2 * G * c0, a2 = 2 * G - 1;
      const nr = G * (1 - 2 * c0 * cr + c2), ni = G * (2 * c0 * sr - s2), dr = 1 + a1 * cr + a2 * c2, di = -a1 * sr - a2 * s2; g *= (nr * nr + ni * ni) / (dr * dr + di * di); }
    return g;
  }
  function lfp(rec, th, R) {                        // circuit traces to a bipolar STN-LFP (power-of-two length)
    const n = rec.uS.length, m = DSP.mean(rec.uS), u = rec.uS.map(v => v - m), env = DSP.bandpass(u, 13, 35, FS, true).env, half = 250, cs = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) cs[i + 1] = cs[i] + env[i];
    const zr = R.noise(n), zi = R.noise(n); DSP.fft(zr, zi);
    for (let k = 0; k < n; k++) { const f = Math.min(k, n - k) * FS / n, g = 1 / Math.hypot(f, HFO_BW); zr[k] *= g; zi[k] *= g; } DSP.fft(zr, zi, true);
    let pw = 0; for (let i = 0; i < n; i++) pw += zr[i] ** 2 + zi[i] ** 2; const zn = 1 / Math.sqrt(pw / n / 2);
    const mS = DSP.mean(rec.S), sS = DSP.sd(rec.S) + 1e-12, bg = 10 ** (-th.snr_S / 20), aH = 10 ** th.log10_aH, fl = 10 ** th.log10_flS * bg;
    const low = DSP.shaped(n, FS, R, f => 1 / Math.hypot(f - th.f_T, th.bw_T)), ap = DSP.shaped(n, FS, R, f => f ** (-th.chi_S / 2)), x = new Float64Array(n); let ph = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - half), b = Math.min(n, i + half), Eb = Math.max((cs[b] - cs[a]) / (b - a) / BREF, 1e-3);
      ph += 2 * Math.PI * Math.min(470, Math.max(150, th.f_H - th.nu_H * Math.log(Eb))) / FS;
      x[i] = u[i] / UREF + aH * Eb ** (-th.kappa_H) * (1 + th.lam_H * Math.tanh((rec.S[i] - mS) / sS)) * zn * (zr[i] * Math.cos(ph) - zi[i] * Math.sin(ph)) + th.w_TS * low[i] + bg * ap[i] + fl * R.normal();
    }
    return DSP.filterBy(x, notchGain, FS);
  }
  function aperiodic(f, P, lo, hi, iter = 2) {      // robust 1/f fit used by the study
    const X = [], Y = []; for (let i = 0; i < f.length; i++) if (f[i] >= lo && f[i] <= hi && keep(f[i])) { X.push(Math.log10(f[i])); Y.push(Math.log10(P[i])); }
    let w = X.map(() => 1), s, o;
    for (let q = 0; q <= iter; q++) { let sw = 0, mx = 0, my = 0, a = 0, b = 0; X.forEach((x, i) => { sw += w[i]; mx += w[i] * x; my += w[i] * Y[i]; }); mx /= sw; my /= sw; X.forEach((x, i) => { a += w[i] * (x - mx) * (Y[i] - my); b += w[i] * (x - mx) ** 2; }); s = a / b; o = my - s * mx; const r = X.map((x, i) => Y[i] - (o + s * x)), t = DSP.pct(r, 60); w = r.map(v => v <= t ? 1 : 0); }
    return [-s, o];
  }
  function stats(x) {
    const s = DSP.sd(x), z = x.map(v => v / s), { f, P } = DSP.welch(z, FS, 2000), [ap, off] = aperiodic(f, P, 2, 45); let b = 0, nb = 0, pk = 0, best = -9;
    for (let i = 1; i < f.length; i++) if (f[i] >= 13 && f[i] <= 35 && keep(f[i])) { const v = Math.log10(P[i]) - (off - ap * Math.log10(f[i])); b += v; nb++; if (f[i] >= 15 && v > best) { best = v; pk = f[i]; } }
    const env = DSP.bandpass(z, 13, 35, FS, true).env.slice(1000, z.length - 1000), t = DSP.pct(env, 75), d = []; let run = 0;
    for (let i = 0; i <= env.length; i++) if (env[i] > t) run++; else { if (run >= 50) d.push(run / FS); run = 0; }
    const h = DSP.welch(z, FS, 1000), band = (a, e) => { let q = 0, m = 0; h.f.forEach((v, i) => { if (v >= a && v <= e && keep(v)) { q += h.P[i]; m++; } }); return q / m; };
    return [b / nb, pk, d.length ? DSP.mean(d) : 0, d.length / (env.length / FS), Math.log10(band(300, 400) / band(200, 290))];
  }
  // One simulated recording: 65.5 s after burn-in. The same seed gives the same input noise.
  function run(th, seed, n = 65536) {
    const p = circuitParams(th), r = circuit(p, n / FS + BURN, DSP.rng(seed * 7919 + 1).normal), d = BURN * FS;
    return lfp({ uS: r.uS.slice(d), S: r.S.slice(d) }, th, DSP.rng(seed * 7919 + 2));
  }
  return { FS, engine, circuitParams, circuit, lfp, stats, run, keep, notchGain };
})();
if (typeof module !== 'undefined') module.exports = STN;
