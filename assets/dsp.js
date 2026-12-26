// Signal processing used by every simulator: FFT filtering, spectra, random numbers.
const DSP = (() => {
  const tw = {};
  function fft(re, im, inv) {                       // in-place radix-2, length must be a power of two
    const n = re.length;
    if (!tw[n]) { const c = new Float64Array(n / 2), s = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(2 * Math.PI * i / n); s[i] = -Math.sin(2 * Math.PI * i / n); } tw[n] = [c, s]; }
    const [C, S] = tw[n];
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, st = n / len;
      for (let i = 0; i < n; i += len) for (let k = 0, m = 0; k < h; k++, m += st) {
        const wr = C[m], wi = inv ? -S[m] : S[m], a = i + k, b = a + h, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  // Squared gain of a digital Butterworth band-pass run forwards and backwards (same as scipy butter + sosfiltfilt).
  function bpGain(f, lo, hi, fs, order = 4) {
    const w = Math.tan(Math.PI * f / fs), a = Math.tan(Math.PI * lo / fs), b = Math.tan(Math.PI * hi / fs);
    if (w <= 0) return 0;
    return 1 / (1 + (((w * w - a * b) / ((b - a) * w)) ** 2) ** order);
  }
  function mean(x) { let s = 0; for (const v of x) s += v; return s / x.length; }
  function sd(x) { const m = mean(x); let s = 0; for (const v of x) s += (v - m) ** 2; return Math.sqrt(s / x.length); }
  // Zero-phase band-pass. analytic=true also returns the envelope and phase.
  function bandpass(x, lo, hi, fs, analytic, order = 4) {
    const n = x.length, re = Float64Array.from(x), im = new Float64Array(n), m = mean(x);
    for (let i = 0; i < n; i++) re[i] -= m;
    fft(re, im);
    for (let k = 0; k < n; k++) { const f = Math.min(k, n - k) * fs / n; let g = f >= fs / 2 ? 0 : bpGain(f, lo, hi, fs, order); if (analytic) g *= k === 0 || k === n / 2 ? 1 : k < n / 2 ? 2 : 0; re[k] *= g; im[k] *= g; }
    fft(re, im, true);
    if (!analytic) return re;
    const env = new Float64Array(n), ph = new Float64Array(n);
    for (let i = 0; i < n; i++) { env[i] = Math.hypot(re[i], im[i]); ph[i] = Math.atan2(im[i], re[i]); }
    return { x: re, env, ph };
  }
  // The same filter for many channels, two at a time.
  function bandpassAll(X, lo, hi, fs) {
    const out = [], n = X[0].length, g = new Float64Array(n);
    for (let k = 0; k < n; k++) { const f = Math.min(k, n - k) * fs / n; g[k] = f >= fs / 2 ? 0 : bpGain(f, lo, hi, fs); }
    for (let c = 0; c < X.length; c += 2) {
      const re = Float64Array.from(X[c]), im = c + 1 < X.length ? Float64Array.from(X[c + 1]) : new Float64Array(n);
      fft(re, im); for (let k = 0; k < n; k++) { re[k] *= g[k]; im[k] *= g[k]; } fft(re, im, true);
      out.push(re); if (c + 1 < X.length) out.push(im);
    }
    return out;
  }
  function filterBy(x, gain, fs) {                  // any real, zero-phase gain(f)
    const n = x.length, re = Float64Array.from(x), im = new Float64Array(n); fft(re, im);
    for (let k = 0; k < n; k++) { const g = gain(Math.min(k, n - k) * fs / n); re[k] *= g; im[k] *= g; }
    fft(re, im, true); return re;
  }
  function welch(x, fs, nper) {                     // Hann, 50% overlap, constant detrend; nper may be any length
    const L = 1 << Math.ceil(Math.log2(nper)), exact = L === nper, half = nper >> 1, P = new Float64Array(half + 1), w = new Float64Array(nper); let sw = 0, c = 0;
    for (let i = 0; i < nper; i++) { w[i] = .5 - .5 * Math.cos(2 * Math.PI * i / nper); sw += w[i] * w[i]; }
    for (let s = 0; s + nper <= x.length; s += half) {
      const re = new Float64Array(nper), im = new Float64Array(nper); let m = 0;
      for (let i = 0; i < nper; i++) m += x[s + i]; m /= nper;
      for (let i = 0; i < nper; i++) re[i] = (x[s + i] - m) * w[i];
      if (exact) fft(re, im); else dft(re, im);
      for (let k = 0; k <= half; k++) P[k] += (re[k] ** 2 + im[k] ** 2) * (k === 0 || k === half ? 1 : 2); c++;
    }
    const f = new Float64Array(half + 1); for (let k = 0; k <= half; k++) { P[k] /= c * fs * sw; f[k] = k * fs / nper; }
    return { f, P };
  }
  const bl = {};
  function dft(re, im) {                            // Bluestein transform for lengths that are not a power of two
    const n = re.length; let q = bl[n];
    if (!q) { const M = 1 << Math.ceil(Math.log2(2 * n)), c = new Float64Array(n), s = new Float64Array(n), br = new Float64Array(M), bi = new Float64Array(M);
      for (let i = 0; i < n; i++) { const a = Math.PI * ((i * i) % (2 * n)) / n; c[i] = Math.cos(a); s[i] = -Math.sin(a); br[i] = c[i]; bi[i] = -s[i]; if (i) { br[M - i] = br[i]; bi[M - i] = bi[i]; } }
      fft(br, bi); q = bl[n] = { M, c, s, br, bi }; }
    const { M, c, s, br, bi } = q, ar = new Float64Array(M), ai = new Float64Array(M);
    for (let i = 0; i < n; i++) { ar[i] = re[i] * c[i] - im[i] * s[i]; ai[i] = re[i] * s[i] + im[i] * c[i]; }
    fft(ar, ai); for (let i = 0; i < M; i++) { const t = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = t; } fft(ar, ai, true);
    for (let i = 0; i < n; i++) { re[i] = ar[i] * c[i] - ai[i] * s[i]; im[i] = ar[i] * s[i] + ai[i] * c[i]; }
  }
  function rng(seed) {                              // sfc32 generator with uniform() and normal()
    let a = seed >>> 0, b = 0x9e3779b9, c = 0x243f6a88, d = 1, spare = null;
    const u = () => { const t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = (c << 21 | c >>> 11) + t | 0; return (t >>> 0) / 4294967296; };
    for (let i = 0; i < 20; i++) u();
    const normal = () => { if (spare !== null) { const s = spare; spare = null; return s; } let x, y, r; do { x = 2 * u() - 1; y = 2 * u() - 1; r = x * x + y * y; } while (r >= 1 || r === 0); r = Math.sqrt(-2 * Math.log(r) / r); spare = y * r; return x * r; };
    return { uniform: u, normal, noise: n => { const o = new Float64Array(n); for (let i = 0; i < n; i++) o[i] = normal(); return o; } };
  }
  function shaped(n, fs, R, gain) {                 // unit-variance noise with amplitude spectrum gain(f)
    const x = filterBy(R.noise(n), f => gain(Math.max(f, fs / n)), fs), m = mean(x), s = sd(x) + 1e-12; for (let i = 0; i < n; i++) x[i] = (x[i] - m) / s; return x;
  }
  function pct(x, p) { const s = Float64Array.from(x).sort(), i = (s.length - 1) * p / 100, l = Math.floor(i); return s[l] + (i - l) * ((s[l + 1] ?? s[l]) - s[l]); }
  return { fft, bpGain, bandpass, bandpassAll, filterBy, welch, rng, shaped, pct, mean, sd };
})();
if (typeof module !== 'undefined') module.exports = DSP;
