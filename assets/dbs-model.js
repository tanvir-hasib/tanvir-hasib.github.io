// Deep brain stimulation of the STN-GPe circuit: every pulse uses up transmitter at the connections it reaches
// (Tsodyks-Markram short-term depression), so the loop that carries the beta rhythm weakens.
if (typeof require !== 'undefined') { globalThis.DSP = require('./dsp.js'); globalThis.STN = require('./stn-model.js'); }
const DBS = (() => {
  // Connections: cortex->STN, GPe->STN, STN->GPe. U = share of transmitter released per spike, tau/tf = recovery and facilitation times (s).
  const SYN = [{ U: .5, tau: .671, tf: .017 }, { U: .25, tau: .706, tf: .021 }, { U: .5, tau: .671, tf: .017 }], RATE = [10, 75, 17], PHI = .45;
  // phi = share of connections each pulse reaches, f = pulses per second, on = stimulator state. Strength ramps over 0.1 s.
  function stim(phi, f, on = true, SY = SYN) {
    const u0 = SY.map((y, i) => y.U * (1 + y.tf * RATE[i]) / (1 + y.U * y.tf * RATE[i])), x0 = SY.map((y, i) => 1 / (1 + u0[i] * y.tau * RATE[i])), u = u0.slice(), x = x0.slice(), q = [1, 1, 1], pul = [0, 0, 0], delay = new Float64Array(30); let k = 0, wait = 0, a = 0, rest = [0, 0, 0];
    return { phi, f, on, q, get level() { return a; }, tick(dt) {
      a += Math.max(-dt / .1, Math.min(dt / .1, (this.on ? 1 : 0) - a)); wait -= dt; let hit = 0, w = 0; if (a > .001 && wait <= 0) { hit = 1; w = Math.min(1, -wait / dt); wait += 1 / this.f; if (wait < 0) wait = 1 / this.f; }
      for (let i = 0; i < 3; i++) { const y = SY[i], ui = u[i], xi = x[i]; x[i] += dt * ((1 - xi) / y.tau - ui * xi * RATE[i]); u[i] += dt * ((y.U - ui) / y.tf + y.U * (1 - ui) * RATE[i]); let r = 0; if (hit) { u[i] += y.U * (1 - u[i]); r = u[i] * x[i] / (u0[i] * x0[i]) / dt * a; x[i] *= 1 - u[i] * a; } const late = r * (1 - w); r = r * w + rest[i]; rest[i] = late; q[i] = u[i] * x[i] / (u0[i] * x0[i]); if (i === 2) { delay[k] = r; k = (k + 1) % 30; r = delay[k]; } pul[i] = r; }   // 6 ms axonal delay to the GPe
    }, mix(i, Y) { const s = this.phi; return s ? (1 - s) * Y + s * (q[i] * Y + pul[i]) : Y; } };
  }
  // Real-time beta detector: causal 13-35 Hz band-pass (two biquads) and a 100 ms smoothed amplitude.
  function sensor() {
    const mk = (type, f0) => { const w = 2 * Math.PI * f0 / 1000, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al, b = type === 'hp' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [(1 - c) / 2, 1 - c, (1 - c) / 2]; return [...b.map(v => v / a0), -2 * c / a0, (1 - al) / a0]; }, S = [mk('hp', 13), mk('lp', 35)], z = [[0, 0], [0, 0]]; let e = 0;
    return v => { S.forEach(([b0, b1, b2, a1, a2], i) => { const w = z[i], o = b0 * v + w[0]; w[0] = b1 * v - a1 * o + w[1]; w[1] = b2 * v - a2 * o; v = o; }); e += (Math.abs(v) - e) / 100; return [v, e]; };
  }
  // modes: 'off', 'cont' (always on), 'adapt' (on while beta is above thr), or an array that switches it, one value per ms.
  function run(th, mode, { phi = PHI, f = 130, thr = Infinity, syn = SYN } = {}, seed = 1, n = 32768) {
    const s = stim(phi, f, mode === 'cont', syn), p = STN.circuitParams(th); p.dbs = s; const e = STN.engine(p), noise = DSP.rng(seed * 7919 + 1).normal, sense = sensor(), burn = 3000, uS = new Float64Array(n), S = new Float64Array(n), env = new Float64Array(n), gate = new Uint8Array(n);
    for (let i = -burn; i < n; i++) { if (Array.isArray(mode) || ArrayBuffer.isView(mode)) s.on = i >= 0 && !!mode[i]; const o = e.next(1, noise), [, a] = sense(o.uS[0]); if (mode === 'adapt') s.on = a > thr; if (i >= 0) { uS[i] = o.uS[0]; S[i] = o.S[0]; env[i] = a; gate[i] = mode !== 'off' && s.on ? 1 : 0; } }
    return { uS, S, env, gate, lfp: STN.lfp({ uS, S }, th, DSP.rng(seed * 7919 + 2)), duty: DSP.mean(gate) };
  }
  const beta = x => { const { f, P } = DSP.welch(x, 1000, 2000); let s = 0; f.forEach((v, i) => { if (v >= 13 && v <= 35) s += P[i]; }); return s; };
  return { PHI, SYN, stim, sensor, run, beta };
})();
if (typeof module !== 'undefined') module.exports = DBS;
// Mean over the 35 fitted hemispheres at 45% strength (triggers at the 85th, 70th and 50th percentile): [time on %, beta power change %].
const DBS_COST = { h: 300, x: [0, 104], y: [-50, 3], xt: [0, 25, 50, 75, 100], yt: [-40, -20, 0], fmt: v => (v < 0 ? '−' : '') + Math.abs(v), xl: 'Time the stimulator is on (%)', xu: '% on', yl: 'Change in β power (%)', hover: false, series: [
  { name: 'Adaptive', col: '--third', mark: 1, pts: [[0, 0], [8, -14.9], [15, -20.2], [26, -25.5]] }, { name: 'Same amount, wrong moments', col: '--trace', mark: 1, dash: 1, pts: [[0, 0], [8, -5.5], [15, -11], [26, -16.6]] }, { name: 'Continuous', col: '--on', dots: 1, pts: [[100, -44.9]] }] };
if (typeof module !== 'undefined') module.exports.COST = DBS_COST;
