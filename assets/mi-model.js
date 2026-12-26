// Motor imagery decoder: causal 8-30 Hz filter, 2 s covariance, Riemannian tangent space, logistic regression.
const MI = (() => {
  const FS = 160, NC = 16, WIN = 320, CUE = 480, CH = 'FC5 FC3 FC1 FC2 FC4 FC6 C5 C3 C1 Cz C2 C4 C6 CP3 CPz CP4'.split(' ');
  // Head positions (x right, y front), unit circle = head outline.
  const POS = [[-.62, .2], [-.41, .2], [-.2, .2], [.2, .2], [.41, .2], [.62, .2], [-.64, 0], [-.42, 0], [-.21, 0], [0, 0], [.21, 0], [.42, 0], [.64, 0], [-.41, -.2], [0, -.2], [.41, -.2]];
  const SOS = [[0.01397742559072118, 0.02795485118144236, 0.01397742559072118, -0.8160147868591654, 0.3112202785898096], [1, 2, 1, -1.4180793140405759, 0.5614248698642595], [1, -2, 1, -0.6691559641450513, 0.6400830173610834], [1, -2, 1, -1.7615861237988146, 0.8580027030590058]];
  const ZI = [[0.09892459851141769, -0.021159973803699876], [3.0375834849431325, -1.6558588928228382], [-3.1504855090452715, 3.1504855090452715], [0, 0]];
  const by = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer; let W = null;
  const load = p => p.raw ? p : Object.assign(p, { raw: new Int16Array(by(p.x)), M: Float64Array.from(new Float32Array(by(p.M))) });
  function trial(p, k) {                             // one trial: raw and causally filtered channels, in microvolts
    load(p); const raw = [], flt = []; for (let c = 0; c < NC; c++) { const o = (k * NC + c) * p.len, x = new Float64Array(p.len), y = new Float64Array(p.len), z = ZI.map(q => [q[0] * p.raw[o] / 2, q[1] * p.raw[o] / 2]);
      for (let i = 0; i < p.len; i++) { let v = x[i] = p.raw[o + i] / 2; for (let s = 0; s < 4; s++) { const [b0, b1, b2, a1, a2] = SOS[s], w = z[s], u = b0 * v + w[0]; w[0] = b1 * v - a1 * u + w[1]; w[1] = b2 * v - a2 * u; v = u; } y[i] = v; } raw.push(x); flt.push(y); } return { raw, flt, y: p.y[k] };
  }
  function eigh(a) {                                 // Jacobi, symmetric 16 x 16
    const n = NC, V = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, j) => +(i === j)));
    for (let s = 0; s < 40; s++) { let off = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) off += a[i][j] ** 2; if (off < 1e-22) break;
      for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) { if (Math.abs(a[p][q]) < 1e-300) continue; const h = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = (h < 0 ? -1 : 1) / (Math.abs(h) + Math.sqrt(h * h + 1)), c = 1 / Math.sqrt(t * t + 1), d = t * c;
        for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - d * y; a[k][q] = d * x + c * y; } for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - d * y; a[q][k] = d * x + c * y; } for (let k = 0; k < n; k++) { const x = V[p][k], y = V[q][k]; V[p][k] = c * x - d * y; V[q][k] = d * x + c * y; } } }
    return { w: a.map((r, i) => r[i]), V };
  }
  function prob(p, t, end) {                         // probability of a right-hand trial from the 2 s that end at sample `end`
    load(p); W ??= new Float32Array(by(MI_W)); const S = Array.from({ length: NC }, () => new Float64Array(NC)), Z = t.flt.map(x => { const z = x.slice(end - WIN, end), m = z.reduce((a, b) => a + b) / WIN; return z.map(v => v - m); });
    let tr = 0, sq = 0; for (let i = 0; i < NC; i++) for (let j = 0; j <= i; j++) { let s = 0; for (let k = 0; k < WIN; k++) s += Z[i][k] * Z[j][k]; S[i][j] = S[j][i] = s / WIN; }
    for (let i = 0; i < NC; i++) { tr += S[i][i]; for (let j = 0; j < NC; j++) sq += S[i][j] ** 2; } const mu = tr / NC, a = sq / NC / NC, g = Math.min(1, (a + mu * mu) / ((WIN + 1) * (a - mu * mu / NC)));   // OAS shrinkage
    for (let i = 0; i < NC; i++) for (let j = 0; j < NC; j++) S[i][j] = (1 - g) * S[i][j] + (i === j ? g * mu : 0);
    const M = p.M, T = Array.from({ length: NC }, (_, i) => Float64Array.from({ length: NC }, (_, j) => { let s = 0; for (let k = 0; k < NC; k++) s += M[i * NC + k] * S[k][j]; return s; })), A = T.map(r => Float64Array.from({ length: NC }, (_, j) => { let s = 0; for (let k = 0; k < NC; k++) s += r[k] * M[j * NC + k]; return s; }));
    const { w, V } = eigh(A), l = w.map(Math.log); let z = W[136], q = 0; for (let i = 0; i < NC; i++) for (let j = i; j < NC; j++) { let s = 0; for (let k = 0; k < NC; k++) s += l[k] * V[k][i] * V[k][j]; z += W[q++] * s * (i === j ? 1 : Math.SQRT2); } return 1 / (1 + Math.exp(-z));
  }
  return { FS, CH, POS, CUE, WIN, STEP: 16, DECIDE: CUE + 400, trial, prob };
})();
