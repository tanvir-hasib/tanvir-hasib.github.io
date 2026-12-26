{
  const who = $('#who'), S = { lev: $('#lev'), gs: $('#gs'), cs: $('#cs'), kd: $('#kd'), sl: $('#sl') }, names = ['β power above background (log10)', 'β peak frequency (Hz)', 'β burst duration (s)', 'β bursts per second', 'Fast/slow HFO ratio (log10)'], sg = (v, d = 3) => (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(v).toFixed(d), num = (v, d = 3) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  who.innerHTML = STN_PATIENTS.map((p, i) => `<option value="${i}">${p.id}</option>`).join(''); who.value = STN_PATIENTS.findIndex(p => p.id === '2IhVOz · left');
  const params = p => Object.fromEntries(STN_PARAMS.map((k, i) => [k, p.off[i]])); let th, seed = 1, job = 0;
  const strip = Strip($('#strip'), { fs: 500, win: 3, rows: [] }), psd = Chart($('#psd'), { x: [3, 45], y: [-40, -20], band: [13, 35, 'β band'], xl: 'Frequency (Hz)', xu: 'Hz', yl: 'Power (dB, model units)', fmt: v => num(v, v % 1 ? 1 : 0), series: [] });
  function load() { th = params(STN_PATIENTS[who.value]); S.gs.value = th.w_GS; S.cs.value = th.w_CS; S.kd.value = th.k_d; S.sl.value = th.sig_slow; Object.values(S).forEach(r => r.show()); }
  async function run() {
    const id = ++job; $('#say').textContent = 'Simulating…'; await tick(); await tick(); if (id !== job) return; const t = { ...th, w_GS: +S.gs.value, w_CS: +S.cs.value, k_d: +S.kd.value, sig_slow: +S.sl.value }, X = [STN.run(t, seed)]; await tick(); if (id !== job) return; X.push(STN.run({ ...t, w_GS: t.w_GS * S.lev.value }, seed));
    const A = X.map(STN.stats), B = X.map(x => DSP.bandpass(x, 13, 35, 1000, true)), thr = DSP.pct(B[0].env, 75), mx = DSP.pct(B[0].env, 99.8), every = (v, f) => Float32Array.from({ length: 15000 }, (_, i) => f(v[2 * i]));
    strip.rows(B.map((b, i) => ({ label: ['Off', 'On'][i], col: ['--off', '--on'][i], y: every(b.x, v => v / mx), hot: every(b.env, v => v > thr) })));
    const P = X.map(x => { const w = DSP.welch(x, 1000, 2000); return Array.from(w.f, (f, i) => [f, 10 * Math.log10(w.P[i])]).filter(q => q[0] >= 3 && q[0] <= 45); }), v = P.flat().map(q => q[1]); psd.update({ y: [Math.floor(Math.min(...v)) - 1, Math.ceil(Math.max(...v)) + 1], series: [{ name: 'Off', col: '--off', pts: P[0] }, { name: 'On', col: '--on', pts: P[1] }] });
    $('#tab').innerHTML = names.map((n, i) => { const d = i === 1 ? 1 : 3; return `<tr><td>${n}</td><td>${num(A[0][i], d)}</td><td>${num(A[1][i], d)}</td><td>${sg(A[1][i] - A[0][i], d)}</td></tr>`; }).join('');
    const pw = B.map(b => b.x.reduce((s, q) => s + q * q, 0)), c = Math.round(100 * (pw[1] / pw[0] - 1)); $('#say').textContent = Math.abs(c) < 3 ? 'β power hardly changes.' : `β power ${c < 0 ? 'falls' : 'rises'} by ${Math.abs(c)}% when GPe→STN coupling is multiplied by ${(+S.lev.value).toFixed(2)}.`;
  }
  who.onchange = () => { load(); run(); }; Object.values(S).forEach(r => r.addEventListener('change', run)); $('#again').onclick = () => { seed++; run(); }; const pb = $('#pause'); pb.textContent = strip.playing ? 'Pause' : 'Play'; pb.onclick = () => strip.toggle(pb); load(); run();

  // All hemispheres, one after another.
  const box = [-.45, .2], scat = Chart($('#scat'), { h: 400, x: box, y: box, hover: false, xl: 'Measured change in β power (log10)', yl: 'Predicted change in β power (log10)', fmt: v => num(v, 1), series: [{ name: 'Perfect prediction', col: '--trace', dash: 1, pts: [[box[0], box[0]], [box[1], box[1]]] }, { name: 'One hemisphere', col: '--on', dots: 1, pts: [] }] });
  $('#all').onclick = async e => {
    e.target.disabled = true; $('#read').hidden = true; const pts = [], H = [];
    for (const [i, p] of STN_PATIENTS.entries()) { $('#prog').textContent = `Hemisphere ${i + 1} of ${STN_PATIENTS.length}`; await tick(); const t = params(p), a = STN.stats(STN.run(t, 100 + i)); await tick(); const b = STN.stats(STN.run({ ...t, w_GS: t.w_GS * .76 }, 100 + i)), m = p.mOn[0] - p.mOff[0]; pts.push([m, b[0] - a[0], `${p.id}: measured ${sg(m)}, predicted ${sg(b[0] - a[0])}`]); H.push([p.mOn[4] - p.mOff[4], b[4] - a[4]]);
      const s = scat, lo = Math.min(box[0], ...pts.flatMap(q => q.slice(0, 2))) , hi = Math.max(box[1], ...pts.flatMap(q => q.slice(0, 2))); s.update({ x: [lo, hi], y: [lo, hi], series: [{ name: 'Perfect prediction', col: '--trace', dash: 1, pts: [[lo, lo], [hi, hi]] }, { name: 'One hemisphere', col: '--on', dots: 1, pts }] }); }
    const M = f => DSP.mean(pts.map(f)), top = [...pts].sort((a, b) => a[0] - b[0]).slice(0, 5); $('#coh').hidden = false; $('#coh').innerHTML = [[M(q => q[0]), 'measured mean β change'], [M(q => q[1]), 'predicted mean β change'], [DSP.mean(H.map(q => q[0])), 'measured HFO ratio change'], [DSP.mean(H.map(q => q[1])), 'predicted HFO ratio change']].map(([v, l]) => `<div><b>${sg(v)}</b><span>${l}</span></div>`).join('');
    $('#read').hidden = false; $('#read').textContent = `The coupling change can account for most of the average fall in β, but not for the HFO shift. It also underestimates the largest falls: in the five biggest, the mean was ${sg(DSP.mean(top.map(q => q[0])))} measured and ${sg(DSP.mean(top.map(q => q[1])))} predicted.`; $('#prog').textContent = 'Done. Point at a dot to see its values.'; e.target.disabled = false;
  };
}
