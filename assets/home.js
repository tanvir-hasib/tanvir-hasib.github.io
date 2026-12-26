{
  // Projects come from projects.js.
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  $('#jobs').innerHTML = PROJECTS.map(p => `<article class="job"><h3>${esc(p.title)}</h3><b class="n">${esc(p.number)}</b><p class="cap">${esc(p.caption)}</p><p>${esc(p.text)}</p>${p.link ? `<a href="${esc(p.link)}">Code on GitHub</a>` : ''}</article>`).join('');
  const by = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const b = Brain($('#brain'), { az: 158, el: 42, spin: 5, zoom: .96, frame: (S, t) => { const i = t * 16 % (HERO.env.length - 1), k = Math.floor(i); S.gain = Math.min(1, .25 + 1.1 * (HERO.env[k] + (i - k) * (HERO.env[k + 1] - HERO.env[k])) / 255); } });
  b.set(new Uint16Array(by(HERO.kept).buffer), by(HERO.map));
  Chart($('#t2'), { h: 220, x: [-10.5, 5.5], y: [0, 125], xt: [-10, -5, 0, 5], yt: [0, 50, 100], xf: v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), xl: 'Burst strength (dB, compared with background β)', xu: 'dB', yl: 'Error of the map (mm), left motor cortex', series: [['Detected bursts', '--off', 'dSPM'], ['True burst times', '--on', 'dSPM_oracle']].map(([name, col, m]) => ({ name, col, mark: 1, pts: BURST_REF.L_M1_hand[m].map((v, i) => [-10 + 5 * i, v[0]]) })) });
  (async () => {
    await tick(); const p = STN_PATIENTS.find(q => q.id.startsWith('2IhVOz') && q.id.endsWith('left')), th = Object.fromEntries(STN_PARAMS.map((k, i) => [k, p.off[i]])), n = 8192, X = [STN.run(th, 3, n), STN.run({ ...th, w_GS: th.w_GS * .76 }, 3, n)].map(x => DSP.bandpass(x, 13, 35, 1000, true)), thr = DSP.pct(X[0].env, 75), mx = DSP.pct(X[0].env, 99.8);
    Strip($('#t1'), { fs: 1000, win: 3, speed: .5, rows: X.map((q, i) => ({ label: ['Off', 'On'][i], col: ['--off', '--on'][i], y: q.x.map(v => v / mx), hot: Uint8Array.from(q.env, v => v > thr) })) });
    await tick(); PAC.init(); await tick(); const r = PAC.sim(PAC.OFF, 8000, 2);
    Strip($('#t3'), { fs: 1000, win: 2, speed: .25, gutter: 24, rows: columnRows(r) });
  })();
  function columnRows(r) { return [['δ', '--third', r.d], ['β', '--off', r.b], ['γ', '--on', r.g]].map(([label, col, y]) => { const m = DSP.mean(y), k = DSP.pct(y.map(v => Math.abs(v - m)), 99.5); return { label, col, y: y.map(v => Math.max(-1, Math.min(1, (v - m) / k))) }; }); }
}
