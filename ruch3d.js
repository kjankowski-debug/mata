// Animowana postać 3D. Pozy (pozy.js) podają biodra, kąt tułowia oraz cele dłoni i stóp w cm;
// kolana i łokcie liczy odwrotna kinematyka. Rysuje WebGL2: jedno światło z cieniem, cień kontaktowy z kul.
// Układ: x do przodu postaci, y w górę (0 = wierzch maty), z na zewnątrz ciała (dla obu stron tak samo).
const Fig3 = (() => {
  const Z = typeof SZK !== 'undefined' ? SZK : require('./narzedzia/szkielet.js'), B = Z.B, D = Math.PI / 180;
  // ---------- matematyka ----------
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const orth = (v, d, alt) => { let r = add(v, d, -dot(v, d)); if (len(r) < .04) r = add(alt, d, -dot(alt, d)); return norm(r); };
  // kwaterniony [x,y,z,w]
  const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qa = (ax, deg) => { const s = Math.sin(deg * D / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(deg * D / 2)]; }, qi = q => [-q[0], -q[1], -q[2], q[3]];
  const qr = (q, v) => { const u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, t, q[3]), cross(u, t)); };
  const slerp = (a, b, t) => { let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (c < 0) { c = -c; s = -1; } let x = 1 - t, y = t; if (c < .9995) { const o = Math.acos(c), k = Math.sin(o); x = Math.sin(x * o) / k; y = Math.sin(y * o) / k; } const q = a.map((v, i) => v * x + b[i] * y * s), l = Math.hypot(...q); return q.map(v => v / l); };
  const qb = (x, y, z) => { // z trzech osi (kolumn)
    const t = x[0] + y[1] + z[2]; let q;
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
    else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
    else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
    else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
    return q; };
  const between = (a, b) => { const c = cross(a, b), w = 1 + dot(a, b); if (w < 1e-4) return [0, 0, 1, 0]; const q = [...c, w], l = Math.hypot(...q); return q.map(v => v / l); };
  const mq = q => [-q[0], -q[1], q[2], q[3]], mv = v => [v[0], v[1], -v[2]]; // lustro z -> -z
  const ease = t => { t = Math.pow(cl(t), .85); return t * t * t * (t * (6 * t - 15) + 10); };
  const frame = (d, b) => qb(d, b, cross(d, b)); // kierunek kości + strona zgięcia

  const REST = { arm: qi(frame(Z.ARM, [-1, 0, 0])), leg: qi(frame([0, -1, 0], [1, 0, 0])), hand: qi(frame(Z.HAND.o, Z.HAND.n)), foot: qi(frame([1, 0, 0], [0, 1, 0])) };
  const GRIP = { flat: [[1, 0, .12], [0, -1, 0]], up: [[1, 0, .25], [0, 1, 0]], wall: [[0, 1, 0], [1, 0, 0]], back: [[0, 1, 0], [-1, 0, 0]] };

  // ---------- poza -> stawy i kości ----------
  const root = (p, side) => ({ h: side ? p.h : mv(p.h), q: side ? p.q : mq(p.q), c: side ? p.c : mq(p.c) });
  const chestAt = (R, v) => { const w = [0, 14, 0]; return add(R.h, add(qr(R.q, w), qr(R.c, sub(v, w)))); };
  function shoulder(R, dir, br) { const U = dot(dir, qr(R.c, [0, 1, 0])), F = dot(dir, qr(R.c, [1, 0, 0])), up = cl(U + .25, 0, 1.25); return chestAt(R, add(Z.S0, [F * 1.8 * (1 - cl(up - .6)), up * 4.6 + (br || 0) * .35, -up * 2])); }
  const polar = s => { const a = (s.a ?? -90) * D, o = (s.o ?? 8) * D; return [Math.cos(a) * Math.cos(o), Math.sin(a) * Math.cos(o), Math.sin(o)]; };
  const wpos = (s, z) => { const v = Array.isArray(s) ? s : s.w; return [v[0], v[1], v[2] ?? z]; };
  const isW = s => Array.isArray(s) || !!s.w;
  function reach(P, side, arm, br) { // cel kończyny jako punkt, od korzenia
    const R = root(P, side), L = arm ? P.arm[side] : P.leg[side], hip = add(R.h, qr(R.q, Z.HP));
    if (L.w) { const S = arm ? shoulder(R, norm(sub(L.w, chestAt(R, Z.S0))), br) : hip; return { S, e: L.w, R }; }
    const d = L.d || polar(L), S = arm ? shoulder(R, d, br) : hip; return { S, e: add(S, d, L.r), R };
  }
  function ik(S, e, l1, l2, pole, alt) { let v = sub(e, S), d = len(v); const m = Math.min(d, l1 + l2 - .12), u = norm(v); d = Math.max(m, Math.abs(l1 - l2) + 1); e = add(S, u, d); const p = orth(pole, u, alt), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); return { k: add(add(S, u, a), p, h), e, u, p }; }

  function solve(P, br = 0) {
    const M = new Float32Array(B.count * 12), J = { s: [{}, {}] };
    const put = (i, q, T, side) => { if (!side) { q = mq(q); T = mv(T); if (i > 3) i += B.side; } const x = qr(q, [1, 0, 0]), y = qr(q, [0, 1, 0]), z = qr(q, [0, 0, 1]); for (let r = 0; r < 3; r++) { M[i * 12 + r * 4] = x[r]; M[i * 12 + r * 4 + 1] = y[r]; M[i * 12 + r * 4 + 2] = z[r]; M[i * 12 + r * 4 + 3] = T[r]; } };
    const pin = (i, q, at, rest, side) => put(i, q, sub(at, qr(q, rest)), side);
    const R1 = root(P, 1); pin(B.pelvis, P.q, P.h, [0, 0, 0], 1); pin(B.chest, P.c, chestAt(R1, [0, 0, 0]), [0, 0, 0], 1);
    const nk = chestAt(R1, Z.NECK), nq = slerp(P.c, P.n, .5), hd = add(nk, qr(nq, sub(Z.HEAD, Z.NECK))); pin(B.neck, nq, nk, Z.NECK, 1); pin(B.head, P.n, hd, Z.HEAD, 1);
    Object.assign(J, { h: P.h, neck: nk, head: hd, hc: add(hd, qr(P.n, [-.8, 10, 0])), top: add(hd, qr(P.n, [-3.6, 22, 0])), chest: chestAt(R1, [1, 38, 0]), belly: chestAt(R1, [.5, 20, 0]) });
    for (const side of [0, 1]) {
      const j = J.s[side], out = v => side ? v : mv(v);
      { // ręka
        const A = P.arm[side], { S, e, R } = reach(P, side, 1, br), F = qr(R.c, [1, 0, 0]), U = qr(R.c, [0, 1, 0]), O = qr(R.c, [0, 0, 1]), u0 = norm(sub(e, S));
        const def = add(qr(between(mul(U, -1), u0), mul(F, -1)), O, .3), pole = A.pa || A.pb ? mix(A.pa || def, A.pb || def, A.pt) : def;
        const I = ik(S, e, Z.UA, Z.FA, pole, O), d1 = norm(sub(I.k, S)), d2 = norm(sub(I.e, I.k)), H = norm(cross(I.u, I.p)), qu = qm(frame(d1, cross(H, d1)), REST.arm), qf = qm(frame(d2, cross(H, d2)), REST.arm);
        const rel = g => { const n = g && g[1] ? orth(g[1], g[0] || d2, U) : H, o = g && g[0] ? norm(g[0]) : d2, nn = orth(n, o, U); return qm(qb(o, nn, cross(o, nn)), REST.hand); };
        const qh = slerp(rel(A.ga), rel(A.gb), A.gt), r = qm(qh, qi(qf)), pr = dot([r[0], r[1], r[2]], d2), tw = 2 * Math.atan2(pr, r[3]), half = ((tw + Math.PI * 3) % (2 * Math.PI) - Math.PI) / 2, qw = qm(qa(d2, half / D), qf);
        pin(B.shH, slerp(R.c, qu, .5), S, Z.S0, side); pin(B.ua, qu, S, Z.S0, side); pin(B.elH, slerp(qu, qf, .5), I.k, Z.E0, side); pin(B.fa, qf, I.k, Z.E0, side); pin(B.wr, qw, I.e, Z.W0, side); pin(B.hand, qh, I.e, Z.W0, side);
        const hp = (a, b, c) => add(add(add(Z.W0, Z.HAND.o, a), Z.HAND.u, b), Z.HAND.n, c), ax = Z.HAND.u, k1 = hp(8, 0, 0), q1 = qm(qh, qa(ax, A.c * 82)), p1 = add(I.e, qr(qh, sub(k1, Z.W0))), k2 = hp(11.8, 0, 0), q2 = qm(qh, qa(ax, A.c * 172)), p2 = add(p1, qr(q1, sub(k2, k1)));
        pin(B.f1, q1, p1, k1, side); pin(B.f2, q2, p2, k2, side); const kt = hp(4.6, 3.4, .8); pin(B.thumb, qm(qh, qm(qa(Z.HAND.o, -A.c * 55), qa(ax, A.c * 40))), add(I.e, qr(qh, sub(kt, Z.W0))), kt, side);
        const palm = add(I.e, qr(qh, sub(hp(7, 0, 1.6), Z.W0)));
        Object.assign(j, { sh: out(S), el: out(I.k), wr: out(I.e), palm: out(palm), tip: out(add(I.e, qr(qh, sub(hp(15, 0, 0), Z.W0)))), miss: len(sub(e, I.e)) });
      }
      { // noga
        const G = P.leg[side], { S, e, R } = reach(P, side, 0), F = qr(R.q, [1, 0, 0]), U = qr(R.q, [0, 1, 0]), u0 = norm(sub(e, S)), def = qr(between(mul(U, -1), u0), F);
        const pole = G.pa || G.pb ? mix(G.pa || def, G.pb || def, G.pt) : def, I = ik(S, e, Z.TH, Z.SH, pole, F), d1 = norm(sub(I.k, S)), d2 = norm(sub(I.e, I.k)), H = norm(cross(I.u, I.p));
        const qt = qm(frame(d1, cross(H, d1)), REST.leg), qs = qm(frame(d2, cross(H, d2)), REST.leg), f = G.f * D, y = G.y * D, to = [Math.cos(f) * Math.cos(y), Math.sin(f), Math.cos(f) * Math.sin(y)], uu0 = orth(cross(H, to), to, [0, 1, 0]), q0 = qm(frame(to, uu0), REST.foot);
        // rel: stopa liczona od łydki (0 = kąt prosty w kostce, więcej = palce dalej od goleni)
        const fr = k => { if (k == null) return q0; const b = cross(H, d2), c = Math.cos(k * D), s = Math.sin(k * D); return qm(frame(add(mul(b, c), d2, s), add(mul(d2, -c), b, s)), REST.foot); }, qo = G.ra == null && G.rb == null ? q0 : slerp(fr(G.ra), fr(G.rb), G.rt), uu = qr(qo, [0, 1, 0]);
        pin(B.hipH, slerp(R.q, qt, .5), S, Z.HP, side); pin(B.thigh, qt, S, Z.HP, side); pin(B.knH, slerp(qt, qs, .5), I.k, Z.K0, side); pin(B.shank, qs, I.k, Z.K0, side); pin(B.foot, qo, I.e, Z.A0, side);
        const bl = add(Z.A0, [10.5, -5.6, 0]), bp = add(I.e, qr(qo, sub(bl, Z.A0))); pin(B.toe, qm(qo, qa([0, 0, 1], G.tb)), bp, bl, side);
        Object.assign(j, { hip: out(S), kn: out(I.k), an: out(I.e), ball: out(bp), heel: out(add(I.e, qr(qo, [-4, -4, 0]))), sole: out(add(I.e, qr(qo, [5, -7, 0]))), missL: len(sub(e, I.e)), dl: out(d1), uu: out(uu), to: out(qr(qo, [1, 0, 0])) });
      }
    }
    return { M, J };
  }

  // ---------- klucze ----------
  const FWD = [1, 0, 0], UP = [0, 1, 0], RT = [0, 0, 1];
  function prep(p) { // zapis z pozy.js -> liczby
    if (p._) return p._;
    const yaw = qa(UP, -(p.y || 0)), q = qm(yaw, qm(qa(RT, p.t - 90), qa(UP, -(p.r || 0)))), c = qm(q, qm(qa(RT, -(p.cb || 0)), qa(UP, -(p.ct || 0))));
    const n = qm(yaw, qm(qa(RT, (p.n ?? p.t - (p.cb || 0)) - 90), qm(qa(UP, -(p.r || 0) - (p.nt || 0)), qa(FWD, p.ns || 0))));
    const o = { h: [p.h[0], p.h[1], p.h[2] || 0], q, c, n, b: p.b || 0, arm: [], leg: [] };
    for (const s of [0, 1]) {
      const A = (s ? p.aR : p.aL) || p.a, L = (s ? p.lR : p.lL) || p.l, g = A.g && (GRIP[A.g] || A.g);
      o.arm[s] = { ...(isW(A) ? { w: wpos(A, 17) } : { d: polar(A), a: A.a ?? -90, o: A.o ?? 8, r: A.r ?? 52.5 }), p: A.p && norm(A.p), g: g || (A.n ? [A.o3, A.n] : null), c: A.c ?? (A.g ? .04 : .22) };
      let f = L.f ?? 0, w = isW(L) ? wpos(L, 9) : null, tb = L.tb ?? 0;
      if (L.ball) { const a = f * D, y = (L.y || 0) * D, X = 10.5 * Math.cos(a) + 5.6 * Math.sin(a), Yy = 10.5 * Math.sin(a) - 5.6 * Math.cos(a), b = [L.ball[0], L.ball[1] ?? 0, L.ball[2] ?? 9]; w = [b[0] - X * Math.cos(y), b[1] + 1.4 - Yy, b[2] - X * Math.sin(y)]; tb = L.tb ?? Math.min(78, -f); }
      o.leg[s] = { ...(w ? { w } : { d: polar(L), a: L.a ?? -90, o: L.o ?? 0, r: L.r ?? 85 }), p: L.p && norm(L.p), f, y: L.y || 0, tb, up: L.up, rel: L.rel };
    }
    return p._ = o;
  }
  function blend(A, B2, u) {
    const t = ease(u), late = ease((u - .1) / .9), P = { h: mix(A.h, B2.h, t), q: slerp(A.q, B2.q, t), c: slerp(A.c, B2.c, t), n: slerp(A.n, B2.n, late), b: lerp(A.b, B2.b, t), arm: [], leg: [] };
    for (const s of [0, 1]) for (const k of ['arm', 'leg']) {
      const a = A[k][s], b = B2[k][s], w = k === 'arm' && !(a.w && b.w) ? late : t, o = P[k][s] = { pa: a.p, pb: b.p, pt: w };
      if (a.w && b.w) { o.w = mix(a.w, b.w, w); const m = Math.hypot(a.w[0] - b.w[0], a.w[2] - b.w[2]); if (k === 'leg' && m > 9 && a.up !== 0) o.w[1] += Math.min(9, m * .3) * Math.sin(Math.PI * t); }
      else if (!a.w && !b.w) o.d = polar({ a: lerp(a.a, b.a, w), o: lerp(a.o, b.o, w) }), o.r = lerp(a.r, b.r, w);
      else { const g = (X, x) => { if (x.d) return [x.d, x.r]; const S = reach({ ...X, [k]: [x, x].map((_, i) => X[k][i]) }, s, k === 'arm'), v = sub(S.e, S.S); return [norm(v), len(v)]; }, x = g(A, a), y = g(B2, b); o.d = qr(slerp([0, 0, 0, 1], between(x[0], y[0]), w), x[0]); o.r = lerp(x[1], y[1], w); }
      if (k === 'arm') { o.ga = a.g; o.gb = b.g; o.gt = w; o.c = lerp(a.c, b.c, w); } else { o.f = lerp(a.f, b.f, t); o.y = lerp(a.y, b.y, t); o.tb = lerp(a.tb, b.tb, t); o.ra = a.rel; o.rb = b.rel; o.rt = t; }
    }
    return P;
  }
  const total = A => A.k.reduce((s, k) => s + k[1] + k[2], 0);
  const key = A => { const i = Math.min(A.key ?? 1, A.k.length - 1); let t = 0; for (let q = 0; q < i; q++) t += A.k[q][1] + A.k[q][2]; return t + .01; };
  function poseAt(A, t) {
    const K = A.k, T = total(A); let u = ((t % T) + T) % T; const br = Math.sin(2 * Math.PI * Math.max(1, Math.round(T / 4)) * u / T) * (A.breath ?? 1); let P;
    for (let i = 0; i < K.length && !P; i++) { const [p, hold, m] = K[i], a = prep(p), b = prep(K[(i + 1) % K.length][0]); if (u < hold) P = blend(a, a, 0); else if (u < hold + m) P = blend(a, b, (u - hold) / m); u -= hold + m; }
    P = P || blend(prep(K[0][0]), prep(K[0][0]), 0); return { ...solve(P, br), br, b: P.b };
  }

  // ---------- rekwizyty ----------
  function rbox(w, h, d, r, n = 4) { // zaokrąglony prostopadłościan wokół zera
    const p = [], N = [], ix = [], H = [w / 2 - r, h / 2 - r, d / 2 - r], g = []; for (let i = 0; i <= n; i++) g.push([-1, -Math.cos(i / n * Math.PI / 2)]); const S = [];
    for (let i = 0; i <= n; i++) S.push([-1, i / n - 1]); for (let i = 0; i <= n; i++) S.push([1, i / n]);
    for (let f = 0; f < 6; f++) { const a = f >> 1, s = f & 1 ? 1 : -1, u = (a + 1) % 3, v = (a + 2) % 3, b0 = p.length / 3, m = S.length;
      for (const [sv, tv] of S) for (const [su, tu] of S) { const q = [0, 0, 0]; q[a] = s; q[u] = Math.tan(tu * Math.PI / 4); q[v] = Math.tan(tv * Math.PI / 4); const k = norm(q), c = [0, 0, 0]; c[a] = s * H[a]; c[u] = su * H[u]; c[v] = sv * H[v]; p.push(...add(c, k, r)); N.push(...k); }
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const A = b0 + j * m + i; s > 0 ? ix.push(A, A + 1, A + m + 1, A, A + m + 1, A + m) : ix.push(A, A + m + 1, A + 1, A, A + m, A + m + 1); } }
    return { p, n: N, ix };
  }
  function tube(P, r, closed, flat = 1) { // rurka wzdłuż punktów
    const p = [], n = [], ix = [], m = 10, c = P.length; let prev = null;
    P.forEach((q, i) => { const a = P[closed ? (i + c - 1) % c : Math.max(0, i - 1)], b = P[closed ? (i + 1) % c : Math.min(c - 1, i + 1)], d = norm(sub(b, a)), u = orth(prev || (Math.abs(d[1]) < .9 ? UP : FWD), d, RT), v = cross(d, u); prev = u; for (let k = 0; k < m; k++) { const f = k / m * 2 * Math.PI, w = add(mul(u, Math.cos(f)), v, Math.sin(f)); p.push(...add(add(q, u, Math.cos(f) * r * flat), v, Math.sin(f) * r)); n.push(...norm(w)); } });
    for (let i = 0; i < (closed ? c : c - 1); i++) for (let k = 0; k < m; k++) { const a = i * m + k, b = i * m + (k + 1) % m, e = (i + 1) % c * m + k, f = (i + 1) % c * m + (k + 1) % m; ix.push(a, b, f, a, f, e); }
    return { p, n, ix };
  }
  function lathe(R) { // bryła obrotowa wokół z: [z, promień, normalna z, normalna promienia]
    const p = [], n = [], ix = [], m = 28; for (const [z, r, a, b] of R) for (let k = 0; k < m; k++) { const f = k / m * 2 * Math.PI, c = Math.cos(f), s = Math.sin(f); p.push(c * r, s * r, z); n.push(c * b, s * b, a); }
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < m; k++) { const a = i * m + k, b = i * m + (k + 1) % m; ix.push(a, b, b + m, a, b + m, a + m); } return { p, n, ix };
  }
  const HEX = h => [1, 3, 5].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));
  const COL = { sila: ['#ffcf33', '#e5432d'], joga: ['#8cc8ff', '#2447c9'], roz: ['#ffb3c7', '#c2255c'], rozg: ['#ffb066', '#c2410c'] };
  const tone = (a, b, t) => mix(a, b, t);
  // [siatka, kolor, środek] dla każdego rekwizytu
  function propList(A, type, top) {
    const f = HEX(COL[type][0]), wall = tone(f, [1, 1, 1], .62), wall2 = tone(f, [1, 1, 1], .86), wood = HEX('#b9743c'), wood2 = HEX('#8f5527'), cream = HEX('#fbf1df'), L = [];
    const add1 = (w, h, d, r, c, x, y, z = 0) => L.push([rbox(w, h, d, r), c, [x, y, z]]);
    for (const [k, x, a, b, d] of A.props || []) {
      if (k === 'wall') { const H = Math.max(120, top + 16); add1(9, H + 1.4, 150, 1.5, wall, x + 4.5, H / 2 - 1.4); add1(1.6, 9, 150, .7, wall2, x - .8, 3.2); }
      if (k === 'backwall') { const H = top + 14; add1(9, H + 1.4, 150, 1.5, wall, x - 4.5, H / 2 - 1.4); add1(1.6, 9, 150, .7, wall2, x + .8, 3.2); }
      if (k === 'door') { add1(5, 200, 84, 1, wall2, x + 3, 98.6); add1(9, 208, 8, 1.5, wall, x + 4, 102.6, 47); add1(9, 208, 8, 1.5, wall, x + 4, 102.6, -47); add1(9, 9, 102, 1.5, wall, x + 4, 203, 0); add1(5, 2.6, 2.6, 1.2, HEX('#5b5470'), x - 2, 100, -31); add1(2.6, 2.6, 13, 1.2, HEX('#5b5470'), x - 4, 100, -26); }
      if (k === 'frame') { add1(14, 208, 9, 1.5, wall2, x, 102.6, a); add1(9, 204, 70, 1.5, wall, x, 100.6, a + 38 * Math.sign(a)); }
      if (k === 'chair') { for (const z of [-19, 19]) { add1(4, 45, 4, 1.4, wood2, x + 18, 21, z); add1(4, 92, 4, 1.4, wood, x - 20, 44.5, z); } add1(45, 4.6, 45, 2, wood, x, 42.6); add1(3, 9, 40, 1.3, wood, x - 20, 84); add1(2.6, 6, 40, 1.2, wood, x - 20, 66); }
      if (k === 'roll') L.push([lathe([[-32, 0, -1, 0], [-32, a - 2, -1, 0], [-31.4, a - .6, -.7, .7], [-30, a, 0, 1], [30, a, 0, 1], [31.4, a - .6, .7, .7], [32, a - 2, 1, 0], [32, 0, 1, 0]]), cream, [x, a, 0]]);
      if (k === 'cushion') add1(a || 46, b || 14, d || 46, (b || 14) * .46, cream, x, (b || 14) / 2);
      if (k === 'pad') add1(30, 5, 26, 2.3, cream, x, 2.5, a || 0);
    }
    return L;
  }
  const hull = pts => { const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), h = []; for (const l of [s, [...s].reverse()]) { const n = h.length; for (const p of l) { while (h.length >= n + 2 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } h.pop(); } return h; };
  function bandMesh(b, J) {
    if (!b) return []; const [k, x, y, z = 0] = b, [L, R] = J.s, w = (a, c, L0) => cl(1.15 * Math.sqrt(L0 / Math.max(1, len(sub(a, c)))), .6, 1.25), seg = (a, c, L0 = 70) => tube([a, mix(a, c, .5), c], w(a, c, L0));
    const grip = s => { const d = norm(sub(s.tip, s.wr)); return add(s.palm, d, -.2); };
    if (k === 'anchor') { const a = [x, y, z], q = p => { const g = grip(p); return tube([add(g, norm(sub(g, a)), 5), g, mix(g, a, .5), a], w(g, a, 75)); }; return [q(L), q(R)]; }
    if (k === 'hands') { const a = grip(L), c = grip(R), d = norm(sub(c, a)); return [tube([add(a, d, -6), a, mix(a, c, .5), c, add(c, d, 6)], w(a, c, 48))]; }
    if (k === 'knees') { // pętla wokół obu ud, w płaszczyźnie prostopadłej do nich
      const pl = mix(L.hip, L.kn, .84), pr = mix(R.hip, R.kn, .84), ax = norm(add(norm(sub(L.kn, L.hip)), norm(sub(R.kn, R.hip)))), e1 = orth(sub(pr, pl), ax, RT), e2 = cross(ax, e1), c = mix(pl, pr, .5), P = []; for (const p of [pl, pr]) for (let i = 0; i < 16; i++) { const f = i / 8 * Math.PI, v = sub(p, c); P.push([dot(v, e1) + 7.1 * Math.cos(f), dot(v, e2) + 7.1 * Math.sin(f)]); }
      const H = hull(P); return [-1.5, 0, 1.5].map(o => tube(H.map(p => add(add(add(c, e1, p[0]), e2, p[1]), ax, o)), 1, 1)); }
    if (k === 'foot') return [L, R].map(s => tube([grip(s), mix(grip(s), add(R.ball, R.uu, -1.6), .5), add(add(R.ball, R.uu, -2.2), R.to, -3)], w(grip(s), R.ball, 75)));
    if (k === 'under') return [tube([grip(L), [L.ball[0] - 3, .3, L.ball[2] - 5], [L.ball[0] - 3, .3, L.ball[2]], [R.ball[0] - 3, .3, R.ball[2]], [R.ball[0] - 3, .3, R.ball[2] + 5], grip(R)], w(grip(R), R.ball, 75))];
    if (k === 'back') { const P = [grip(L)], c = J.chest, a = L.sh, d = R.sh; for (const [i, q] of [[.0, -9.6], [.12, -11.6], [.5, -11.4], [.88, -11.6], [1, -9.6]]) { const m = mix(a, d, i), u = J.up, f = J.fw; P.push(add(add(add(m, u, -12), f, q + (i === 0 || i === 1 ? 6 : 0)), [0, 0, 0])); } P.push(grip(R)); return [tube(P, 1)]; }
    return [];
  }
  const merge = l => { const p = [], n = [], ix = []; for (const m of l) { const b = p.length / 3; p.push(...m.p); n.push(...m.n); for (const i of m.ix) ix.push(i + b); } return { p, n, ix }; };

  // ---------- kadr ----------
  const camDir = A => { const a = (A.az ?? 30) * D, e = (A.el ?? 13) * D; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };
  const FOV = Math.tan(13 * D);
  const matOf = (A, X) => { const m = A.mat || ((A.az ?? 30) >= 50 ? { z: 1 } : {}), L = m.z ? 66 : 186, W = m.z ? 186 : 66; return { x: m.x ?? X, L, W }; };
  function scene(ex) { // granice ruchu, wspólne dla wszystkich rozmiarów
    if (ex._s) return ex._s; const A = ex.anim, T = total(A), pts = []; let lo = 1e9, hi = -1e9, top = 0;
    for (let i = 0; i < 24; i++) { const { J } = poseAt(A, i / 24 * T); const q = [[J.hc, 13], [J.top, 6], [J.h, 14], [J.chest, 14]]; for (const s of J.s) { q.push([s.sh, 7], [s.el, 5], [s.wr, 4], [s.tip, 3], [s.kn, 7], [s.an, 5], [s.ball, 6], [s.heel, 4]); for (const p of [s.kn, s.an, s.ball, s.wr]) if (p[1] < 22) { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0]); } } for (const p of [J.h, J.hc]) if (p[1] < 34) { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0]); } for (const [p, r] of q) { pts.push([p, r]); top = Math.max(top, p[1] + r); } }
    const mat = matOf(A, (lo + hi) / 2), pr = propList(A, ex.type, top);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push([[mat.x + sx * mat.L * .49, -1.4, sz * mat.W * .49], 0]);
    for (const [m, , c] of pr) { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.p.length; i++) { a[i % 3] = Math.min(a[i % 3], m.p[i]); b[i % 3] = Math.max(b[i % 3], m.p[i]); } for (let i = 0; i < 8; i++) { const v = add(c, [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]); if (Math.abs(v[2]) < 60) pts.push([v, 0]); } }
    return ex._s = { pts, mat, props: pr, top };
  }
  function camera(ex, asp) {
    const S = scene(ex), d = camDir(ex.anim), r = norm(cross(UP, d)), u = cross(d, r), P = S.pts.map(([p, q]) => [dot(p, r), dot(p, u), dot(p, d), q]); let cx = 0, cy = 0, z = 700;
    for (let it = 0; it < 12; it++) { let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (const p of P) { const k = z - p[2]; a = Math.min(a, (p[0] - p[3] - cx) / k); b = Math.max(b, (p[0] + p[3] - cx) / k); c = Math.min(c, (p[1] - p[3] - cy) / k); e = Math.max(e, (p[1] + p[3] - cy) / k); } cx += (a + b) / 2 * z; cy += (c + e) / 2 * z; const s = Math.max((b - a) / 2 / (FOV * asp), (e - c) / 2 / FOV) * 1.04; z = z * lerp(1, s, .9); }
    return { d, r, u, cx, cy, z };
  }

  // ---------- WebGL ----------
  const VS = `#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec3 p;layout(location=1) in vec4 n;layout(location=2) in uvec4 bi;layout(location=3) in vec4 bw;
uniform mat4 VP,LP;uniform vec4 M[102];uniform float side,skin,br,bel;uniform vec3 off;
out vec3 wp,wn,rp;out vec4 lp;flat out float part;
void main(){vec3 q=p,m=n.xyz;part=n.w*127.;
 if(skin>.5){q=p*163.835;rp=q;vec3 k=q;
  if(part<.5&&q.x>0.){float c=smoothstep(26.,36.,q.y)*(1.-smoothstep(44.,52.,q.y))*(1.-smoothstep(9.,15.,abs(q.z))),e=smoothstep(4.,12.,q.y)*(1.-smoothstep(22.,30.,q.y))*(1.-smoothstep(6.,14.,abs(q.z)));k+=m*(c*br*.5+e*(br*.35+bel*4.2));}
  if(side<.5){k.z=-k.z;m.z=-m.z;rp.z=-rp.z;}
  vec4 a=vec4(0),b=vec4(0),c=vec4(0);for(int i=0;i<4;i++){int j=int(bi[i]);if(j>3&&side<.5)j+=15;a+=M[j*3]*bw[i];b+=M[j*3+1]*bw[i];c+=M[j*3+2]*bw[i];}
  vec4 h=vec4(k,1);q=vec3(dot(a,h),dot(b,h),dot(c,h));m=vec3(dot(a.xyz,m),dot(b.xyz,m),dot(c.xyz,m));
 }else{rp=p;q=p+off;part=9.;}
 wp=q;wn=m;lp=LP*vec4(q,1);gl_Position=VP*vec4(q,1);}`;
  const FS = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
in vec3 wp,wn,rp;in vec4 lp;flat in float part;out vec4 o;
uniform vec3 eye,sun,col,field,matc;uniform float kind,open,texel;uniform vec4 S[24];uniform sampler2DShadow sm;uniform vec2 msz;
const vec3 HD=vec3(.2,62.4,0.);
float aa(float d){float w=max(fwidth(d),1e-4);return clamp(.5-d/w,0.,1.);}
float shadow(vec3 N){vec3 c=lp.xyz/lp.w*.5+.5;c.z-=.0016+.003*(1.-max(dot(N,sun),0.));float s=0.,a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*6.283;for(int i=0;i<14;i++){float r=sqrt((float(i)+.5)/14.)*texel*2.6,f=float(i)*2.39996+a;s+=texture(sm,vec3(c.xy+r*vec2(cos(f),sin(f)),c.z));}return s/14.;}
float occ(vec3 N){float k=1.;for(int i=0;i<24;i++){vec3 d=S[i].xyz-wp;float l=length(d),r=S[i].w;k*=1.-clamp(max(dot(N,d)/l,0.)*r*r/(l*l),0.,.92)*.72;}return k;}
void main(){
 vec3 N=normalize(wn),E=normalize(eye-wp),c=col;float skin=0.,gl=0.,rough=0.;
 if(kind>1.5){ // podłoga: tylko cień
  float k=mix(.62,1.,shadow(N))*mix(.45,1.,occ(N)),f=1.-smoothstep(90.,210.,length((wp.xz-msz)*vec2(1.,1.25)));float a=max(0.,(1.-k)-.025)*f*.78;o=vec4(vec3(.09,.05,.12)*a,a);return;}
 if(part<8.5){
  vec3 SK=vec3(.62,.29,.15),LG=vec3(.034,.022,.092),TP=vec3(.9,.88,.86),HR=vec3(.058,.021,.014);float z=abs(rp.z),y=rp.y;
  if(part<.5){float neck=mix(47.5,43.2,smoothstep(-5.,2.,rp.x))+10.5*pow(z/8.6,2.6),hole=12.6+max(0.,43.5-y)*.9;
   float t=min(min(y-10.5,neck-y),hole-z);c=mix(SK,TP,aa(-t));skin=1.-aa(-t);
   float g=aa(y-10.5)*aa(-78.6-y);c=mix(c,LG*(1.+.9*aa(6.6-y)),g);skin*=1.-g;gl=g;
   float seam=aa(abs(t)-.28)*(1.-g);c=mix(c,c*.72,seam*.6);}
  else if(part<2.5){c=SK;skin=1.;float g=part>1.5?aa(-78.6-y):0.;c=mix(c,LG,g);skin-=g;gl=g;}
  else if(part<3.5){vec3 q=rp-HD;float az=abs(q.z);c=SK;skin=1.;
   c=mix(c,vec3(.62,.16,.10),.34*exp(-dot((vec2(az,q.y)-vec2(4.7,4.9))/vec2(1.9,1.5),(vec2(az,q.y)-vec2(4.7,4.9))/vec2(1.9,1.5)))*step(0.,q.x));
   if(q.x>1.5){vec2 e=vec2(az-3.25,q.y-8.35);
    float eye0=length(e/vec2(.92,1.32))-1.,lash=max(abs(e.y-1.02+.42*e.x*e.x)-.2,abs(e.x-.12)-1.25);
    float shut=max(abs(e.y+.42-.34*e.x*e.x)-.2,abs(e.x)-1.35);
    vec3 dk=vec3(.03,.012,.01);
    c=mix(c,mix(c,dk,aa(shut)),1.-open);vec3 ey=mix(c,dk,aa(eye0*.9));ey=mix(ey,vec3(.95),aa(length((vec2(q.z,q.y)-vec2(3.25*sign(q.z)+.28,8.85)))-.3));ey=mix(ey,dk,aa(lash));c=mix(c,ey,open);
    float br=max(abs(q.y-11.35+.16*(az-3.1)*(az-3.1)-.06*(az-3.1))-.27,abs(az-3.3)-1.7);c=mix(c,HR,aa(br)*.85);
    float m=max(abs(q.y-2.55-.16*az*az)-.2,az-1.75),lip=length(vec2(az/1.75,(q.y-2.65)/.85))-1.;c=mix(c,vec3(.5,.1,.075),aa(lip*.8)*.55);c=mix(c,vec3(.23,.03,.028),aa(m)*.9);}}
  else{vec3 q=rp-HD;float b=length(q-vec3(-3.6,22.,0.)),s=sin((q.y*.9+q.z*1.1+q.x*.55)*3.1+sin(q.z*1.7)*.8);c=HR*(1.+.17*s);vec3 dr=normalize(vec3(-3.6,22.,0.)-vec3(-1.,10.8,0.));float a=dot(q-vec3(-3.6,22.,0.),dr);if(b<7.2&&a<-2.7&&a>-4.9)c=matc*.9;rough=1.;}
 }
 if(kind>.5&&kind<1.5){ // mata: drobna faktura i obszycie
  vec2 h=abs(wp.xz-msz);c*=.955+.045*sin(wp.x*4.2)*sin(wp.z*4.2);}
 float nl=dot(N,sun),sh=shadow(N),ao=occ(N);if(part>2.5&&part<3.5)ao=mix(ao,1.,.65);
 vec3 dif=vec3(smoothstep(0.,1.,max(nl,0.)*.98+.02)*sh);
 if(skin>.01){float w=max((nl+.35)/1.35,0.);dif=mix(dif,vec3(w*mix(.55,1.,sh),w*w*sh*.98,w*w*sh*.94),skin*.6);}
 vec3 sky=mix(vec3(1.),field,.25)*.62,gnd=mix(mix(field,matc,.45)*.42,vec3(.5,.42,.4),skin*.75);
 vec3 amb=mix(gnd,sky,N.y*.5+.5)*ao;
 vec3 F=c*(amb+dif*vec3(1.08,1.,.93)*.92*mix(ao,1.,.55));
 vec3 Hv=normalize(sun+E);float sp=pow(max(dot(N,Hv),0.),rough>.5?26.:skin>.5?20.:14.)*(rough>.5?.16:skin>.5?.055:gl>.5?.05:.02)*sh;
 float ne=dot(N,E),rim=pow(1.-max(ne,0.),3.2)*smoothstep(-.3,.05,ne)*(.5+.5*N.y)*(gl>.5?.2:rough>.5?.16:.1)*ao;
 F+=sp+rim*mix(vec3(1.),field,.5);
 o=vec4(pow(clamp(F,0.,1.),vec3(1./2.2)),1.);}`;
  const FD = `#version 300 es
precision mediump float;in vec3 wp,wn,rp;in vec4 lp;flat in float part;void main(){}`;

  let gl, cv, G = null, fail = false, vis = {};
  function setup(buf) {
    cv = document.createElement('canvas'); cv.width = cv.height = 64;
    gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'default' }); if (!gl) throw Error('brak WebGL2');
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, u }; };
    const [nv, ni] = new Uint32Array(buf, 0, 2), pad = n => n + (4 - n % 4) % 4; let o = 8; const body = gl.createVertexArray(); gl.bindVertexArray(body);
    const at = (loc, size, type, nrm, bytes, int) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, o, bytes), gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); int ? gl.vertexAttribIPointer(loc, size, type, 0, 0) : gl.vertexAttribPointer(loc, size, type, nrm, 0, 0); o += pad(bytes); };
    at(0, 3, gl.SHORT, true, nv * 6); at(1, 4, gl.BYTE, true, nv * 4); at(2, 4, gl.UNSIGNED_BYTE, false, nv * 4, 1); at(3, 4, gl.UNSIGNED_BYTE, true, nv * 4);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, o, ni * 2), gl.STATIC_DRAW); gl.bindVertexArray(null);
    const SZ = 1024, tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tx, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    G = { main: prog(VS, FS), deep: prog(VS, FD), body, ni, SZ, tx, fb, mesh: new Map(), dyn: null };
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); G = null; }); cv.addEventListener('webglcontextrestored', () => { try { setup(buf); vis.redraw?.(); } catch { fail = true; } });
  }
  function upload(m, old) {
    const v = old || { a: gl.createVertexArray(), p: gl.createBuffer(), n: gl.createBuffer(), i: gl.createBuffer() }, use = old ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW; gl.bindVertexArray(v.a);
    for (const [k, l] of [['p', 0], ['n', 1]]) { gl.bindBuffer(gl.ARRAY_BUFFER, v[k]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m[k]), use); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); }
    gl.vertexAttribI4ui(2, 0, 0, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, v.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.ix), use); v.c = m.ix.length; gl.bindVertexArray(null); return v;
  }
  const mm = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const view = (r, u, d, e) => [r[0], u[0], d[0], 0, r[1], u[1], d[1], 0, r[2], u[2], d[2], 0, -dot(r, e), -dot(u, e), -dot(d, e), 1];

  function spheres(J) {
    const s = [[J.h, 12.5], [J.belly, 10.5], [J.chest, 12], [J.hc, 9.6]];
    for (const j of J.s) s.push([mix(j.hip, j.kn, .3), 8.4], [mix(j.hip, j.kn, .72), 6.8], [mix(j.kn, j.an, .06), 5.6], [mix(j.kn, j.an, .4), 5], [mix(j.kn, j.an, .8), 3.8], [mix(j.heel, j.ball, .15), 3.6], [mix(j.heel, j.ball, .8), 3.6], [mix(j.sh, j.el, .35), 4.4], [j.el, 3.9], [mix(j.el, j.wr, .55), 3.4]);
    const o = new Float32Array(96); s.slice(0, 24).forEach(([p, r], i) => o.set([...p, r], i * 4)); return o;
  }

  // Rysuje klatkę ćwiczenia ex w chwili t na zwykłym płótnie 2D.
  function draw(c2, ex, t, flip) {
    if (!G || fail) return false; const w = c2.width, h = c2.height; if (!w || !h) return false;
    const A = ex.anim, type = COL[ex.type] ? ex.type : 'sila', Sc = scene(ex), P = poseAt(A, t), J = P.J; { const R = prepFrame(J); J.up = R[0]; J.fw = R[1]; }
    const ck = ex.id + '|' + (w / h).toFixed(3), C = vis[ck] || (vis[ck] = camera(ex, w / h));
    if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h); }
    const eye = add(add(mul(C.r, C.cx), C.u, C.cy), C.d, C.z), n = Math.max(20, C.z - 380), f = C.z + 480, fx = 1 / (FOV * w / h), fy = 1 / FOV, m = flip ? -1 : 1;
    const VP = mm([fx * m, 0, 0, 0, 0, fy, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], view(C.r, C.u, C.d, eye));
    const sun = norm(add(add(mul(UP, 1.25), C.d, .62), C.r, A.sun ?? -.62)), sr = norm(cross(UP, sun)), su = cross(sun, sr), X = [Sc.mat.x, 62, 0], q = 152, LP = mm([1 / q, 0, 0, 0, 0, 1 / q, 0, 0, 0, 0, -1 / 260, 0, 0, 0, 0, 1], view(sr, su, sun, X));
    let pm = G.mesh.get(ex.id); if (!pm) { pm = Sc.props.map(([g, c, o]) => ({ v: upload(g), c, o })); pm.push({ v: upload(rbox(Sc.mat.L, 1.4, Sc.mat.W, .65)), c: HEX(COL[type][1]), o: [Sc.mat.x, -.7, 0], k: 1 }); G.mesh.set(ex.id, pm); }
    const bm = bandMesh(A.band, J); let band = null; if (bm.length) band = G.dyn = upload(merge(bm), G.dyn);
    const field = HEX(COL[type][0]), matc = HEX(COL[type][1]);
    const pass = (p, deep) => {
      const u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.VP, false, deep ? LP : VP); if (u.LP) gl.uniformMatrix4fv(u.LP, false, LP); gl.uniform4fv(u.M, P.M); gl.uniform1f(u.br, P.br); gl.uniform1f(u.bel, P.b);
      if (!deep) { gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.sun, sun); gl.uniform3fv(u.field, field); gl.uniform3fv(u.matc, matc); gl.uniform4fv(u.S, spheres(J)); gl.uniform1f(u.texel, 1 / G.SZ); gl.uniform1i(u.sm, 0); gl.uniform2f(u.msz, Sc.mat.x, 0); gl.uniform1f(u.open, A.eyes === 0 ? 0 : (t + 2) % 4.3 > .13 ? 1 : 0); }
      const cw = !deep && flip, obj = (v, c, o, k) => { gl.uniform1f(u.skin, 0); gl.uniform3fv(u.off, o); if (!deep) { gl.uniform3fv(u.col, c); gl.uniform1f(u.kind, k || 0); } gl.bindVertexArray(v.a); gl.drawElements(gl.TRIANGLES, v.c, gl.UNSIGNED_SHORT, 0); };
      gl.frontFace(cw ? gl.CW : gl.CCW); if (!deep) { gl.enable(gl.BLEND); gl.depthMask(false); obj(G.floor || (G.floor = upload({ p: [-400, 0, -400, 400, 0, -400, 400, 0, 400, -400, 0, 400], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], ix: [0, 2, 1, 0, 3, 2] })), field, [Sc.mat.x, -1.4, 0], 2); gl.depthMask(true); gl.disable(gl.BLEND); }
      for (const g of pm) obj(g.v, g.c, g.o, g.k); if (band) { gl.disable(gl.CULL_FACE); obj(band, matc, [0, 0, 0], 0); gl.enable(gl.CULL_FACE); }
      gl.uniform1f(u.skin, 1); if (!deep) gl.uniform1f(u.kind, 0); gl.bindVertexArray(G.body); for (const s of [1, 0]) { gl.uniform1f(u.side, s); gl.frontFace((s ? 1 : 0) ^ (cw ? 1 : 0) ? gl.CCW : gl.CW); gl.drawElements(gl.TRIANGLES, G.ni, gl.UNSIGNED_SHORT, 0); }
    };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.viewport(0, 0, G.SZ, G.SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); pass(G.deep, 1); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, G.tx); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); pass(G.main, 0); gl.bindVertexArray(null);
    const x = c2.getContext('2d'); x.clearRect(0, 0, w, h); x.drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h); return true;
  }
  const prepFrame = J => { const u = norm(sub(J.neck, J.h)), r = norm(sub(J.s[1].sh, J.s[0].sh)); return [u, norm(cross(u, r))]; };
  let ready; const load = url => ready || (ready = fetch(url || 'postac.bin').then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => { setup(b); return true; }).catch(e => { fail = true; Fig3.err = String(e); return false; }));
  return { load, draw, key: ex => key(ex.anim), total: ex => total(ex.anim), poseAt, scene, ok: () => !!G, onRestore: f => vis.redraw = f };
})();
if (typeof module !== 'undefined') module.exports = Fig3;
