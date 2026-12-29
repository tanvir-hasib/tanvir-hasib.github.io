// Shared drawing code: rotating cortex, scrolling traces, charts.
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), $ = s => document.querySelector(s), tick = () => new Promise(r => setTimeout(r, 0)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const colour = n => { const e = document.createElement('i'); e.style.color = `var(${n})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
const themeWatchers = []; const themed = f => { themeWatchers.push(f); }; const retheme = () => themeWatchers.forEach(f => f());
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);

// ---------------------------------------------------------------- cortex (WebGL, no library)
function Brain(box, opt = {}) {
  const by = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), gl0 = document.createElement('canvas'), over = document.createElement('canvas'); box.append(gl0, over);
  const pos = Float32Array.from(new Int16Array(by(CORTEX.pos).buffer), v => v / 100), tri = new Uint16Array(by(CORTEX.tri).buffer), sulc = by(CORTEX.sulc), n = pos.length / 3, nor = new Float32Array(n * 3), val = new Float32Array(n);
  for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i] * 3, tri[i + 1] * 3, tri[i + 2] * 3], u = [0, 1, 2].map(k => pos[b + k] - pos[a + k]), v = [0, 1, 2].map(k => pos[c + k] - pos[a + k]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) nor[q + k] += x[k]; }
  const S = { az: opt.az ?? 150, el: opt.el ?? 35, gain: 1, marks: [], spin: opt.spin || 0, drag: false }, gl = gl0.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) { box.append(Object.assign(document.createElement('p'), { textContent: 'This browser cannot draw the 3D brain. The results beside it still work.' })); return { set() {}, view() {}, marks() {}, glow() {}, paint() {}, touch() {}, at: i => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], S }; }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec3 p,m;attribute float s,v;uniform mat3 R;uniform vec2 z;varying vec3 N;varying float a,b;void main(){vec3 q=R*(p-vec3(0.,-18.,12.));N=R*normalize(m);a=s;b=v;gl_Position=vec4(q.x*z.x,q.y*z.y,-q.z/220.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec3 N;varying float a,b;uniform float g;uniform vec3 lo,hi;void main(){vec3 n=normalize(N);float l=max(dot(n,normalize(vec3(-.45,.65,.7))),0.);vec3 c=mix(vec3(.96,.92,.88),vec3(.62,.56,.56),smoothstep(.35,.75,a));float t=smoothstep(.45,.62,b)*g;c=mix(c,mix(lo,hi,smoothstep(.55,1.,b)),t);c*=.42+.66*l;c+=.10*pow(max(n.z,0.),14.);gl_FragColor=vec4(c,1.);}'));
  gl.linkProgram(pr); gl.useProgram(pr); gl.enable(gl.DEPTH_TEST);
  const buf = (name, d, k, dyn) => { const b = gl.createBuffer(), l = gl.getAttribLocation(pr, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 0, 0); return b; };
  buf('p', pos, 3); buf('m', nor, 3); buf('s', Float32Array.from(sulc, v => v / 255), 1); const vb = buf('v', val, 1, true); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tri, gl.STATIC_DRAW);
  const U = k => gl.getUniformLocation(pr, k); gl.uniform3f(U('lo'), .99, .66, .30); gl.uniform3f(U('hi'), .90, .22, .05);
  let W = 0, HH = 0, dirty = true; const size = () => { const r = Math.min(devicePixelRatio || 1, 2); W = box.clientWidth; HH = box.clientHeight; for (const c of [gl0, over]) { c.width = W * r; c.height = HH * r; } dirty = true; }; const ro = new ResizeObserver(size); ro.observe(box); size();
  function draw() {
    const a = S.az * Math.PI / 180, e = S.el * Math.PI / 180, r = [-Math.sin(a), Math.cos(a), 0], u = [-Math.sin(e) * Math.cos(a), -Math.sin(e) * Math.sin(a), Math.cos(e)], c = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)], sc = Math.min(W / 184, HH / 156) * (opt.zoom || 1);
    gl.viewport(0, 0, gl0.width, gl0.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix3fv(U('R'), false, [r[0], u[0], c[0], r[1], u[1], c[1], r[2], u[2], c[2]]); gl.uniform2f(U('z'), 2 * sc / W, 2 * sc / HH); gl.uniform1f(U('g'), S.gain); gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0);
    const x = over.getContext('2d'), k = over.width / W; x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, HH); x.font = '600 14px Inter,system-ui,sans-serif'; const used = []; opt.over?.(x, p => { const q = [p[0], p[1] + 18, p[2] - 12]; return [W / 2 + sc * q.reduce((s, v, i) => s + v * r[i], 0), HH / 2 - sc * q.reduce((s, v, i) => s + v * u[i], 0), q.reduce((s, v, i) => s + v * c[i], 0)]; }, W);
    for (const m of S.marks) { const q = [m.p[0], m.p[1] + 18, m.p[2] - 12], X = W / 2 + sc * q.reduce((s, v, i) => s + v * r[i], 0), Y = HH / 2 - sc * q.reduce((s, v, i) => s + v * u[i], 0), l = Math.hypot(...q), vis = q.reduce((s, v, i) => s + v * c[i], 0) / l > .05 && !m.deep; x.globalAlpha = vis ? 1 : .55;
      for (const [w, st] of [[5, '#fff'], [2.5, '#14161f']]) { x.lineWidth = w; x.strokeStyle = st; x.beginPath(); if (m.kind === 'x') { x.moveTo(X - 7, Y - 7); x.lineTo(X + 7, Y + 7); x.moveTo(X + 7, Y - 7); x.lineTo(X - 7, Y + 7); } else x.arc(X, Y, 10, 0, 7); x.stroke(); }
      const t = m.label + (vis ? '' : m.deep ? ' (deep)' : ' (far side)'), tw = x.measureText(t).width; let ly = m.kind === 'x' ? Y + 32 : Y - 20; const lx = Math.max(6, Math.min(W - tw - 6, X - tw / 2)); while (used.some(v => Math.abs(v - ly) < 20)) ly += 20; used.push(ly); x.globalAlpha = 1; x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = m.halo || '#fff'; x.strokeText(t, lx, ly); x.fillStyle = m.ink || '#14161f'; x.fillText(t, lx, ly); }
  }
  let last = 0, seen = true; const io = new IntersectionObserver(e => seen = e[0].isIntersecting); io.observe(box);
  (function loop(t) { if (seen || dirty) { if (S.spin && !S.drag && !calm) { S.az += S.spin * Math.min((t - last) / 1000 || 0, .1); dirty = true; } if (opt.frame && !calm) { opt.frame(S, t / 1000); dirty = true; } if (dirty) { draw(); dirty = false; } } last = t; requestAnimationFrame(loop); })(0);
  let px, py; if (opt.label) over.setAttribute('aria-label', opt.label), over.setAttribute('role', 'img'); over.style.touchAction = 'pan-y'; over.style.cursor = 'grab'; let moved = 0; over.onpointerdown = e => { S.drag = true; moved = 0; px = e.clientX; py = e.clientY; over.setPointerCapture(e.pointerId); }; over.onpointermove = e => { if (!S.drag) return; moved += Math.hypot(e.clientX - px, e.clientY - py); if (moved < 6) { px = e.clientX; py = e.clientY; return; } S.dragged = true; S.az -= (e.clientX - px) * .5; S.el = Math.max(-30, Math.min(89, S.el + (e.clientY - py) * .5)); px = e.clientX; py = e.clientY; dirty = true; }; over.onpointercancel = () => S.drag = false; over.onpointerup = e => { S.drag = false; if (opt.click && moved < 6) { const b = over.getBoundingClientRect(), v = hit(e.clientX - b.left, e.clientY - b.top); if (v >= 0) opt.click(v); } };
  function hit(X, Y) {                               // vertex under a point of the drawing, or -1
    const a = S.az * Math.PI / 180, e = S.el * Math.PI / 180, r = [-Math.sin(a), Math.cos(a), 0], u = [-Math.sin(e) * Math.cos(a), -Math.sin(e) * Math.sin(a), Math.cos(e)], c = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)], sc = Math.min(W / 184, HH / 156) * (opt.zoom || 1), x = (X - W / 2) / sc, y = (HH / 2 - Y) / sc; let best = -1, z = -1e9;
    for (let i = 0; i < n; i++) { const p = pos[3 * i], q = pos[3 * i + 1] + 18, s = pos[3 * i + 2] - 12; if ((p * r[0] + q * r[1] - x) ** 2 + (p * u[0] + q * u[1] + s * u[2] - y) ** 2 > 9) continue; const d = p * c[0] + q * c[1] + s * c[2]; if (d > z) { z = d; best = i; } } return best;
  }
  let adj = null;
  return { S, at: i => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], glow(i, mm) { const [a, b, c] = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]; for (let k = 0; k < n; k++) val[k] = Math.exp(-((pos[3 * k] - a) ** 2 + (pos[3 * k + 1] - b) ** 2 + (pos[3 * k + 2] - c) ** 2) / (2 * mm * mm)); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, val); dirty = true; }, touch() { dirty = true; }, paint(v, lo, hi) { gl.uniform3f(U('lo'), ...lo); gl.uniform3f(U('hi'), ...hi); val.set(v); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, val); dirty = true; }, set(kept, v) {                         // map on inverse sources -> smooth map on all vertices
      if (!adj) { adj = Array.from({ length: n }, () => new Set()); for (let i = 0; i < tri.length; i += 3) for (let j = 0; j < 3; j++) { adj[tri[i + j]].add(tri[i + (j + 1) % 3]); adj[tri[i + j]].add(tri[i + (j + 2) % 3]); } }
      let mx = 0; for (const q of v) if (q > mx) mx = q; const f = new Float32Array(n).fill(-1); kept.forEach((k, i) => f[k] = v[i] / mx); let g = f.map((q, i) => { if (q >= 0) return q; let s = 0, c = 0; for (const j of adj[i]) if (f[j] >= 0) { s += f[j]; c++; } return c ? s / c : 0; });
      g = g.map((q, i) => { let s = q * 3, c = 3; for (const j of adj[i]) { s += g[j]; c++; } return s / c; }); val.set(g); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, val); dirty = true; },
    view(az, el) { S.az = az; S.el = el; dirty = true; }, marks(m) { S.marks = m; dirty = true; } };
}

// ---------------------------------------------------------------- scrolling traces
function Strip(canvas, o) {                          // o: fs, win (s), speed, rows [{ label, y, col, hot }]
  const x = canvas.getContext('2d'); let t = 0, last = 0, play = !calm && !o.still, seen = true, dirty = true, C = {}; const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; }); io.observe(canvas);
  const ink = () => { C = { ink: colour('--ink'), dim: colour('--trace') }; for (const r of o.rows) C[r.col] = colour(r.col); dirty = true; }; ink(); themed(ink); const ro = new ResizeObserver(() => dirty = true); ro.observe(canvas);
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(devicePixelRatio || 1, 2); if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); } x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h);
    if (!o.rows.length || !o.rows[0].y.length) return; const L = o.gutter ?? 46, n = Math.round(o.win * o.fs), len = o.rows[0].y.length - n, s = Math.floor(t * o.fs) % Math.max(1, len), H = (h - (o.still ? 0 : 20)) / o.rows.length, st = Math.max(1, Math.floor(n / w / 2));
    o.rows.forEach((r, i) => { const mid = H * (i + .5), X = j => L + j * (w - L - 4) / n; x.fillStyle = C.ink; x.font = '600 14px Inter,system-ui,sans-serif'; if (L) x.fillText(r.label, 0, mid + 5); x.lineJoin = 'round';
      for (const hot of r.hot ? [0, 1] : [1]) { x.strokeStyle = hot ? C[r.col] : C.dim; x.lineWidth = hot ? 2 : 1.3; x.beginPath(); let on = false; for (let j = 0; j < n; j += st) { const q = s + j, a = !r.hot || !!r.hot[q] === !!hot; if (a) { on ? x.lineTo(X(j), mid - r.y[q] * H * .46) : x.moveTo(X(j), mid - r.y[q] * H * .46); on = true; } else if (on) { x.lineTo(X(j), mid - r.y[q] * H * .46); on = false; } } x.stroke(); } });
    if (!o.still) { x.fillStyle = C.ink; x.font = '13px Inter,system-ui,sans-serif'; x.fillText((s / o.fs).toFixed(1) + ' s', L, h - 4); x.textAlign = 'right'; x.fillText((s / o.fs + o.win).toFixed(1) + ' s', w - 4, h - 4); x.textAlign = 'left'; }
  }
  (function loop(n) { if (dirty || seen && play) { if (play && seen) t += Math.min((n - last) / 1000, .1) * (o.speed || .5); draw(); dirty = false; } last = n; requestAnimationFrame(loop); })(0);
  return { rows(r) { o.rows = r; ink(); }, toggle(b) { play = !play; b.textContent = play ? 'Pause' : 'Play'; }, get playing() { return play; } };
}

// ---------------------------------------------------------------- charts
function Chart(box, o) {                             // o: x, y ranges, xl, yl, series [{ name, col, pts, dash, dots, end }], band, xt, yt
  box.classList.add('chart'); const fmt = o.fmt || (v => +v.toFixed(2)); let tip;
  const ticks = (a, b, n) => { const s = (b - a) / n, p = 10 ** Math.floor(Math.log10(s)), q = [1, 2, 5, 10].map(k => k * p).find(k => k >= s), r = []; for (let v = Math.ceil(a / q) * q; v <= b + 1e-9; v += q) r.push(+v.toFixed(6)); return r; };
  function draw() {
    const w = box.clientWidth, h = o.h || 300, l = 54, r = o.right || 14, t = 12, b = 46, X = v => l + (v - o.x[0]) / (o.x[1] - o.x[0]) * (w - l - r), Y = v => h - b - (v - o.y[0]) / (o.y[1] - o.y[0]) * (h - b - t), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`); if (!w) return; let g = '';
    if (o.band) g += `<rect x="${X(o.band[0])}" y="${t}" width="${X(o.band[1]) - X(o.band[0])}" height="${h - b - t}" fill="var(--zone)"/><text x="${X(o.band[0]) + 6}" y="${t + 16}">${esc(o.band[2])}</text>`;
    for (const v of o.yt || ticks(...o.y, 4)) g += `<line x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
    for (const v of o.xt || ticks(...o.x, w < 420 ? 4 : 7)) g += `<text x="${X(v)}" y="${h - b + 18}" text-anchor="middle">${o.xf ? o.xf(v) : fmt(v)}</text>`;
    g += `<text x="${l + (w - l - r) / 2}" y="${h - 6}" text-anchor="middle">${esc(o.xl)}</text>`;
    for (const s of o.series) { if (s.area) g += `<path d="M${s.area.map(p => X(p[0]) + ' ' + Y(p[1])).join('L')}L${s.area.slice().reverse().map(p => X(p[0]) + ' ' + Y(p[2])).join('L')}Z" fill="var(${s.col})" opacity=".15"/>`; if (!s.dots && s.pts.length) g += `<path d="M${s.pts.map(p => X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('L')}" fill="none" stroke="var(${s.col})" stroke-width="2" ${s.dash ? 'stroke-dasharray="6 5"' : ''}/>`; if (s.dots || s.mark) g += s.pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="5" fill="var(${s.col})" stroke="var(--card)" stroke-width="2"><title>${esc(p[2] || s.name + ': ' + fmt(p[1]))}</title></circle>`).join(''); }
    const lg = o.series.filter(s => s.name); box.innerHTML = `<div class="ylab">${esc(o.yl)}</div>${lg.length > 1 ? `<div class="key">${lg.map(s => `<span><i class="${s.dots ? 'dot' : s.dash ? 'dash' : ''}" style="--c:var(${s.col})"></i>${esc(s.name)}</span>`).join('')}</div>` : ''}<svg width="${w}" height="${h}" role="img" aria-label="${esc(o.yl + ' against ' + o.xl)}">${g}<line class="cross" y1="${t}" y2="${h - b}" stroke="var(--ink)" opacity="0"/></svg><div class="tip" hidden></div>`;
    tip = box.querySelector('.tip'); const sv = box.querySelector('svg'), cr = box.querySelector('.cross'); if (o.hover === false) return;
    sv.onpointermove = e => { const q = sv.getBoundingClientRect(), mx = e.clientX - q.left, v = o.x[0] + (mx - l) / (w - l - r) * (o.x[1] - o.x[0]), ls = o.series.filter(s => !s.dots && s.pts.length && s.name); if (!ls.length || v < o.x[0] || v > o.x[1]) return; let nx = null; tip.textContent = ''; for (const s of ls) { const p = s.pts.reduce((a, c) => Math.abs(c[0] - v) < Math.abs(a[0] - v) ? c : a); nx ??= p[0]; const d = document.createElement('div'); d.textContent = `${s.name}: ${fmt(p[1])}`; tip.append(d); } const d = document.createElement('b'); d.textContent = `${o.xf ? o.xf(nx) : fmt(nx)} ${o.xu || ''}`; tip.prepend(d); tip.hidden = false; tip.style.left = Math.min(w - 170, Math.max(0, X(nx) + 10)) + 'px'; cr.setAttribute('x1', X(nx)); cr.setAttribute('x2', X(nx)); cr.setAttribute('opacity', '.35'); }; sv.onpointerleave = () => { tip.hidden = true; cr.setAttribute('opacity', '0'); };
  }
  const ro = new ResizeObserver(draw); ro.observe(box); draw(); return { update(p) { Object.assign(o, p); draw(); } };
}
// Range inputs show their value; data-d sets the decimals.
document.querySelectorAll('input[type=range]').forEach(r => { const out = document.querySelector(`output[for="${r.id}"]`), f = () => out.textContent = (+r.value).toFixed(r.dataset.d || 0) + (r.dataset.u || ''); r.addEventListener('input', f); r.show = f; f(); });

// Settings in the address, so a link opens the page in the same state. Fields: { key: element or [get, set] }.
function Share(btn, fields) {
  const q = new URLSearchParams(location.search), get = f => Array.isArray(f) ? f[0]() : f.type === 'checkbox' ? +f.checked : f.value;
  for (const [k, f] of Object.entries(fields)) { const v = q.get(k); if (v === null) continue; if (Array.isArray(f)) f[1](v); else if (f.type === 'checkbox') f.checked = v === '1'; else if (f.tagName === 'SELECT') { if ([...f.options].some(o => o.value === v)) f.value = v; } else if (isFinite(v)) { f.value = v; f.show?.(); } }
  btn.onclick = async () => {
    const u = new URL(location.href); u.hash = ''; u.search = new URLSearchParams(Object.entries(fields).map(([k, f]) => [k, get(f)])); const old = btn.textContent;
    try { await navigator.clipboard.writeText(u.href); btn.textContent = 'Link copied'; } catch { const i = document.createElement('input'); i.value = u.href; i.readOnly = true; i.className = 'link'; i.setAttribute('aria-label', 'Link to this setup'); btn.parentNode.querySelector('.link')?.remove(); btn.after(i); i.select(); btn.textContent = 'Copy this link'; } setTimeout(() => btn.textContent = old, 2500);
  };
  return [...q.keys()].some(k => k in fields);
}

// Copy the citation shown on the page.
{ const b = $('#cite'); if (b) b.onclick = async () => { const t = $('#bib'), old = 'Copy citation'; try { await navigator.clipboard.writeText(t.textContent); b.textContent = 'Citation copied'; } catch { t.closest('details').open = true; getSelection().selectAllChildren(t); b.textContent = 'Copy the selected text'; } setTimeout(() => b.textContent = old, 2500); }; }

// Guided tour: steps [{ at: selector to point at, text, secs, go }] in a card at the bottom of the screen. With reduced motion, the visitor moves on by hand.
function Tour(steps, end) {
  const box = document.createElement('div'); box.className = 'tour'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Guided tour'); box.innerHTML = '<div class="bar"><i></i></div><p aria-live="polite"></p><div class="row"><button class="btn" data-a="next" type="button">Next</button><button class="btn alt" data-a="hold" type="button">Pause</button><button class="btn alt" data-a="close" type="button">Close</button></div>'; document.body.append(box); document.body.classList.add('touring');
  const T = box.querySelector('p'), B = box.querySelector('i'), row = box.querySelector('.row'), hold = box.querySelector('[data-a=hold]'), slot = a => T.textContent = a; let n = -1, t = 0, last = performance.now(), on = !calm, live = true, mark = null; if (calm) hold.remove();
  const point = s => { mark?.classList.remove('spot'); mark = s && $(s); if (mark) { mark.classList.add('spot'); const r = mark.getBoundingClientRect(), H = innerHeight - box.offsetHeight - 24; scrollTo({ top: scrollY + r.top - Math.max(16, (H - r.height) / 2), behavior: calm ? 'auto' : 'smooth' }); } };
  function close() { live = false; point(null); box.remove(); document.body.classList.remove('touring'); end?.(); }
  async function step(i) { n = i; t = 0; const s = steps[i]; slot(typeof s.text === 'function' ? s.text() : s.text); point(s.at); if (i === steps.length - 1) { on = false; B.style.width = '100%'; row.innerHTML = (s.links || '') + '<button class="btn alt" data-a="close" type="button">Close</button>'; } s.go?.(); }
  box.onclick = e => { const a = e.target.dataset.a; if (a === 'next') step(n + 1); else if (a === 'close') close(); else if (a === 'hold') { on = !on; hold.textContent = on ? 'Pause' : 'Continue'; } };
  const total = steps.reduce((s, q) => s + q.secs, 0); (function loop(q) { if (!live) return; const d = Math.min((q - last) / 1000 || 0, .2); last = q; if (on && n >= 0) { t += d; B.style.width = 100 * (steps.slice(0, n).reduce((s, v) => s + v.secs, 0) + t) / total + '%'; if (t > steps[n].secs) step(n + 1); } requestAnimationFrame(loop); })(last); step(0); return { close };
}
