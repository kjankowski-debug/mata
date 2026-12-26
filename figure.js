// Animowana postać: pozy to pozycje bioder, kąt tułowia oraz cele dłoni i stóp.
// Kolana i łokcie liczy odwrotna kinematyka, więc kończyny nie zmieniają długości w ruchu.
// Układ: viewBox 0 -20 320 230, podłoga na y=190. Kąty w stopniach, 0 = w prawo, 90 = w górę.
const Fig = (() => {
  const L = { torso: 54, neck: 18, ua: 27.4, fa: 25.8, th: 43.4, sh: 41.8 };
  const rad = a => a * Math.PI / 180;
  const at = (p, a, r) => [p[0] + r * Math.cos(rad(a)), p[1] - r * Math.sin(rad(a))];
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => { t = Math.pow(Math.max(0, Math.min(1, t)), .85); return t * t * t * (t * (6 * t - 15) + 10); };
  const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : lerp(a, b, t);

  // Kończyna: [x,y] cel, {a,r} kąt i zasięg, {hip:[dx,dy]} względem bioder, {k,e} oba stawy wprost.
  function limb(root, s, l1, l2, sign, hip) {
    if (s.k) return [s.k, s.e];
    let e = Array.isArray(s) ? s : s.hip ? [hip[0] + s.hip[0], hip[1] + s.hip[1]] : at(root, s.a, s.r);
    let dx = e[0] - root[0], dy = e[1] - root[1], d = Math.hypot(dx, dy) || .01;
    const m = Math.min(d, l1 + l2 - .3);
    dx *= m / d; dy *= m / d; d = m;
    e = [root[0] + dx, root[1] + dy];
    const u = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - u * u)) * sign;
    return [[root[0] + dx / d * u + dy / d * h, root[1] + dy / d * u - dx / d * h], e];
  }
  const kind = s => s.k ? 'k' : Array.isArray(s) ? 'p' : s.hip ? 'h' : 'a';

  function joints(p, front) {
    const f = p.f ?? 1, hip = p.h, sh = at(hip, p.t, L.torso + (p.br || 0) * .7);
    const sw = front ? 15 : 0, hw = front ? 8 : 0;
    const s1 = [sh[0] - sw, sh[1] + (front ? 4 : 0)], s2 = [sh[0] + sw, sh[1] + (front ? 4 : 0)];
    const h1 = [hip[0] - hw, hip[1]], h2 = [hip[0] + hw, hip[1]];
    const kn = [front ? -1 : f, f], el = [front ? -1 : -f, front ? 1 : -f];
    const leg = (root, s, g) => {
      if (!front || s.k) return limb(root, s, L.th, L.sh, g, hip);
      const e = Array.isArray(s) ? s : at(root, s.a, s.r);
      const q = Math.min(1, Math.hypot(e[0] - root[0], e[1] - root[1]) * 1.002 / (L.th + L.sh));
      return limb(root, s, L.th * q, L.sh * q, g, hip);
    };
    return { b: p.b || 0, hip, sh, s1, s2, h1, h2, t: p.t, f, n: p.n ?? p.t, f1: p.f1, f2: p.f2,
      a1: limb(s1, p.a1, L.ua, L.fa, (p.e1 ?? 1) * el[0], hip), a2: limb(s2, p.a2, L.ua, L.fa, (p.e2 ?? 1) * el[1], hip),
      l1: leg(h1, p.l1, kn[0]), l2: leg(h2, p.l2, kn[1]) };
  }
  // Zgodne typy kończyn mieszamy jako parametry (łuk ruchu), różne jako gotowe stawy.
  function blend(A, B, u, front, br = 0) {
    const t = ease(u), late = ease((u - .12) / .88), p = { br }, ja = joints(A, front), jb = joints(B, front);
    for (const k of ['h', 't', 'f1', 'f2']) p[k] = mix(A[k], B[k], t);
    p.n = mix(A.n ?? A.t, B.n ?? B.t, late); p.f = A.f; p.b = lerp(A.b ?? 0, B.b ?? 0, t); p.e1 = A.e1; p.e2 = A.e2;
    for (const k of ['a1', 'a2', 'l1', 'l2']) {
      const a = A[k], b = B[k], q = kind(a);
      const arm = k[0] === 'a', r = k === 'a1' ? 's1' : k === 'a2' ? 's2' : k === 'l1' ? 'h1' : 'h2';
      if (q !== kind(b) && q !== 'k' && kind(b) !== 'k') {
        const pol = (j) => { const d = [j[k][1][0] - j[r][0], j[r][1] - j[k][1][1]]; return { a: Math.atan2(d[1], d[0]) * 180 / Math.PI, r: Math.hypot(d[0], d[1]) }; };
        const x = pol(ja), y = pol(jb), da = ((y.a - x.a + 540) % 360) - 180, w = arm ? late : t;
        p[k] = { a: x.a + da * w, r: lerp(x.r, y.r, w) };
      }
      else if (q !== kind(b)) p[k] = { k: mix(ja[k][0], jb[k][0], t), e: mix(ja[k][1], jb[k][1], t) };
      else if (q === 'k') p[k] = { k: mix(a.k, b.k, t), e: mix(a.e, b.e, t) };
      else if (q === 'p') { p[k] = mix(a, b, t); if (!arm && Math.hypot(a[0] - b[0], a[1] - b[1]) > 14) p[k][1] -= 9 * Math.sin(Math.PI * t); }
      else if (q === 'h') p[k] = { hip: mix(a.hip, b.hip, t) };
      else { const w = arm ? late : t; p[k] = { a: lerp(a.a, b.a, w), r: lerp(a.r, b.r, w) }; }
    }
    return joints(p, front);
  }

  const n1 = v => Math.round(v * 10) / 10;
  // Zwężana „kapsułka" między dwoma okręgami
  function cap(p, r1, q, r2, cls) {
    const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy);
    if (d <= Math.abs(r1 - r2) + .5) return `<circle class="${cls}" cx="${n1(p[0])}" cy="${n1(p[1])}" r="${Math.max(r1, r2)}"/>`;
    const b = Math.atan2(dy, dx), g = Math.acos((r1 - r2) / d);
    const P = (c, r, a) => `${n1(c[0] + r * Math.cos(a))} ${n1(c[1] + r * Math.sin(a))}`;
    return `<path class="${cls}" d="M${P(p, r1, b + g)}A${r1} ${r1} 0 1 1 ${P(p, r1, b - g)}L${P(q, r2, b - g)}A${r2} ${r2} 0 0 1 ${P(q, r2, b + g)}Z"/>`;
  }
  const strap = (pts, L0, add = 0) => { let d = 0; pts.forEach((p, i) => { if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); }); const w = n1(Math.max(2.4, Math.min(5, 4 * Math.sqrt(L0 / d))) + add), P = pts.map(p => p.map(n1).join(',')).join(' '); return `<polyline class="band" points="${P}" style="stroke:var(--d);stroke-width:${w + 1.8}"/><polyline class="band" points="${P}" style="stroke-width:${w}"/>`; };

  let wx = 999, ha = null;
  function hand([k, e], c, grip, f) {
    if (grip) return `<circle class="skin${c}" cx="${n1(e[0])}" cy="${n1(e[1])}" r="5"/>`;
    let g = Math.atan2(e[1] - k[1], e[0] - k[0]) * 180 / Math.PI;
    if (ha !== null) g = ha; else if (e[1] > 180) g = f > 0 ? 0 : 180; else if (e[0] > wx - 9) g = -90;
    return `<path class="skin${c}" transform="translate(${n1(e[0])} ${n1(e[1])}) rotate(${n1(g)})" d="M-2 -3.6C2 -4.4 6 -4.2 9 -2.6C11.4 -1.2 11.2 1.8 8.6 2.6C5 3.8 1 3.8 -2 3.6Z"/>`;
  }
  function arm(s, a, far, grip, f = 1) {
    const c = far ? ' far' : '';
    return cap(s, 6.6, a[0], 5, 'skin' + c) + cap(a[0], 5, a[1], 3.6, 'skin' + c) + hand(a, c, grip, f);
  }
  function leg(h, l, fa, far, front) {
    const c = far ? ' far' : '', [k, e] = l, cuff = mix(e, k, .17);
    const side = (k[0] - e[0]) * Math.sin(rad(fa)) + (k[1] - e[1]) * Math.cos(rad(fa)) > 0 ? -1 : 1;
    const foot = front ? cap(e, 3.8, at(e, fa, 7), 4.8, 'skin' + c) : `<path class="skin${c}" transform="translate(${n1(e[0])} ${n1(e[1])}) rotate(${n1(-fa)}) scale(1 ${side})" d="M-5.4 1C-5.8 4.6 -3.6 4.8 -1 4.8H13C16.6 4.8 16.6 1.6 13.4 .6L4.2 -3.6H-4Z"/>`;
    return cap(k, 5, e, 4, 'skin' + c) + foot + cap(h, front ? 10 : 11.5, l[0], 7.4, 'leg' + c) + cap(k, 7.4, cuff, 5, 'leg' + c);
  }
  const neck = j => cap(at(j.sh, j.t, -2), 5.2, at(j.sh, j.n, L.neck - 2), 4.8, 'skin far');
  function head(j, type, open) {
    const c = at(j.sh, j.n, L.neck + 3);
    const r = `translate(${n1(c[0])} ${n1(c[1])}) rotate(${n1(90 - j.n)})`;
    if (type === 'front') return `<g transform="${r}"><circle class="hair" cy="-15" r="6.5"/><circle class="hair" r="12.6" cy="-1"/><path class="skin" d="M-9.6 -1C-9 -7 -3 -7.5 1 -8.5C5 -7.6 9 -6 9.6 -1C10 6 5 11.6 0 11.6S-10 6 -9.6 -1Z"/>${open ? '<ellipse class="hair" cx="-3.4" cy="1.6" rx="1.1" ry="1.5"/><ellipse class="hair" cx="3.4" cy="1.6" rx="1.1" ry="1.5"/>' : '<path class="face" d="M-5 1.6q1.6 1.5 3.2 0M1.8 1.6q1.6 1.5 3.2 0"/>'}<path class="face" d="M-2.4 6.4q2.4 1.8 4.8 0"/></g>`;
    return `<g transform="${r} scale(${j.f} 1)"><circle class="hair" cx="-11" cy="-9" r="6.4"/><circle class="hair" cx="-1" cy="-1" r="12.4"/><path class="skin" d="M1 -9C7 -9 10.6 -5 10.8 -1L13 2.4L10.8 3.6C10.8 8 8 11 3 11C-1 11 -3 7 -2.6 3C-2 -2 1 -4 1 -9Z"/>${open ? '<ellipse class="hair" cx="7.4" cy="0" rx="1" ry="1.5"/>' : '<path class="face" d="M5.6 0q1.5 1.3 3 0"/>'}<path class="face" d="M6.6 6.4q1.6 .4 2.8 -.6"/></g>`;
  }
  function torso(j, front, br) {
    const g = d => `<g transform="translate(${j.hip.map(n1).join(' ')}) rotate(${n1(-j.t)}) scale(1 ${front ? 1 : j.f})">${d}</g>`, b = n1(br * .8);
    if (!front) return g(`<path class="leg" d="M0 -11.8C10 -12 16 -9.8 24 -8.6V9.4C16 10.6 8 11.6 0 11.8A11.8 11.8 0 0 1 0 -11.8Z"/><path class="top" d="M20 -9.6C30 -8.4 40 -12 50 -10.4C57.5 -8.4 59 2 54 7.4C47 ${13.4 + b} 38 ${12.6 + b} 32 ${10.2 + b}C27 9 23 9.4 20 10.4Q22.5 0 20 -9.6Z"/>${j.b ? `<ellipse class="top" cx="29" cy="4" rx="11" ry="${n1(6 + 8 * j.b)}"/>` : ''}`);
    return g(`<path class="skin" d="M66 -5.4C58 -5.6 56.5 -9 53.5 -15.5L44 -15V15L53.5 15.5C56.5 9 58 5.6 66 5.4Z"/><path class="leg" d="M-5 -17.6C4 -18.6 14 -12.6 25 -${11.6}V11.6C14 12.6 4 18.6 -5 17.6C-9 12 -11 5 -11 0S-9 -12 -5 -17.6Z"/><path class="top" d="M21 -12.4C28 -11.4 34 -${14.6 + b} 41 -${15 + b}C47 -13.6 52 -13 57 -11.6L57.6 -7C50 -6.6 47.6 -4 47.6 0S50 6.6 57.6 7L57 11.6C52 13 47 13.6 41 ${15 + b}C34 ${14.6 + b} 28 11.4 21 12.4Q19 0 21 -12.4Z"/>`);
  }

  const shade = j => { const X = [j.hip, j.sh, j.l1[1], j.l2[1], j.a1[1], j.a2[1]].filter(p => p[1] > 150).map(p => p[0]), a = Math.min(...X) - 9, b = Math.max(...X) + 13; return `<ellipse class="shade" cx="${n1((a + b) / 2)}" cy="192" rx="${n1((b - a) / 2)}" ry="3"/>`; };
  const props = {
    wall: x => `<rect class="prop" x="${x}" y="-20" width="${320 - x}" height="210"/><rect class="prop2" x="${x}" y="178" width="${320 - x}" height="12"/>`,
    backwall: () => `<rect class="prop" x="70" y="-20" width="180" height="210"/><rect class="prop2" x="70" y="178" width="180" height="12"/>`,
    door: x => `<rect class="prop" x="${x}" y="-20" width="18" height="210"/><circle class="prop2" cx="${x + 5}" cy="96" r="4"/>`,
    frame: x => `<rect class="prop" x="${x - 14}" y="-20" width="14" height="210"/>`,
    chair: x => `<path class="wood2" d="M${x + 31} 152h8V190h-8Z"/><path class="wood" d="M${x} 94a4 4 0 0 1 8 0V148H${x + 42}a4.5 4.5 0 0 1 0 9H${x + 8}V190H${x}Z"/>`,
    roll: x => `<ellipse class="soft1" cx="${x}" cy="180" rx="15" ry="10"/><ellipse class="soft2" cx="${x}" cy="180" rx="7" ry="4.6"/>`,
    cushion: x => `<rect class="soft1" x="${x - 34}" y="174" width="68" height="17" rx="8"/>`,
    pad: x => `<rect class="soft1" x="${x - 17}" y="184" width="34" height="7" rx="3.5"/>`,
    pillow: (x, w = 60, h = 14) => `<rect class="soft1" x="${x - w / 2}" y="${191 - h}" width="${w}" height="${h}" rx="${h / 2.2}"/>`
  };
  function bands(b, j) {
    if (!b) return '';
    const [k, x, y] = b;
    if (k === 'anchor') return strap([[x, y], j.a1[1]], 120) + strap([[x, y], j.a2[1]], 120);
    if (k === 'hands') return strap([j.a1[1], j.a2[1]], 70);
    if (k === 'knees') { const p = mix(j.l1[0], j.h1, .2), q = mix(j.l2[0], j.h2, .2), d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, e = 7 / d; return strap([mix(p, q, -e), mix(p, q, 1 + e)], 60, 2.6); }
    if (k === 'foot') return strap([j.a2[1], at(at(j.l2[1], j.f2 ?? 0, 7), (j.f2 ?? 0) - 90, 3)], 70);
    if (k === 'feet') return strap([j.a1[1], [j.l1[1][0], 189]], 120) + strap([j.a2[1], [j.l2[1][0], 189]], 120);
    if (k === 'back') return strap([j.a2[1], at(at(j.hip, j.t, 38), j.t - 90, 9), at(at(j.hip, j.t, 38), j.t + 90, 11.5)], 60);
    return '';
  }

  // Kadr ruchu w chwili t (sekundy)
  function svg(ex, t) {
    const A = ex.anim, front = A.view === 'front', K = A.k, amp = A.breath ?? 1.1;
    const total = K.reduce((s, k) => s + k[1] + k[2], 0);
    let u = ((t % total) + total) % total, j;
    const br = Math.sin(2 * Math.PI * Math.max(1, Math.round(total / 4)) * u / total) * amp;
    for (let i = 0; i < K.length; i++) {
      const [p, hold, mv] = K[i], nx = K[(i + 1) % K.length][0];
      if (u < hold) { j = blend(p, p, 0, front, br); break; }
      u -= hold;
      if (u < mv) { j = blend(p, nx, u / mv, front, br); break; }
      u -= mv;
    }
    j = j || blend(K[0][0], K[0][0], 0, front, br);
    const f1 = j.f1 ?? 0, f2 = j.f2 ?? 0, hd = head(j, A.head || (front ? 'front' : 'side'), /sila|rozg/.test(ex.type) && ex.id !== 'breath' && (t + 2) % 4.3 > .13);
    ha = A.hand ?? null; wx = ((A.props || []).find(p => p[0] === 'wall') || [0, 999])[1];
    const gr = A.band && A.band[0] !== 'knees', top = A.band && /foot|back/.test(A.band[0]), bd0 = top ? bands(A.band, j) : '';
    const parts = front
      ? leg(j.h1, j.l1, f1, 0, 1) + leg(j.h2, j.l2, f2, 0, 1) + neck(j) + torso(j, 1, br) + hd + arm(j.s1, j.a1, 0, gr) + arm(j.s2, j.a2, 0, gr)
      : arm(j.s1, j.a1, 1, gr, j.f) + leg(j.h1, j.l1, f1, 1) + neck(j) + torso(j, 0, br) + (A.under ? arm(j.s2, j.a2, 0, gr, j.f) + leg(j.h2, j.l2, f2) : leg(j.h2, j.l2, f2) + bd0 + arm(j.s2, j.a2, 0, gr, j.f)) + hd;
    const soft = /pad|pillow|cushion|roll|chair/, pr = f => (A.props || []).filter(p => soft.test(p[0]) === f).map(([k, ...a]) => props[k](...a)).join(''), back = pr(false), bd = A.band && /foot|back/.test(A.band[0]) ? '' : bands(A.band, j);
    return back + (A.nomat ? '' : `<path class="mat" d="M22 190H298L312 201H8Z"/><path class="mat2" d="M8 201H312V205H8Z"/>`) + shade(j) + pr(true) + (A.bandBack ? bd + parts : parts + bd);
  }
  // Chwila, w której widać pozę końcową (do miniatur)
  const key = ex => { const K = ex.anim.k, i = Math.min(ex.anim.key ?? 1, K.length - 1); let t = 0; for (let q = 0; q < i; q++) t += K[q][1] + K[q][2]; return t + .01; };
  const box = ex => {
    const A = ex.anim, front = A.view === 'front', P = A.k.flatMap(([p]) => { const j = joints(p, front); return [at(j.sh, j.n, 40), j.hip, ...[j.a1, j.a2, j.l1, j.l2].flat()]; });
    if (A.band && A.band[0] === 'anchor') P.push([A.band[1], A.band[2] + 20]);
    const X = P.map(p => p[0]), Y = P.map(p => p[1]), a = Math.min(...X) - 22, b = Math.max(...X) + 22, top = Math.min(...Y) - 20;
    const w = Math.min(320, Math.max(200, b - a, (212 - top) * 320 / 230)), h = w * 230 / 320;
    return [n1(Math.max(0, Math.min(320 - w, (a + b - w) / 2))), n1(Math.max(-20, Math.min(top, 190 - h * .8))), n1(w), n1(h)].join(' ');
  };
  return { svg, key, box };
})();
if (typeof module !== 'undefined') module.exports = Fig;
