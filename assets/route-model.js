// Full circuit with one motor-cortex node: a JavaScript port of simulate_bgtc in pd-stn-cortex-nmm (src/bgtc.py).
// Cortex, striatum (D1, D2), GPe, STN, GPi and thalamus. Levodopa acts on GPe→STN coupling only.
const ROUTE = (() => {
  const DT = 2e-4, TAU_SLOW = .5, HP = .5, HPB = .05, TH = 10, RS = 100;
  const N = { S: 0, G: 1, D1: 2, D2: 3, I: 4, T: 5 }, M = [300, 400, 65, 65, 400, 300], B = [17, 75, 2, 2, 80, 15], E = 6, IN = 7, U = 8, Z0 = 9;
  // delay chains: source (C = cortex), mean delay in s, scaled by k_d
  const CH = [['SG', 0, 6e-3, 1], ['GS', 1, 6e-3, 1], ['GG', 1, 4e-3, 1], ['CS', -1, 5.5e-3], ['CD', -1, 5.5e-3], ['D2G', 3, 5e-3], ['D1I', 2, 5e-3], ['SI', 0, 6e-3], ['GI', 1, 3e-3], ['IT', 4, 5e-3], ['TC', 5, 3e-3], ['CT', -1, 8e-3]];
  const z = Object.fromEntries(CH.map((c, i) => [c[0], Z0 + 3 * i + 2])), NY = Z0 + 3 * CH.length, C0 = RS * .05;
  const F = (x, k) => M[k] / (1 + ((M[k] - B[k]) / B[k]) * Math.exp(-4 * x / M[k])), sig = (x, a, t) => 1 / (1 + Math.exp(-a * (x - t))) - 1 / (1 + Math.exp(a * t));
  const OFF = { w_gs: 1.89, w_cs: 1.46, k_d: .83, sig_bg: 10 ** -.188, sig_slow: .368, w_tc: 1.14, tau: .6, P: 1.97, lev: 1, g: 1 };   // median OFF values of the study
  // p can be changed at any time: lev multiplies GPe→STN coupling, g is the strength of the route to the cortex.
  // next(n, noise) advances n milliseconds; noise() is called 8 times per step (S, G, slow gain, cortex, D1, D2, GPi, thalamus).
  function engine(p) {
    const Y = new Float64Array(NY), A = new Float64Array(NY), D = new Float64Array(NY), Q = new Float64Array(NY), n_ = new Float64Array(8), q = Math.sqrt(DT), m = { CS: C0, CD: C0, CT: C0, TC: B[5] };
    for (let i = 0; i < 6; i++) Y[i] = B[i]; Y[E] = Y[IN] = .05; CH.forEach((c, i) => { for (let j = 0; j < 3; j++) Y[Z0 + 3 * i + j] = c[1] < 0 ? C0 : B[c[1]]; });
    let kr, tS, tG, tE, w_it, sd;
    function set() { tS = 6e-3 * p.k_d; tG = 14e-3 * p.k_d; tE = .045 * p.tau; w_it = p.g / p.w_tc; kr = CH.map(c => 3 / (c[2] * (c[3] ? p.k_d : 1))); sd = [p.sig_bg / tS, p.sig_bg / tG, p.sig_slow * Math.sqrt(2 / TAU_SLOW), .003 / tE, .1 / 8e-3, .1 / 8e-3, .2 / 14e-3, .2 / 10e-3].map(v => v * q); }
    function drift(Y, d) {
      const xe = 16 * Y[E] - 12 * Y[IN] + p.P + p.w_tc * (Y[z.TC] - m.TC) / TH, xi = 15 * Y[E] - 3 * Y[IN], cd = Y[z.CD] - m.CD;
      d[E] = (-Y[E] + (1 - Y[E]) * sig(xe, 1.3, 4)) / tE; d[IN] = (-Y[IN] + (1 - Y[IN]) * sig(xi, 2, 3.7)) / tE;
      d[0] = (F(p.w_cs * (Y[z.CS] - m.CS) - p.w_gs * p.lev * Math.exp(Y[U]) * (Y[z.GS] - B[1]), 0) - Y[0]) / tS;
      d[1] = (F(4.87 * (Y[z.SG] - B[0]) - .53 * (Y[z.GG] - B[1]) - (Y[z.D2G] - B[3]), 1) - Y[1]) / tG;
      d[2] = (F(cd, 2) - Y[2]) / 8e-3; d[3] = (F(cd, 3) - Y[3]) / 8e-3;
      d[4] = (F(-(Y[z.D1I] - B[2]) + 3 * (Y[z.SI] - B[0]) - .5 * (Y[z.GI] - B[1]), 4) - Y[4]) / 14e-3;
      d[5] = (F(-w_it * (Y[z.IT] - B[4]) + .5 * (Y[z.CT] - m.CT), 5) - Y[5]) / 10e-3; d[U] = -Y[U] / TAU_SLOW;
      for (let h = 0, r = Z0; h < CH.length; h++, r += 3) { const k = kr[h], s = CH[h][1]; d[r] = k * ((s < 0 ? RS * Y[E] : Y[s]) - Y[r]); d[r + 1] = k * (Y[r] - Y[r + 1]); d[r + 2] = k * (Y[r + 1] - Y[r + 2]); }
    }
    const kick = [0, 1, U, E, 2, 3, 4, 5];
    return { p, next(n, noise) {
      set(); const o = { S: 0, G: 0, D1: 0, D2: 0, I: 0, T: 0, C: 0 }; for (const k in o) o[k] = new Float64Array(n);
      for (let r = 0; r < n; r++) {
        for (let s = 0; s < 5; s++) {
          m.CS += DT / HP * (Y[z.CS] - m.CS); m.CD += DT / HP * (Y[z.CD] - m.CD); m.CT += DT / HP * (Y[z.CT] - m.CT); m.TC += DT / HPB * (Y[z.TC] - m.TC);
          for (let i = 0; i < 8; i++) n_[i] = noise() * sd[i];
          drift(Y, A); for (let i = 0; i < NY; i++) Q[i] = Y[i] + DT * A[i]; for (let i = 0; i < 8; i++) Q[kick[i]] += n_[i];
          drift(Q, D); for (let i = 0; i < NY; i++) Y[i] += .5 * DT * (A[i] + D[i]); for (let i = 0; i < 8; i++) Y[kick[i]] += n_[i];
        }
        for (const k in N) o[k][r] = Y[N[k]]; o.C[r] = RS * Y[E];
      }
      return o;
    } };
  }
  return { engine, OFF, NOISE: 40 };
})();
if (typeof module !== 'undefined') module.exports = ROUTE;
