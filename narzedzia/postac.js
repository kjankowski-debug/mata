// Buduje siatkę postaci: gładkie bryły (SDF) -> trójkąty z przypisaniem do kości -> postac.bin.
// Uruchom: node narzedzia/postac.js. Liczona jest prawa połowa ciała, lewa to lustro (z -> -z).
// Układ spoczynkowy w cm: początek między biodrami, x do przodu, y w górę, z w prawo postaci.
const fs = require('fs'), path = require('path');
const V = (x, y, z) => [x, y, z], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const cone = (p, a, b, r1, r2) => { const ba = sub(b, a), pa = sub(p, a), t = cl(dot(pa, ba) / dot(ba, ba)); return len(add(pa, ba, -t)) - (r1 + (r2 - r1) * t); };
const ell = (p, c, r) => { const q = sub(p, c), k0 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]), k1 = Math.hypot(q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2); return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1; };
const box = (p, c, h, r) => { const q = [0, 1, 2].map(i => Math.abs(p[i] - c[i]) - h[i] + r); return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - r; };

// ---------- szkielet spoczynkowy (te same liczby co w ruch3d.js) ----------
const R = require('./szkielet.js');
const { S0, E0, W0, HP, K0, A0, ARM, HAND } = R;

// ---------- bryły ----------
// Przekroje tułowia: [y, półszerokość, głębokość przodu, głębokość tyłu]
const T = [[-13, 5, 3, 4], [-9, 13.6, 7, 9.4], [-4, 15, 8.4, 11], [2, 15.4, 8.7, 10.6], [9, 14, 8.6, 8.4], [17, 12, 8, 6.8], [25, 12, 8.6, 7], [33, 13.2, 10.4, 8.2], [38, 13.6, 10.8, 8.8], [44, 13.4, 8.8, 9], [50, 11.4, 6, 7.6], [54.5, 6.4, 4.4, 5.4], [58, 5, 4, 4.4]];
const prof = y => { let i = 0; while (i < T.length - 2 && y > T[i + 1][0]) i++; const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(T.length - 1, i + 2)], t = cl((y - b[0]) / (c[0] - b[0])); return [1, 2, 3].map(k => { const m0 = (c[k] - a[k]) / (c[0] - a[0] || 1) * (c[0] - b[0]), m1 = (d[k] - b[k]) / (d[0] - b[0] || 1) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1; }); };
// Obwód ręki wzdłuż osi: [odległość od barku, promień]
const AR = [[0, 4.5], [5, 4.6], [12, 4], [20, 3.45], [27.4, 3.1], [33, 3.3], [40, 3], [48, 2.4], [54.6, 2.2]];
const LG = [[0, 8.5], [7, 8.6], [15, 8.2], [25, 7.1], [35, 5.9], [43, 5.25], [46, 5.1]]; // udo
const curve = (C, x) => { let i = 0; while (i < C.length - 2 && x > C[i + 1][0]) i++; const t = cl((x - C[i][0]) / (C[i + 1][0] - C[i][0])), m = q => { const a = C[Math.max(0, q - 1)], b = C[Math.min(C.length - 1, q + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }, h = C[i + 1][0] - C[i][0], t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * C[i][1] + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * C[i + 1][1] + (t3 - t2) * h * m(i + 1); };
const torso = p => { const y = cl(p[1], -13, 58), [w, f, b] = prof(y), dx = p[0] > 0 ? f : b, q = Math.pow(Math.pow(Math.abs(p[2]) / w, 2.3) + Math.pow(Math.abs(p[0]) / dx, 2.3), 1 / 2.3), m = Math.min(w, dx), d = (q - 1) * m; return p[1] < -13 || p[1] > 58 ? Math.hypot(Math.max(d, 0), p[1] - y) : d; };
const body = p => {
  let d = torso(p);
  d = smin(d, ell(p, [-5.2, -4.5, 7.6], [7.8, 8.2, 7.6]), 4);                    // pośladek
  d = smin(d, cone(p, [-2.2, 54, 3], [S0[0], S0[1] + 1.2, S0[2] - 3], 3.9, 3.6), 6); // kark i bark
  d = smin(d, cone(p, [-2, 50, 0], [.4, 65, 0], 5.1, 4.4), 5);                  // szyja
  const lt = cl(HP[1] - p[1], 0, R.TH + 2), of = 1 - ss(4, 34, lt);
  let leg = Math.hypot(p[0] - .9 * ss(2, 14, lt) * (1 - ss(30, 43, lt)) - .3, Math.min(0, HP[1] - p[1]) + Math.max(0, HP[1] - p[1] - R.TH - 2), p[2] - HP[2] - 1.5 * of) - curve(LG, lt);
  leg = smin(leg, cone(p, add(K0, [-.2, -2, 0]), add(A0, [0, 5, 0]), 5, 3.4), 4);
  leg = smin(leg, ell(p, add(K0, [-2, -12.5, .3]), [4.5, 10, 5]), 5);
  leg = smin(leg, cone(p, add(A0, [0, 6, 0]), add(A0, [0, -1, 0]), 3.3, 3.2), 3);
  d = smin(d, leg, 4.5);
  const la = cl(dot(sub(p, S0), ARM), 0, R.UA + R.FA + 1.4), arm = len(sub(p, add(add(S0, ARM, la), [1, 0, 0], .35 * ss(4, 12, la) * (1 - ss(18, 26, la))))) - curve(AR, la);
  return smin(d, arm, 5);
};
// Dłoń: o = wzdłuż palców, n = strona wewnętrzna, u = w stronę kciuka
const hb = (l, u, n) => add(add(add(W0, HAND.o, l), HAND.u, u), HAND.n, n), hl = p => { const q = sub(p, W0); return [dot(q, HAND.o), dot(q, HAND.u), dot(q, HAND.n)]; };
const FN = [[2.75, 6.6, .82], [.95, 7.5, .86], [-.85, 7, .82], [-2.55, 5.5, .74]]; // palce: bok, długość, promień
const hand = p => {
  const q = hl(p);
  let d = cone(q, [-2.4, 0, 0], [1.6, 0, 0], 2.28, 2.15);
  d = smin(d, box(q, [5, .1, 0], [4.2, 3.7, 1.35], 1.3), 2.6);
  d = smin(d, cone(q, [1.6, 1.6, .5], [5.2, 4.1, 1], 1.5, 1.15), 1.8);
  let f = 1e3; for (const [u, L, r] of FN) f = Math.min(f, cone(q, [8.2, u * .97, 0], [8.2 + L, u * 1.12, .25], r + .06, r - .1));
  d = smin(d, f, .7);
  return smin(d, Math.min(cone(q, [5.2, 4.1, 1], [7.8, 5.1, 1.2], 1.12, .98), cone(q, [7.8, 5.1, 1.2], [9.9, 5.3, 1.1], .98, .8)), .9);
};
const foot = p => {
  const q = sub(p, A0);
  let d = cone(q, [0, 4, 0], [-.4, -1, 0], 3.1, 3.3);
  d = smin(d, ell(q, [-2.7, -3.9, 0], [3.7, 3.5, 3.1]), 2.5);
  d = smin(d, cone(q, [1, -1.6, -.2], [10.2, -4.9, -.3], 3.3, 2.1), 3);
  d = smin(d, ell(q, [9.6, -5.1, .1], [4.6, 2.1, 4.3]), 2.4);
  let t = 1e3; for (const [z, x, r] of [[-2.9, 15.4, 1.45], [-.9, 15.3, 1.05], [.75, 14.7, 1], [2.25, 13.8, .95], [3.55, 12.6, .9]]) t = Math.min(t, cone(q, [10.5, -5.4, z * .92], [x, -5.75, z], r + .1, r));
  d = smin(d, t, 1);
  return smax(d, -7 - q[1], 1.1);
};
// Głowa: początek w stawie u podstawy czaszki
const HD = R.HEAD, headF = p => {
  const q = sub(p, HD);
  let d = ell(q, [-.6, 10.3, 0], [9.2, 9.3, 7.7]);
  d = smin(d, ell(q, [2.6, 5.2, 0], [6, 6.6, 6]), 4.5);
  d = smin(d, ell(q, [5.4, 1.2, 0], [2.6, 2.1, 2.9]), 3.4);
  d = smin(d, ell(q, [5.1, 5, 3.2], [2.7, 2.6, 2.5]), 3);
  d = smin(d, cone(q, [8.1, 7.8, 0], [9.5, 5.2, 0], .55, .95), 1.5);
  d = smin(d, ell(q, [7.7, 2.75, 0], [.9, .8, 1.9]), 1.1);
  const ear = smax(ell(q, [-.9, 7.2, 7.4], [1.7, 2.7, 1]), -ell(q, [-.6, 7.3, 8.5], [.9, 1.7, .7]), .5);
  d = smin(d, ear, .8);
  return smin(d, cone(q, [-1.6, -4, 0], [-.6, 5, 0], 4.15, 4.5), 3);
};
const hairF = p => {
  const q = sub(p, HD);
  let d = ell(q, [-1, 10.8, 0], [10.1, 10, 8.7]);
  d = smin(d, ell(q, [-5.2, 6.6, 0], [5.4, 6.6, 6.6]), 3);
  const face = Math.max(-(q[0] - 1.1 - .035 * q[2] * q[2] * -1 - Math.max(0, q[1] - 13.4) * 1.15), 0) ? 1 : -1; // tylko znak
  const line = 1.9 + Math.max(0, q[1] - 12.2) * 1.05 - Math.abs(q[2]) * .1;  // linia włosów
  d = smax(d, (q[0] - line) * .7, 1.6);
  d = smax(d, -(ell(q, [-.4, 6.2, 8], [2.3, 3.4, 2.2])), .8);                 // miejsce na ucho
  d = smax(d, (-q[1] + 1.2 + Math.max(0, q[0] + 5) * .55) * .8, 1.6);         // kark
  const bun = ell(q, [-3.6, 22, 0], [5.2, 4.9, 5.4]);
  d = smin(d, bun, 1.1);
  return face ? d : d;
};

// ---------- siatka: surface nets na prawej połowie ----------
function mesh(f, lo, hi, v, center) {
  const nx = Math.ceil((hi[0] - lo[0]) / v) + 1, ny = Math.ceil((hi[1] - lo[1]) / v) + 1, z0 = center ? -.5 * v : lo[2], nz = Math.ceil((hi[2] - z0) / v) + 1;
  const P = (i, j, k) => [lo[0] + i * v, lo[1] + j * v, z0 + k * v], id = (i, j, k) => (k * ny + j) * nx + i, g = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[id(i, j, k)] = f(P(i, j, k));
  const vi = new Int32Array(g.length).fill(-1), vs = [], tr = [];
  const grad = p => { const e = .12; return norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = [0, 0, 0], n = 0;
    const E = (a, b) => { const u = g[id(i + a[0], j + a[1], k + a[2])], w = g[id(i + b[0], j + b[1], k + b[2])]; if (u < 0 !== w < 0) { const t = u / (u - w); for (let q = 0; q < 3; q++) c[q] += a[q] + (b[q] - a[q]) * t; n++; } };
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { E([0, x, y], [1, x, y]); E([x, 0, y], [x, 1, y]); E([x, y, 0], [x, y, 1]); }
    if (!n) continue;
    let p = [lo[0] + (i + c[0] / n) * v, lo[1] + (j + c[1] / n) * v, z0 + (k + c[2] / n) * v];
    for (let q = 0; q < 2; q++) { const G = grad(p); p = add(p, G, -cl(f(p), -v * .4, v * .4)); }
    if (center && k === 0) p[2] = 0;
    const N = grad(p); if (center && k === 0) N[2] = 0;
    vi[id(i, j, k)] = vs.length; vs.push([p, norm(N)]);
  }
  const quad = (a, b, c, d, s) => { if (Math.min(a, b, c, d) < 0) return; const q = s ? [a, b, c, d] : [d, c, b, a]; if (len(sub(vs[q[0]][0], vs[q[2]][0])) < len(sub(vs[q[1]][0], vs[q[3]][0]))) tr.push(q[0], q[1], q[2], q[0], q[2], q[3]); else tr.push(q[1], q[2], q[3], q[1], q[3], q[0]); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (j && k && s !== g[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], s);
    if (i && k && s !== g[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], s);
    if (i && j && s !== g[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], s);
  }
  return { vs, tr };
}

// ---------- wagi kości ----------
const B = R.B, HL = 26;
const chain = (s, steps) => { // steps: [kość, od, do] - płynne przejścia wzdłuż kończyny
  const w = {}; let left = 1; for (let i = 0; i < steps.length; i++) { const t = i + 1 < steps.length ? 1 - ss(steps[i + 1][1], steps[i + 1][2], s) : 1; const q = left * t; if (q > 0) w[steps[i][0]] = (w[steps[i][0]] || 0) + q; left -= q; } return w; };
const mixW = (a, b, t) => { const w = {}; for (const k in a) w[k] = (w[k] || 0) + a[k] * (1 - t); for (const k in b) w[k] = (w[k] || 0) + b[k] * t; return w; };
function wBody(p) {
  const y = p[1], core = chain(y, [[B.pelvis], [B.chest, 6, 22], [B.neck, 51, 58], [B.head, 60, 66]]);
  const la = dot(sub(p, S0), ARM), da = len(add(sub(p, S0), ARM, -la)), arm = chain(la, [[B.shH], [B.ua, 1, 11], [B.elH, R.UA - 5.5, R.UA - .5], [B.fa, R.UA + .5, R.UA + 5.5], [B.wr, R.UA + 9, R.UA + R.FA - 1]]);
  const wa = ss(-7.5, 1.5, la) * (1 - ss(6.4, 11.5, da));
  const dn = HP[1] - y, leg = chain(dn, [[B.hipH], [B.thigh, 2, 13], [B.knH, R.TH - 7.5, R.TH - .5], [B.shank, R.TH + .5, R.TH + 7.5], [B.foot, R.TH + R.SH - 4, R.TH + R.SH + 1]]);
  const wl = ss(-7, 4, dn) * ss(0, 5, p[2] + Math.max(0, dn - 15.5) * 1.1);
  return mixW(mixW(core, leg, wl), arm, wa);
}
const wHand = p => { const q = hl(p); const th = ss(3.2, 6, q[1] + (q[0] > 7.6 ? 0 : (q[0] - 4.6) * .35)) * (q[0] < 10.6 && q[1] > 3.3 ? 1 : 0) * ss(3.6, 5.6, q[0]); if (th > 0 && q[1] > 3.7) return mixW({ [B.hand]: 1 }, { [B.thumb]: 1 }, th); return chain(q[0], [[B.wr], [B.hand, -2, .6], [B.f1, 7.4, 9], [B.f2, 11.2, 12.4]]); };
const wFoot = p => chain(p[0] - A0[0], [[B.foot], [B.toe, 9.2, 12.4]]);

// ---------- zapis ----------
const parts = [
  ['ciało', mesh(p => smax(smax(body(p), A0[1] + .5 - p[1], .2), p[2] > 30 ? dot(sub(p, W0), ARM) - .5 : -9, .2), [-20, A0[1] - 2, 0], [15, 71, W0[2] + 5], 1.35, 1), 0, wBody],
  ['dłoń', mesh(hand, [W0[0] - 6, W0[1] - 18, W0[2] - 5], [W0[0] + 8, W0[1] + 5, W0[2] + 18], .5), 1, wHand],
  ['stopa', mesh(foot, [A0[0] - 9, A0[1] - 9, A0[2] - 7], [A0[0] + 19, A0[1] + 7, A0[2] + 7], .72), 2, wFoot],
  ['głowa', mesh(headF, [-14, HD[1] - 3, 0], [13, HD[1] + 24, 11], .62, 1), 3, p => chain(p[1], [[B.neck], [B.head, HD[1] - 3, HD[1] + 3]])],
  ['włosy', mesh(hairF, [-19, HD[1] - 3, 0], [12, HD[1] + 27, 12], .62, 1), 4, () => ({ [B.head]: 1 })]
];
let nv = 0, ni = 0; for (const [n, m] of parts) { console.log(n, m.vs.length, 'wierzchołków', m.tr.length / 3, 'trójkątów'); nv += m.vs.length; ni += m.tr.length; }
if (nv > 65535) throw Error('za dużo wierzchołków');
const pos = new Int16Array(nv * 3), nor = new Int8Array(nv * 4), bi = new Uint8Array(nv * 4), bw = new Uint8Array(nv * 4), idx = new Uint16Array(ni); let o = 0, q = 0;
for (const [, m, part, wf] of parts) {
  const b0 = o;
  for (const [p, n] of m.vs) {
    for (let k = 0; k < 3; k++) { pos[o * 3 + k] = Math.round(p[k] * 200); nor[o * 4 + k] = Math.round(n[k] * 127); } nor[o * 4 + 3] = part;
    const w = Object.entries(wf(p)).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, x) => a + x[1], 0); let left = 255;
    w.forEach(([b, x], i) => { const v = i === w.length - 1 ? left : Math.min(left, Math.round(x / s * 255)); left -= v; bi[o * 4 + i] = +b; bw[o * 4 + i] = v; }); o++;
  }
  for (const t of m.tr) idx[q++] = b0 + t;
}
const out = Buffer.concat([Buffer.from(new Uint32Array([nv, ni]).buffer), ...[pos, nor, bi, bw, idx].map(a => { const b = Buffer.from(a.buffer); return b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - b.length % 4)]) : b; })]);
fs.writeFileSync(path.join(__dirname, '..', 'postac.bin'), out); console.log('postac.bin', Math.round(out.length / 1024), 'KB,', require('zlib').gzipSync(out).length >> 10, 'KB po kompresji');
