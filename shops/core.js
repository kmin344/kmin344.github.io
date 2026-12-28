'use strict';
/* 열 개 상점이 함께 쓰는 주문 엔진. 화면 구성과 모양은 상점마다 따로 만든다. */
const won = n => n.toLocaleString('ko-KR') + '원';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const chars = t => [...t], letters = t => [...t.replace(/\s/g, '')].length;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const ICON = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="${d}"/></svg>`;

/* ---------- 문구를 제품에 새기는 효과 ---------- */
const FX = (() => {
  const mk = (w, h) => { const e = document.createElement('canvas'); e.width = Math.max(1, w | 0); e.height = Math.max(1, h | 0); return e; };
  const rule = mk(1, 1).getContext('2d');
  const setup = (c, f, z) => { c.font = `${f.weight || 400} ${z}px ${f.font}`; if ('letterSpacing' in c) c.letterSpacing = (f.track || 0) * z + 'px'; c.textBaseline = 'middle'; };
  function fit(text, f, w, h) {
    const words = text.trim().split(/\s+/), max = f.lines || 1, lh = f.lh || 1.15, all = [];
    const cut = (p, k) => { if (k === 1) return [[p.join(' ')]]; const r = []; for (let i = 1; i <= p.length - k + 1; i++) for (const q of cut(p.slice(i), k - 1)) r.push([p.slice(0, i).join(' '), ...q]); return r; };
    for (let k = 1; k <= max; k++) {
      if (words.length >= k) all.push(...cut(words, k));
      if (words.length === 1 && k > 1) { const c = chars(words[0]), n = Math.ceil(c.length / k); if (c.length >= k * 3) all.push(Array.from({ length: k }, (_, i) => c.slice(i * n, i * n + n).join('')).filter(Boolean)); }
    }
    setup(rule, f, 100); let best;
    for (const rows of all) { const wide = Math.max(...rows.map(r => rule.measureText(r).width), 1), z = Math.min(w / wide * 100, h / (rows.length * lh), (f.cap || 9) * h); const lone = rows.length > 1 && rows.some(r => chars(r).length < 2) ? .72 : 1; if (!best || z * lone > best.s * 1.04) best = { rows, z, s: z * lone }; }
    return best;
  }
  const tint = (M, fill) => { const e = mk(M.width, M.height), c = e.getContext('2d'); c.drawImage(M, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = typeof fill === 'function' ? fill(c) : fill; c.fillRect(0, 0, e.width, e.height); return e; };
  const inner = (M, blur, dx, dy, color) => { // 글자 안쪽 가장자리의 그림자
    const inv = mk(M.width, M.height), i = inv.getContext('2d'); i.fillRect(0, 0, inv.width, inv.height); i.globalCompositeOperation = 'destination-out'; i.drawImage(M, 0, 0);
    const e = mk(M.width, M.height), c = e.getContext('2d'); c.shadowColor = color; c.shadowBlur = blur; c.shadowOffsetX = dx + M.width * 2; c.shadowOffsetY = dy; c.drawImage(inv, -M.width * 2, 0); c.shadowColor = 'transparent'; c.globalCompositeOperation = 'destination-in'; c.drawImage(M, 0, 0); return e;
  };
  function mask(W, H, f, text) {
    const M = mk(W, H), c = M.getContext('2d'), [x, y, w, h, r = 0] = f.box, L = fit(text, f, w * W, h * H); if (!L) return null;
    const z = L.z, gap = z * (f.lh || 1.15); c.translate(x * W, y * H); c.rotate(r * Math.PI / 180); setup(c, f, z); c.fillStyle = '#000';
    const spots = []; let yy = -gap * (L.rows.length - 1) / 2 + z * (f.dy || 0);
    for (const row of L.rows) {
      const total = c.measureText(row).width;
      if (f.arch) { // 위로 휜 등판 글자
        const R = w * W * f.arch; let a = -total / R / 2;
        for (const ch of row) { const cw = c.measureText(ch).width, m = a + cw / R / 2; c.save(); c.translate(0, yy + R); c.rotate(m); c.textAlign = 'center'; c.fillText(ch, 0, -R); c.restore(); a += cw / R; }
      } else { c.textAlign = f.align || 'center'; c.fillText(row, f.align === 'left' ? -w * W / 2 : 0, yy); }
      spots.push([total, yy]); yy += gap;
    }
    return { M, z, rows: L.rows, wide: Math.max(...spots.map(s => s[0])) };
  }
  function bend(M, W, H, f) { // 둥근 몸통을 따라 휜다
    const e = mk(W, H), c = e.getContext('2d'), cx = (f.round.x ?? f.box[0]) * W, R = f.round.r * W, sag = f.round.sag * W;
    for (let x = Math.max(0, cx - R); x < Math.min(W, cx + R); x++) { const u = (x - cx) / R, th = Math.asin(Math.max(-1, Math.min(1, u))), sx = cx + th * R; c.drawImage(M, sx, 0, 1 / Math.max(.25, Math.cos(th)), H, x, Math.cos(th) * sag - sag, 1.02, H); }
    return e;
  }
  const make = {
    engrave(c, t, f, k) { const d = Math.max(.7 * k, t.z * .016); c.globalAlpha = f.hi ?? .8; c.drawImage(tint(t.M, f.light || '#fff'), d, d * 1.1); c.globalAlpha = f.lo ?? .62; c.drawImage(tint(t.M, f.dark || '#2a2723'), 0, 0); c.globalAlpha = 1; c.drawImage(inner(t.M, d * 2.4, d * 1.1, d * 1.6, f.deep || 'rgba(0,0,0,.75)'), 0, 0); },
    press(c, t, f, k) { const d = Math.max(.6 * k, t.z * .014); c.globalAlpha = f.hi ?? .28; c.drawImage(tint(t.M, '#fff'), 0, d); c.globalAlpha = f.lo ?? .2; c.drawImage(tint(t.M, f.dark || '#000'), 0, 0); c.globalAlpha = 1; c.drawImage(inner(t.M, d * 3.4, d, d * 2, 'rgba(0,0,0,.72)'), 0, 0); },
    ink(c, t, f, k) { c.globalAlpha = f.lo ?? .9; c.drawImage(tint(t.M, f.color), 0, 0); c.globalAlpha = 1; if (f.bite) c.drawImage(inner(t.M, 2 * k, 0, 1 * k, 'rgba(0,0,0,.5)'), 0, 0); },
    foil(c, t, f, k) {
      const d = Math.max(.6 * k, t.z * .014), W = t.M.width, H = t.M.height, g = f.metal || ['#8a5a1c', '#f7dd96', '#c48a35', '#fff3c4', '#9c6a24'], p = f.light ?? .35;
      c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = d * 1.6; c.shadowOffsetY = -d * .5;
      c.drawImage(tint(t.M, q => { const x = f.box[0] * W, w = Math.max(t.wide, t.z * 2), s = (p - .5) * w * 1.4, G = q.createLinearGradient(x - w * .7 + s, f.box[1] * H - t.z, x + w * .7 + s, f.box[1] * H + t.z); g.forEach((v, i) => G.addColorStop(i / (g.length - 1), v)); return G; }), 0, 0);
      c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; c.drawImage(inner(t.M, d * 1.6, d * .5, d, 'rgba(60,28,0,.6)'), 0, 0);
    },
    neon(c, t, f, k) {
      const z = t.z, col = f.color, on = f.on !== false, W = t.M.width, H = t.M.height, tube = mk(W, H), q = tube.getContext('2d');
      const lay = (ctx, w, style) => { const [x, y, bw, bh, r = 0] = f.box; ctx.save(); ctx.translate(x * W, y * H); ctx.rotate(r * Math.PI / 180); setup(ctx, f, z); ctx.textAlign = 'center'; ctx.lineJoin = ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.strokeStyle = ctx.fillStyle = style; const gap = z * (f.lh || 1.15); t.rows.forEach((row, i) => { const yy = gap * (i - (t.rows.length - 1) / 2); ctx.strokeText(row, 0, yy); if (!f.outline) ctx.fillText(row, 0, yy); }); ctx.restore(); };
      const w = f.outline ? Math.max(2.4 * k, z * .042) : Math.max(1.6 * k, z * .05);
      if (!on) { c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = z * .05; c.shadowOffsetX = z * .03; c.shadowOffsetY = z * .05; lay(c, w, '#4b4652'); c.shadowColor = 'transparent'; c.globalAlpha = .7; lay(c, w * .3, '#8f8797'); return; }
      c.globalCompositeOperation = 'lighter'; lay(q, w, col);
      for (const [b, a] of [[.95, .5], [.42, .55], [.16, .8]]) { c.save(); c.globalAlpha = a; c.shadowColor = col; c.shadowBlur = z * b; c.shadowOffsetX = W * 2; c.drawImage(tube, -W * 2, 0); c.restore(); }
      c.globalCompositeOperation = 'source-over'; c.drawImage(tube, 0, 0); c.shadowColor = f.core || '#fff'; c.shadowBlur = w * .5; lay(c, f.outline ? w * .42 : Math.max(.4, w * .1), f.core || '#fff');
    },
    stitch(c, t, f, k) { satin(c, t, f, k); }
  };
  /* 새틴 자수: 글자 모양에서 획의 방향을 구해 실을 가로로 놓는다 */
  function field(px, w, h) {
    const n = w * h, d = new Float32Array(n), INF = 1e9; for (let i = 0; i < n; i++) d[i] = px[i * 4 + 3] > 127 ? INF : 0;
    const m = Math.max(w, h), f = new Float32Array(m), v = new Int32Array(m), z = new Float32Array(m + 1);
    const pass = (o, s, len) => { let k = 0; for (let q = 0; q < len; q++) f[q] = d[o + q * s]; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < len; q++) { let r; do { r = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); } while (r <= z[k] && --k > -1); k++; v[k] = q; z[k] = r; z[k + 1] = INF; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[o + q * s] = (q - v[k]) ** 2 + f[v[k]]; } };
    for (let x = 0; x < w; x++) pass(x, w, h); for (let y = 0; y < h; y++) pass(y * w, 1, w);
    let max = 0; for (let i = 0; i < n; i++) { d[i] = Math.sqrt(d[i]); if (d[i] > max) max = d[i]; }
    let A = new Float32Array(n), B = new Float32Array(n);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!d[i]) continue; const gx = d[i + 1] - d[i - 1], gy = d[i + w] - d[i - w]; A[i] = gx * gx - gy * gy; B[i] = 2 * gx * gy; }
    const r = Math.max(2, Math.round(max * .45)), blur = s => { const t = new Float32Array(n), o = new Float32Array(n); for (let y = 0; y < h; y++) { let a = 0; for (let x = -r; x < w; x++) { if (x + r < w) a += s[y * w + x + r]; if (x - r - 1 >= 0) a -= s[y * w + x - r - 1]; if (x >= 0) t[y * w + x] = a; } } for (let x = 0; x < w; x++) { let a = 0; for (let y = -r; y < h; y++) { if (y + r < h) a += t[(y + r) * w + x]; if (y - r - 1 >= 0) a -= t[(y - r - 1) * w + x]; if (y >= 0) o[y * w + x] = a; } } return o; };
    A = blur(blur(A)); B = blur(blur(B)); return { d, max, dir: i => Math.atan2(B[i], A[i]) / 2 };
  }
  function satin(c, t, f, k) {
    const W = t.M.width, H = t.M.height, [x, y, w, h] = f.box, z = t.z, x0 = Math.max(0, (x - w * .62) * W), y0 = Math.max(0, (y - h * .8) * H), bw = Math.min(W - x0, w * 1.24 * W), bh = Math.min(H - y0, h * 1.9 * H), q = Math.min(1, 700 / bw), mw = Math.ceil(bw * q), mh = Math.ceil(bh * q);
    const small = mk(mw, mh), s = small.getContext('2d', { willReadFrequently: true }); s.drawImage(t.M, x0, y0, bw, bh, 0, 0, mw, mh);
    const px = s.getImageData(0, 0, mw, mh), F = field(px.data, mw, mh), th = Math.max(1.2 * k, Math.min(z * .0125, 2.2 * k)), big = F.max / q / k >= 4.6;
    const base = [1, 3, 5].map(i => parseInt(f.color.slice(i, i + 2), 16)), tone = v => `rgb(${base.map(b => Math.round(v < 1 ? b * v : b + (255 - b) * (v - 1)))})`;
    const L = tint(t.M, tone(.97)), g = L.getContext('2d'); g.globalCompositeOperation = 'source-over';
    if (big) {
      const step = Math.max(1, th * .8 * q), gw = Math.ceil(mw / step + 1), grid = new Uint8Array(gw * Math.ceil(mh / step + 1)); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const at = (a, b) => { a |= 0; b |= 0; return a < 0 || b < 0 || a >= mw || b >= mh ? 0 : F.d[b * mw + a]; }; g.lineCap = 'round';
      for (let yy = 1; yy < mh - 1; yy++) for (let xx = 1; xx < mw - 1; xx++) {
        const i = yy * mw + xx, D = F.d[i]; if (D < 1) continue; const a = F.dir(i), dx = Math.cos(a), dy = Math.sin(a);
        if (D + .35 < at(xx + dx * 2, yy + dy * 2) || D + .35 < at(xx - dx * 2, yy - dy * 2)) continue; const cell = (yy / step | 0) * gw + (xx / step | 0); if (grid[cell]) continue; grid[cell] = 1;
        let u = 0, v = 0; while (u < F.max * 2.2 && at(xx + dx * u, yy + dy * u) > .4) u += .5; while (v < F.max * 2.2 && at(xx - dx * v, yy - dy * v) > .4) v += .5;
        const e = () => (rnd() * .5 - .3) * k - th * .3, X = x0 + xx / q, Y = y0 + yy / q, r1 = u / q + e(), r2 = v / q + e(), sh = .5 + .5 * Math.cos(2 * (a - .6)), ox = -dy * th * .42, oy = dx * th * .42;
        const ln = (p1, p2, sx, sy, lw, st) => { g.lineWidth = lw; g.strokeStyle = st; g.beginPath(); g.moveTo(X + dx * p1 + sx, Y + dy * p1 + sy); g.lineTo(X - dx * p2 + sx, Y - dy * p2 + sy); g.stroke(); };
        ln(r1, r2, 0, 0, th, tone(.9 + sh * .24 + rnd() * .1)); ln(r1, r2, ox, oy, th * .3, `rgba(0,8,30,${f.pale ? .2 : .28})`); ln(r1 * .55, r2 * .55, -ox * .5, -oy * .5, th * .3, `rgba(255,255,255,${.1 + sh * .28})`);
      }
    }
    for (let i = 0; i < F.d.length; i++) { const D = F.d[i]; px.data[i * 4] = px.data[i * 4 + 1] = 0; px.data[i * 4 + 2] = 20; px.data[i * 4 + 3] = D ? 255 * (big ? .34 : .16) * Math.exp(-D / (F.max * .3)) : 0; }
    s.putImageData(px, 0, 0); g.globalCompositeOperation = 'source-atop'; g.drawImage(small, x0, y0, bw, bh);
    if (f.felt) { const F2 = tint(t.M, f.felt), r = Math.max(2 * k, z * .045), e = mk(W, H), q2 = e.getContext('2d'); for (let a = 0; a < 24; a++) q2.drawImage(F2, Math.cos(a / 24 * 6.283) * r, Math.sin(a / 24 * 6.283) * r); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = th * 2; c.shadowOffsetY = th; c.drawImage(e, 0, 0); }
    c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = th * 1.4; c.shadowOffsetX = th * .3; c.shadowOffsetY = th * .6; c.drawImage(L, 0, 0);
  }
  return async function draw(cv, list) {
    const job = cv.job = {}; list = list.filter(f => f && f.text.trim());
    await Promise.all(list.map(f => document.fonts.load(`${f.weight || 400} 40px ${f.font}`, f.text).catch(() => 0)));
    if (cv.job !== job || !cv.isConnected) return; const k = Math.min(devicePixelRatio || 1, 2), W = cv.offsetWidth * k | 0, H = cv.offsetHeight * k | 0; if (!W || !H) return;
    cv.width = W; cv.height = H; const c = cv.getContext('2d');
    for (const f of list) { const t = mask(W, H, f, f.text.trim()); if (!t) continue; if (f.round) t.M = bend(t.M, W, H, f); c.save(); make[f.fx](c, t, f, k); c.restore(); if (f === list[0]) cv.dispatchEvent(new CustomEvent('rows', { bubbles: true, detail: t.rows })); }
  };
})();

/* ---------- 상점 ---------- */
function Shop(cfg) {
  const app = $('#app'), KEY = 'bag-' + cfg.key, G = cfg.groups, figs = [], state = { words: null, bag: [] }; let cur = null, lives = [], first = true, onresize = null;
  try { state.bag = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { state.bag = []; }
  const P = cfg.products, groupsOf = id => P[id].groups || Object.keys(G), val = (o, k) => G[k].o[o.g[k]];
  const extra = o => cfg.extra ? cfg.extra(o) : [];
  const textCost = o => Math.max(0, letters(o.words) - (cfg.free || 0)) * cfg.per;
  const bare = (o, k) => G[k].txt && !o.words.trim() && !String(o.extra || '').trim(); // 문구가 없으면 찍는 값도 받지 않는다
  const addOf = (o, k) => bare(o, k) ? 0 : val(o, k).add || 0;
  const unit = o => P[o.p].price + groupsOf(o.p).reduce((a, k) => a + addOf(o, k), 0) + textCost(o) + extra(o).reduce((a, e) => a + e[1], 0);
  const said = p => P[p].mute ? '' : state.words ?? P[p].sample ?? cfg.sample;
  const fresh = (p, x = {}) => ({ p, words: said(p), g: Object.fromEntries(groupsOf(p).map(k => [k, G[k].start || 0])), ...x });
  const see = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const f = figs.find(q => q.el === e.target); if (f) { f.seen = true; paint(f); } } }), { rootMargin: '300px' });
  const srcOf = o => cfg.src && cfg.src(o) || 'img/' + (typeof P[o.p].img === 'function' ? P[o.p].img(o, k => val(o, k)) : P[o.p].img) + '.webp';
  const alt = o => `${P[o.p].name}${o.words.trim() ? `, 문구 ${o.words}` : ''}`;
  let uid = 0; const waiting = new Map();
  const fig = (o, cls = '', style = '') => { const id = ++uid; waiting.set(id, o); return `<span class="fig ${cls}" data-fig="${id}" style="aspect-ratio:${P[o.p].ar || 1};${style}"><img src="${srcOf(o)}" alt="${esc(alt(o))}"><canvas aria-hidden="true"></canvas></span>`; };
  function paint(f) { if (!f.seen || !f.el.isConnected) return; const im = $('img', f.el), u = srcOf(f.o); if (im.getAttribute('src') !== u) im.src = u; im.alt = alt(f.o); FX($('canvas', f.el), [].concat(cfg.paint(f.o, k => val(f.o, k), P[f.o.p]) || []).map(q => ({ box: P[f.o.p].box, text: f.o.words, ...q }))); cfg.onpaint && cfg.onpaint(f.el, f.o); }
  function adopt(root) { $$('[data-fig]', root).forEach(el => { const o = waiting.get(+el.dataset.fig); if (!o) return; waiting.delete(+el.dataset.fig); figs.push({ el, o }); see.observe(el); }); }
  const repaint = o => figs.forEach(f => { if (!f.el.isConnected) return; if (f.o === o) paint(f); else if (!f.o.own && !lives.some(l => l.o === f.o) && f.o.k === undefined) { const w = said(f.o.p); if (f.o.words !== w) { f.o.words = w; paint(f); } } });

  /* 화면을 만드는 조각 */
  const s = {
    P, G, state, fresh, fig, val, unit, repaint, srcOf, app,
    form: (o, html, cls = '') => { const n = lives.push({ o }) - 1; return `<form data-live="${n}" class="${cls}">${html}</form>`; },
    words: (o, label = '새길 문구', ph = '비우면 문구 없이 만듭니다') => { const id = 'w' + ++uid; return `<div class="words"><label for="${id}">${label}</label><input type="text" id="${id}" name="words" maxlength="${cfg.max}" autocomplete="off" value="${esc(o.words)}" placeholder="${ph}"></div>`; },
    opts: (o, k, cls = '') => { const id = k + ++uid, sw = cls.includes('sw'); return `<fieldset class="set ${k}"><legend>${G[k].t}${sw ? ` <b data-l="${k}">${val(o, k).l}</b>` : ''}</legend><div class="opt ${cls}">${G[k].o.map((v, i) => `<label ${sw ? `title="${v.l}"` : ''}><input type="radio" name="${id}" data-k="${k}" value="${i}" ${o.g[k] === i ? 'checked' : ''} aria-label="${v.l}${v.add ? `, ${v.add > 0 ? won(v.add) + ' 추가' : ''}` : ''}">${sw ? `<i style="--c:${v.c}"></i>` : `<span class="n">${v.l}</span>${v.add ? `<small>+${v.add.toLocaleString('ko-KR')}</small>` : ''}`}</label>`).join('')}</div></fieldset>`; },
    pick: (o, k) => `<select data-k="${k}" aria-label="${G[k].t}">${G[k].o.map((v, i) => `<option value="${i}" ${o.g[k] === i ? 'selected' : ''}>${v.j || v.l}</option>`).join('')}</select>`,
    allOpts: (o, sw = []) => groupsOf(o.p).map(k => s.opts(o, k, sw.includes(k) ? 'sw' : '')).join(''),
    sum: '<dl class="sum" data-sum></dl>', total: '<span data-total aria-live="polite"></span>', done: '<p class="done" role="status"></p>',
    go: (t = '장바구니에 담기') => `<button class="go">${t}</button>`,
    from: id => `${won(P[id].price)}부터`, ids: Object.keys(P),
    rule: `글자 ${cfg.free ? `${cfg.free}자까지 무료, 그다음부터 ` : ''}하나에 ${won(cfg.per)}`
  };
  const parts = o => [[P[o.p].name, P[o.p].price], ...groupsOf(o.p).filter(k => addOf(o, k)).map(k => [val(o, k).l, addOf(o, k)]), ...(textCost(o) ? [[`문구 ${letters(o.words)}자`, textCost(o)]] : []), ...extra(o)];
  const desc = o => [...groupsOf(o.p).filter(k => !bare(o, k)).map(k => val(o, k).l), ...(cfg.note ? cfg.note(o) : [])].filter(Boolean).join(', ');
  function refresh(form, o) { $$('[data-total]', app).forEach(e => { if (!e.closest('form') || e.closest('form') === form) e.textContent = won(unit(o)); }); $$('[data-sum]', form).forEach(e => e.innerHTML = parts(o).map(([a, b]) => `<div><dt>${a}</dt><dd>${won(b)}</dd></div>`).join('')); $$('[data-l]', form).forEach(e => e.textContent = val(o, e.dataset.l).l); $$('[data-len]', form).forEach(e => e.textContent = chars(o.words).length); cfg.onchange && cfg.onchange(app, o, s, form); }
  function bind(form) {
    const o = lives[+form.dataset.live].o, upd = () => { refresh(form, o); repaint(o); };
    form.addEventListener('input', e => { if (e.target.name === 'words') { o.words = e.target.value; e.target.removeAttribute('aria-invalid'); state.words = o.words.trim() ? o.words : null; $$('input[name=words]', form).forEach(i => { if (i !== e.target) i.value = o.words; }); upd(); } else if (e.target.name === 'extra') { o.extra = e.target.value; upd(); } });
    form.addEventListener('change', e => { const k = e.target.dataset.k; if (k) { o.g[k] = +e.target.value; $$(`input[data-k="${k}"]`, form).forEach(i => i.checked = +i.value === o.g[k]); $$(`select[data-k="${k}"]`, form).forEach(i => i.value = o.g[k]); upd(); } });
    form.addEventListener('submit', e => { e.preventDefault(); const d = $('.done', form), b = $('.go', form); if (P[o.p].need && !o.words.trim()) { const i = $('input[name=words]', form); i.focus(); i.setAttribute('aria-invalid', 'true'); if (d) d.textContent = '문구를 적어 주세요.'; return; } add(o); if (d) d.innerHTML = '담았습니다. <a href="#bag">장바구니 보기</a>'; else if (b) { const t = b.dataset.t ||= b.textContent; b.textContent = '담았습니다'; clearTimeout(b.h); b.h = setTimeout(() => b.textContent = t, 1800); } });
    refresh(form, o); cfg.bind && cfg.bind(form, o, s, upd);
  }
  function add(o) { const { p, words, g, extra: x, ...rest } = o, it = { p, words, g: { ...g }, extra: x, ...(cfg.keep ? Object.fromEntries(cfg.keep.map(k => [k, rest[k]])) : {}) }, k = JSON.stringify(it), hit = state.bag.find(b => b.k === k); hit ? hit.q = Math.min(99, hit.q + 1) : state.bag.push({ ...it, k, q: 1 }); save(); }
  const save = () => { const n = state.bag.reduce((a, b) => a + b.q, 0); $$('[data-n]').forEach(e => e.textContent = n); try { sessionStorage.setItem(KEY, JSON.stringify(state.bag)); } catch { /* 저장이 막힌 곳에서는 이 화면에서만 유지한다 */ } };

  const pages = {
    ...cfg.pages,
    bag() {
      const T = { title: '장바구니', empty: '아직 담은 상품이 없습니다.', pick: '상품 고르기', order: '주문하기', ...cfg.bag };
      if (!state.bag.length) return `<section class="bag none"><h1>${T.title}</h1><p>${T.empty}</p><a class="go" href="#list">${T.pick}</a></section>`;
      const goods = state.bag.reduce((a, b) => a + unit(b) * b.q, 0), q = state.bag.reduce((a, b) => a + b.q, 0), ship = goods >= cfg.freeShip ? 0 : cfg.ship;
      return `<section class="bag"><h1>${T.title}</h1><ul class="rows">${state.bag.map((b, i) => `<li class="row">${fig(b, 'pic')}<div class="what"><h2>${P[b.p].name}</h2>${b.words.trim() ? `<p class="said">${esc(b.words)}</p>` : ''}<p class="desc">${desc(b)}</p></div><div class="qty"><button type="button" data-i="${i}" data-d="-1" aria-label="${P[b.p].name} 하나 빼기" ${b.q < 2 ? 'disabled' : ''}>${ICON('M4 12h16')}</button><output aria-label="수량">${b.q}</output><button type="button" data-i="${i}" data-d="1" aria-label="${P[b.p].name} 하나 더">${ICON('M12 4v16M4 12h16')}</button></div><p class="won">${won(unit(b) * b.q)}</p><button type="button" class="rm" data-i="${i}" aria-label="${P[b.p].name} 빼기">빼기</button></li>`).join('')}</ul>
      <aside class="pay" aria-label="주문 금액"><dl class="sum"><div><dt>상품 ${q}개</dt><dd>${won(goods)}</dd></div><div><dt>배송비</dt><dd>${ship ? won(ship) : '무료'}</dd></div><div class="t"><dt>합계</dt><dd>${won(goods + ship)}</dd></div></dl>${ship ? `<p class="hint">${won(cfg.freeShip - goods)}어치를 더 담으면 무료로 배송합니다.</p>` : ''}<button type="button" class="go" data-order>${T.order}</button><p class="done" role="status"></p></aside></section>`;
    }
  };
  function render(page) {
    cur = page; lives = []; figs.length = 0; see.disconnect(); waiting.clear(); app.onclick = null; onresize = null;
    app.innerHTML = P[page] ? pages.item(page, s) : pages[page](s); document.body.dataset.page = P[page] ? 'item' : page; document.body.dataset.id = P[page] ? page : '';
    adopt(app); $$('form[data-live]', app).forEach(bind); onresize = cfg.after ? cfg.after(app, page, s) : null;
    $$('[data-nav]').forEach(a => a.dataset.nav === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.title = (P[page] ? P[page].name : { home: cfg.tag, list: cfg.listName || '전체 상품', bag: '장바구니' }[page]) + ', ' + cfg.name;
    if (page === 'bag') app.onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('order' in b.dataset) { $('.pay .done', app).textContent = '이 화면에는 결제가 연결되어 있지 않습니다.'; return; } const i = +b.dataset.i, d = +b.dataset.d || 0, x = state.bag[i]; if (!x) return; if (b.classList.contains('rm')) state.bag.splice(i, 1); else x.q = Math.max(1, Math.min(99, x.q + d)); save(); render('bag'); ($(`button[data-i="${i}"][data-d="${d}"]:not(:disabled)`, app) || app).focus({ preventScroll: true }); };
  }
  s.go2 = render;
  function route() {
    const h = location.hash.slice(1) || 'home', page = P[h] ? h : pages[h] && h !== 'item' ? h : 'home', spot = page === 'home' && h !== 'home' && h;
    const swap = () => { if (cur !== page) { render(page); if (!first) app.focus({ preventScroll: true }); } const t = spot && document.getElementById(spot); t ? t.scrollIntoView() : scrollTo(0, 0); first = false; };
    const from = P[page] && cur && $(`a[href="#${page}"] .fig`, app);
    if (!document.startViewTransition || still || cur === null || cur === page) return swap();
    if (from) from.style.viewTransitionName = 'thing';
    document.startViewTransition(() => { swap(); const to = P[page] && from && $('.hero-fig', app); if (to) to.style.viewTransitionName = 'thing'; }).finished.then(() => { const to = $('.hero-fig', app); if (to) to.style.viewTransitionName = ''; });
  }
  addEventListener('hashchange', route);
  let rs, lw = innerWidth; addEventListener('resize', () => { if (innerWidth === lw && innerWidth < 861) return; lw = innerWidth; clearTimeout(rs); rs = setTimeout(() => { onresize && onresize(); figs.forEach(paint); }, 140); });
  save(); route(); return s;
}
