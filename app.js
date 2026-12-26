// Mata: widoki, trening krok po kroku i zapis postępów w przeglądarce (localStorage).
{
  const $ = s => document.querySelector(s), app = $('#app'), KEY = 'mata.v1', RUN = 'mata.run';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const DN = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'], DL = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
  const pad = n => String(n).padStart(2, '0');
  const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const wd = d => (d.getDay() + 6) % 7, add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const mon = d => add(d, -wd(d));
  const pl = (n, a, b, c) => `${n} ${n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c}`;
  const I = (p, f) => `<svg viewBox="0 0 24 24" fill="${f ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = {
    play: I('<path d="M7 4.5v15l12-7.5z"/>', 1), pause: I('<path d="M8 5v14M16 5v14" stroke-width="4"/>'), x: I('<path d="M6 6l12 12M18 6L6 18"/>'), check: I('<path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="3"/>'),
    prev: I('<path d="M15 5l-7 7 7 7"/>'), next: I('<path d="M9 5l7 7-7 7"/>'), snd: I('<path d="M4 9.5v5h4l5 4v-13l-5 4zM16.5 9a4 4 0 010 6"/>'), mute: I('<path d="M4 9.5v5h4l5 4v-13l-5 4zM17 9.5l4 5M21 9.5l-4 5"/>'),
    day: I('<path d="M4 11l8-7 8 7v9H4z"/>'), plan: I('<path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4"/>'), ex: I('<path d="M3 12h18M6 7v10M18 7v10"/>'), tv: I('<path d="M3 5h18v12H3zM8 21h8"/>'), up: I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'), gear: I('<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>')
  };

  // ---------- stan ----------
  const blank = () => ({ v: 1, name: '', plan: 'p1', week: [...PLANS[0].w], sound: true, voice: false, rest: 45, hold: 1, mine: [], prog: {}, swap: {}, log: [], backup: null });
  const clean = o => {
    const b = blank(); if (!o || typeof o !== 'object') return b;
    const s = { ...b, ...o };
    if (!Array.isArray(s.week) || s.week.length !== 7) s.week = b.week;
    s.week = s.week.map(x => SES.some(q => q.id === x) || x === 'my' ? x : null);
    s.log = Array.isArray(s.log) ? s.log.filter(l => l && /^\d{4}-\d\d-\d\d$/.test(l.d)).map(l => ({ ...l, type: TYPES[l.type] ? l.type : 'sila', min: Math.max(0, +l.min || 0), ex: l.ex && typeof l.ex === 'object' ? l.ex : {} })) : [];
    s.mine = Array.isArray(s.mine) ? s.mine.filter(x => EXM[x]) : [];
    for (const k of ['prog', 'swap']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
    s.rest = +s.rest || 45; s.hold = +s.hold || 1; s.name = String(s.name || '').slice(0, 24);
    return s;
  };
  let S, saveOk = true;
  try { S = clean(JSON.parse(localStorage.getItem(KEY))); } catch { S = blank(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { if (saveOk) toast('Przeglądarka nie pozwala zapisać postępów. Wyłącz tryb prywatny.'); saveOk = false; } };
  try { navigator.storage?.persist?.(); } catch {}

  let tt; function toast(msg, act, fn) {
    const t = $('#toast'); t.textContent = ''; const s = document.createElement('span'); s.textContent = msg; t.append(s);
    if (act) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { t.textContent = ''; fn(); }; t.append(b); }
    clearTimeout(tt); tt = setTimeout(() => t.textContent = '', 6000);
  }

  // ---------- ćwiczenia i sesje ----------
  const real = id => { let n = 0; while (S.swap[id] && EXM[S.swap[id]] && n++ < 5) id = S.swap[id]; return id; };
  const target = e => { const t = S.prog[e.id]?.t ?? e.base; return e.mode === 'time' && (e.type === 'joga' || e.type === 'roz') ? Math.max(10, Math.round(t * S.hold / 5) * 5) : t; };
  const paused = id => !!S.prog[id]?.off;
  const mySes = () => S.mine.length ? { id: 'my', n: 'Mój zestaw', type: EXM[S.mine[0]].type === 'rozg' ? 'sila' : EXM[S.mine[0]].type, d: pl(S.mine.length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń'), mine: S.mine } : null;
  const ses = id => id === 'my' ? mySes() : id?.startsWith?.('x-') ? { id, n: EXM[id.slice(2)].n, type: EXM[id.slice(2)].type === 'rozg' ? 'sila' : EXM[id.slice(2)].type, d: '', mine: [id.slice(2)] } : SES.find(s => s.id === id) || null;
  const items = s => { // [id ćwiczenia, liczba serii]
    const out = [], put = (l, n) => (l || []).forEach(x => { const r = real(x); if (!paused(r)) out.push([r, n]); });
    if (s.mine) s.mine.forEach(x => put([x], EXM[real(x)].type === 'sila' ? 3 : 1));
    else { put(s.warm, 1); put(s.main, s.sets || (S.log.filter(l => l.type === 'sila').length < 6 ? 2 : 3)); put(s.cool, 1); put(s.flow, 1); }
    return out;
  };
  const steps = s => items(s).flatMap(([id, n]) => { const e = EXM[id], o = []; for (let q = 1; q <= n; q++) for (let k = 0; k < (e.sides ? 2 : 1); k++) o.push({ id, set: q, of: n, side: e.sides ? k : -1, t: target(e) }); return o; });
  const mins = s => Math.max(1, Math.round(steps(s).reduce((a, x) => { const e = EXM[x.id]; return a + (e.mode === 'time' ? x.t + 6 : x.t * 3.6 + 4) + (e.type === 'sila' && x.side !== 0 ? S.rest : 0); }, 0) / 60));
  const amount = (e, t = target(e)) => (e.mode === 'time' ? `${t} s` : `${t} powt.`) + (e.sides ? ' na stronę' : '');

  // ---------- animacja ----------
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  for (const e of EX) e.anim = POZY[e.id];
  const fig = (e, live, flip) => no3d ? (live ? '<p class="nofig">Ta przeglądarka nie pokaże animacji. Ruch jest rozpisany w opisie ćwiczenia i na filmie.</p>' : '') : `<canvas class="fig" role="img" aria-label="${esc(e.n)}" data-ex="${e.id}" ${live ? 'data-live' : ''} ${flip ? 'data-flip' : ''}></canvas>`;
  let t0 = performance.now(), last = 0, force = false, halt = false, haltAt = 0, no3d = false, ready3d = false, scale = 1, slow = 0;
  const pause = on => { if (on && !halt) haltAt = performance.now(); if (!on && halt) t0 += performance.now() - haltAt; halt = on; };
  function paint(c, now) { // rysuje postać na płótnie w jego rzeczywistym rozmiarze
    const live = 'live' in c.dataset, e = EXM[c.dataset.ex], k = Math.max(live ? 1.5 : 2, Math.min(2, devicePixelRatio || 1)) * (live ? scale : 1), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!ready3d || !w || !h) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    Fig3.draw(c, e, live && (!still.matches || force) ? Math.max(0, (halt ? haltAt : now) - t0) / 1000 + (P ? 0 : Fig3.key(e)) : Fig3.key(e), 'flip' in c.dataset);
  }
  const seen = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { seen.unobserve(x.target); queue.push(x.target); } }), { rootMargin: '400px' });
  const size = new ResizeObserver(l => l.forEach(x => { const c = x.target; if (!c.isConnected) return size.unobserve(c); if ('live' in c.dataset) paint(c, performance.now()); else if (c.width !== 300 || c.dataset.ok) queue.push(c); }));
  const queue = [], adopt = c => { if (c.dataset.on) return; c.dataset.on = 1; size.observe(c); 'live' in c.dataset ? paint(c, performance.now()) : seen.observe(c); };
  new MutationObserver(() => document.querySelectorAll('canvas.fig:not([data-on])').forEach(adopt)).observe(document.body, { childList: true, subtree: true });
  (function loop(now) {
    requestAnimationFrame(loop); if (!ready3d) return;
    for (let n = 0; queue.length && n < 3; n++) { const c = queue.shift(); if (c.isConnected) { c.dataset.ok = 1; paint(c, now); } else n--; }
    const dt = now - last; if (dt < 14 || halt || (still.matches && !force)) return; last = now; let any = false;
    document.querySelectorAll('canvas[data-live]').forEach(c => { const r = c.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) { any = true; paint(c, now); } });
    if (any && dt < 200) { slow = Math.max(0, slow + (dt > 27 ? 1 : -.5)); if (slow > 40 && scale > .5) { scale -= .25; slow = 0; } } // słabszy sprzęt: mniej pikseli zamiast klatkowania
  })(t0);
  const redraw = () => document.querySelectorAll('canvas.fig').forEach(c => 'live' in c.dataset ? paint(c, performance.now()) : c.dataset.ok && queue.push(c));
  Fig3.onRestore(redraw);
  Fig3.load().then(ok => { if (ok) { ready3d = true; redraw(); } else { no3d = true; if (P) draw(); else render(true); } });

  // ---------- nawigacja ----------
  const NAV = [['dzis', 'Dziś', 'day'], ['plany', 'Plany', 'plan'], ['cwiczenia', 'Ćwiczenia', 'ex'], ['tv', 'Na TV', 'tv'], ['postepy', 'Postępy', 'up']];
  const F = { type: '', part: '', gear: '', q: '', vid: '', cal: 0, exs: '' };
  function route() {
    let h = decodeURIComponent(location.hash.slice(1));
    if (/^imie-\p{L}{2,20}$/u.test(h)) { S.name = h.slice(5); save(); history.replaceState(null, '', '#dzis'); h = 'dzis'; }
    return h || 'dzis';
  }
  function render(keep) {
    const h = route(), y = scrollY, [k, id] = [h.split('-')[0], h.split('-').slice(1).join('-')];
    const cur = k === 'c' ? 'cwiczenia' : k === 's' ? 'plany' : k === 'ustawienia' ? 'postepy' : k;
    $('#nav').innerHTML = '<b>Mata</b>' + NAV.map(([a, n, i]) => `<a href="#${a}" ${a === cur ? 'aria-current="page"' : ''}>${IC[i]}<span>${n}</span></a>`).join('');
    const V = { dzis: today, plany: plans, cwiczenia: lib, tv, postepy: prog, ustawienia: setup, c: () => detail(id), s: () => session(id) };
    app.innerHTML = (V[k] || today)(); scrollTo(0, keep ? y : 0); if (!keep) { t0 = performance.now(); force = false; }
    const f = SES.find(s => s.id === S.week[wd(new Date())]);
    $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue(k === 'dzis' ? '--' + (f?.type || 'joga') : '--sila').trim() || '#ffcf33';
  }
  addEventListener('hashchange', () => { render(); app.focus({ preventScroll: true }); });

  // ---------- widoki ----------
  const lead = s => EXM[real((s.main || s.flow || s.mine)[s.type === 'joga' && s.flow ? Math.min(4, s.flow.length - 1) : s.flow ? 1 : 0])];
  const doneOn = d => S.log.filter(l => l.d === d);
  const weekDone = m => { const a = ds(m), b = ds(add(m, 6)); return S.log.filter(l => l.d >= a && l.d <= b); };
  const sesRow = s => `<li><a class="item t-${s.type}" href="#s-${s.id}" style="text-decoration:none"><span class="field">${fig(lead(s))}</span><span><strong>${esc(s.n)}</strong><small>${mins(s)} min. ${esc(s.d)}</small></span>${IC.next}</a></li>`;

  function today() {
    const now = new Date(), i = wd(now), td = ds(now), s = ses(S.week[i]), did = doneOn(td), m = mon(now), run = load();
    let nx = null, nd = 0; for (let q = 1; q < 8 && !nx; q++) { nx = ses(S.week[(i + q) % 7]); nd = q; }
    const hi = S.name ? `Cześć, ${esc(S.name)}` : 'Cześć';
    const ty = run ? ses(run.sid)?.type || 'sila' : s?.type || 'joga', e = s && !did.length ? lead(s) : EXM[did.length ? 'legswall' : 'sit'];
    const head = run && ses(run.sid) ? `<p class="meta">Masz niedokończony trening</p><h1>${esc(ses(run.sid).n)}</h1><div class="row"><button class="btn big" data-a="resume">${IC.play}Wróć do treningu</button><button class="btn alt" data-a="drop">Porzuć</button></div>`
      : did.length ? `<p class="meta">${hi}. Na dziś zrobione</p><h1>${esc(did[did.length - 1].n)}</h1><p>${nx ? `Następny w planie: ${esc(nx.n)}, ${nd === 1 ? 'jutro' : DL[(i + nd) % 7].toLowerCase()}.` : 'Odpocznij.'}</p><a class="btn alt" href="#postepy">Zobacz postępy</a>`
      : s ? `<p class="meta">${hi}. Dziś w planie</p><h1>${esc(s.n)}</h1><p>${esc(s.d)}. Około ${mins(s)} minut, ${pl(items(s).length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}.</p><div class="row"><button class="btn big" data-a="start" data-id="${s.id}">${IC.play}Zacznij</button><a class="btn alt" href="#s-${s.id}">Zobacz ćwiczenia</a></div>`
      : `<p class="meta">${hi}. Dziś odpoczynek</p><h1>Dzień wolny</h1><p>Jeśli masz ochotę, zrób spokojną sesję na podłodze.</p><a class="btn" href="#s-J3">Wieczorne wyciszenie</a>`;
    const alt = SES.filter(x => x.id !== S.week[i]).sort((a, b) => (last1(a.id) || '').localeCompare(last1(b.id) || '')).filter((x, q, l) => l.findIndex(z => z.type === x.type) === q);
    return `<section class="hero field t-${ty}"><div class="wrap">${fig(run && ses(run.sid) ? lead(ses(run.sid)) : e, 1)}<div class="txt">${head}</div></div></section>
    <div class="wrap"><section class="sec"><h2>Ten tydzień</h2><div class="week">${DN.map((d, q) => {
      const D = ds(add(m, q)), dn = doneOn(D), p = ses(S.week[q]), c = dn.length ? 't-' + dn[0].type : p ? 't-' + p.type : 'rest';
      return `<${p ? `a href="#s-${p.id}" style="text-decoration:none"` : 'div'} class="day ${c} ${D === td ? 'now' : ''}" aria-label="${DL[q]}: ${dn.length ? 'zrobione' : p ? esc(p.n) : 'wolne'}">${d}<i>${dn.length ? IC.check : ''}</i></${p ? 'a' : 'div'}>`; }).join('')}</div>
      <p class="soft" style="margin-top:12px">Zrobione: ${weekDone(m).length} z ${S.week.filter(Boolean).length} zaplanowanych. <a href="#plany">Zmień plan</a></p>${LEG}</section>
      <section class="sec"><h2>Masz ochotę na coś innego?</h2><ul class="list grid w">${alt.map(sesRow).join('')}<li><a class="item t-rozg" href="#tv" style="text-decoration:none"><span class="field" style="place-items:center;padding:20px">${IC.tv.replace('<svg', '<svg width="34"')}</span><span><strong>Film na telewizor</strong><small>Całe treningi z YouTube, od 8 do 31 minut</small></span>${IC.next}</a></li></ul></section></div>`;
  }
  const LEG = `<div class="row leg">${['sila', 'joga', 'roz'].map(t => `<span class="tag t-${t}">${TYPES[t].n}</span>`).join('')}</div>`;
  const last1 = id => S.log.filter(l => l.s === id).map(l => l.d).pop();

  function plans() {
    const my = mySes(), eq = p => p.w.every((x, i) => x === S.week[i]);
    const opt = v => `<option value="">Wolne</option>` + ['sila', 'joga', 'roz'].map(t => `<optgroup label="${TYPES[t].n}">${SES.filter(s => s.type === t).map(s => `<option value="${s.id}" ${s.id === v ? 'selected' : ''}>${s.n}</option>`).join('')}</optgroup>`).join('') + (my ? `<option value="my" ${v === 'my' ? 'selected' : ''}>Mój zestaw</option>` : '');
    return `<div class="wrap"><section class="sec"><h1>Plany</h1><p style="margin-top:10px">Wybierz gotowy tydzień albo ułóż swój.</p></section>
    <div class="plans">${PLANS.map(p => `<article class="plan ${eq(p) ? 'on' : ''}"><div><h3>${p.n}</h3><p class="soft">${p.d}</p></div><div class="week">${p.w.map((x, i) => { const s = ses(x); return `<div class="day ${s ? 't-' + s.type : 'rest'}" style="background:var(--bg);min-height:64px" title="${s ? esc(s.n) : 'Wolne'}">${DN[i]}<i></i></div>`; }).join('')}</div>${eq(p) ? `<p class="meta mine">${IC.check}To Twój plan</p>` : `<button class="btn alt" data-a="plan" data-id="${p.id}">Wybierz ten plan</button>`}</article>`).join('')}</div>
    <div class="cols"><section class="sec"><h2>Mój tydzień</h2><div class="planedit">${DL.map((d, i) => `<label for="wd${i}">${d}<select id="wd${i}" data-wd="${i}">${opt(S.week[i])}</select></label>`).join('')}</div></section>
    <section class="sec"><h2>Mój zestaw</h2>${my ? `<ul class="list">${S.mine.map((x, i) => `<li class="item t-${EXM[x].type}"><span class="field">${fig(EXM[x])}</span><span><strong>${EXM[x].n}</strong><small>${amount(EXM[x])}</small></span><button class="ib" data-a="unmine" data-id="${x}" aria-label="Usuń ${esc(EXM[x].n)}">${IC.x}</button></li>`).join('')}</ul><div class="row" style="margin-top:14px"><button class="btn" data-a="start" data-id="my">${IC.play}Zacznij, około ${mins(my)} min</button></div>` : `<p class="soft">Złóż własny trening z pojedynczych ćwiczeń. Przy każdym znajdziesz przycisk „Do mojego zestawu”.</p><p style="margin-top:12px"><a class="btn alt" href="#cwiczenia">Przejdź do ćwiczeń</a></p>`}</section></div>
    ${['sila', 'joga', 'roz'].map(t => `<section class="sec"><h2>${TYPES[t].n}</h2><ul class="list grid w">${SES.filter(s => s.type === t).map(sesRow).join('')}</ul></section>`).join('')}</div>`;
  }

  function session(id) {
    const s = ses(id); if (!s) return plans();
    const skipped = [...(s.warm || []), ...(s.main || []), ...(s.cool || []), ...(s.flow || [])].map(real).filter(paused);
    const grp = s.main ? [['Rozgrzewka', s.warm], ['Trening', s.main], ['Na koniec', s.cool]] : [['Kolejność', s.flow || s.mine]], n = Object.fromEntries(items(s));
    return `<section class="hero field t-${s.type}"><div class="wrap">${fig(lead(s), 1)}<div class="txt"><p class="meta">${TYPES[s.type].n}, około ${mins(s)} min</p><h1>${esc(s.n)}</h1><p>${esc(s.d)}.</p><button class="btn big" data-a="start" data-id="${s.id}">${IC.play}Zacznij</button></div></div></section>
    <div class="wrap">${grp.filter(g => g[1]?.length).map(([h, l]) => `<section class="sec"><h2>${h}</h2><ul class="list grid w">${l.map(real).filter(x => !paused(x)).map(x => { const e = EXM[x]; return `<li><a class="item t-${e.type}" href="#c-${x}" style="text-decoration:none"><span class="field">${fig(e)}</span><span><strong>${e.n}</strong><small>${n[x] > 1 ? n[x] + ' × ' : ''}${amount(e)}${e.gear ? ', guma' : ''}</small></span>${IC.next}</a></li>`; }).join('')}</ul></section>`).join('')}
    ${skipped.length ? `<p class="soft">Wstrzymane, więc pomijane: ${[...new Set(skipped)].map(x => `<a href="#c-${x}">${EXM[x].n}</a>`).join(', ')}.</p>` : ''}</div>`;
  }

  const match = e => (!F.type || e.type === F.type) && (!F.part || e.parts.includes(F.part)) && (!F.gear || (F.gear === 'g') === !!e.gear) && (!F.q || (e.n + ' ' + e.parts.join(' ')).toLowerCase().includes(F.q.toLowerCase()));
  const cards = () => { const l = EX.filter(match); return l.length ? l.map(e => `<a class="card t-${e.type}" href="#c-${e.id}"><span class="field">${e.gear ? '<span class="gear">z gumą</span>' : ''}${fig(e)}</span><span class="b"><strong>${e.n}</strong><small>${e.parts.join(', ')}</small></span></a>`).join('') : '<p class="soft">Nic nie pasuje. Zmień filtry albo wpisz inną nazwę.</p>'; };
  const chip = (k, v, n) => `<button class="chip" data-a="f" data-k="${k}" data-v="${v}" aria-pressed="${F[k] === v}">${n}</button>`;
  function lib() {
    return `<div class="wrap"><section class="sec" style="padding-bottom:14px"><h1>Ćwiczenia</h1></section><div style="display:grid;gap:10px;margin-bottom:18px"><input type="search" id="q" placeholder="Szukaj, np. pośladki" aria-label="Szukaj ćwiczenia" value="${esc(F.q)}">
    <div class="chips" role="group" aria-label="Rodzaj">${chip('type', '', 'Wszystkie')}${Object.entries(TYPES).map(([k, t]) => chip('type', k, t.n)).join('')}</div><div class="chips" role="group" aria-label="Część ciała i sprzęt">${chip('part', '', 'Każda część ciała')}${PARTS.map(p => chip('part', p, p[0].toUpperCase() + p.slice(1))).join('')}${chip('gear', 'm', 'Bez gumy')}${chip('gear', 'g', 'Z gumą')}</div></div><div class="grid" id="cards">${cards()}</div></div>`;
  }

  function detail(id) {
    const e = EXM[id]; if (!e) return lib();
    const p = S.prog[id] || {}, from = Object.keys(S.swap).find(k => S.swap[k] === id), inMy = S.mine.includes(id), n = S.log.filter(l => l.ex[id]).length;
    return `<div class="t-${e.type}"><section class="field"><div class="wrap" style="padding-top:calc(10px + env(safe-area-inset-top))"><button class="btn alt" data-a="back">${IC.prev}Wróć</button><div class="big1">${fig(e, 1)}</div></div></section>
    <div class="wrap"><section class="sec"><p class="meta soft">${TYPES[e.type].n}: ${e.parts.join(', ')}. ${e.gear ? 'Potrzebna guma' : 'Wystarczy mata'}</p><h1 style="margin:6px 0 16px">${e.n}</h1>
    <div class="row go"><button class="btn big" data-a="start" data-id="x-${id}">${IC.play}Zrób teraz</button><a class="btn alt big" href="https://www.youtube.com/watch?v=${e.yt}" target="_blank" rel="noopener">${IC.tv}Film na YouTube</a><button class="lnk" data-a="${inMy ? 'unmine' : 'mine'}" data-id="${id}">${inMy ? 'Usuń z mojego zestawu' : 'Do mojego zestawu'}</button>${still.matches && !force ? '<button class="lnk" data-a="move">Odtwórz ruch</button>' : ''}</div></section>
    <div class="dgrid"><section><h2 style="margin-bottom:12px">Jak to zrobić</h2><ol class="steps">${e.how.map(x => `<li>${x}</li>`).join('')}</ol></section>
    <dl class="dl"><div><dt>Pamiętaj</dt><dd>${e.cue}</dd></div><div><dt>Częsty błąd</dt><dd>${e.err}</dd></div>${e.easy ? `<div><dt>Łatwiej</dt><dd>${e.easy}</dd></div>` : ''}${e.hard ? `<div><dt>Trudniej</dt><dd>${e.hard}${e.next ? ` <a href="#c-${e.next}">Zobacz: ${EXM[e.next].n}</a>` : ''}</dd></div>` : ''}<div><dt>Twój cel</dt><dd>${e.mode === 'time' ? pl(target(e), 'sekunda', 'sekundy', 'sekund') : pl(target(e), 'powtórzenie', 'powtórzenia', 'powtórzeń')}${e.sides ? ' na stronę' : ''}${e.type === 'sila' ? ' w serii' : ''}${n ? `. Zrobione w ${pl(n, 'treningu', 'treningach', 'treningach')}` : ''}</dd></div></dl></div>
    <section class="sec row">${p.hard ? `<button class="lnk" data-a="soft" data-id="${id}">Wróć do podstawowego wariantu</button>` : ''}${from ? `<button class="lnk" data-a="unswap" data-id="${from}">Wróć do łatwiejszego: ${EXM[from].n}</button>` : ''}<button class="lnk" data-a="off" data-id="${id}">${p.off ? 'Przywróć do treningów' : 'Pomijaj w treningach'}</button></section></div></div>`;
  }

  function tv() {
    const f = v => !F.vid || (F.vid === 'pl' ? v.pl : F.vid === 'back' ? v.back : v.k === F.vid), seen = y => S.log.filter(l => l.y === y).length;
    return `<div class="wrap"><section class="sec" style="padding-bottom:14px"><h1>Na telewizor</h1><p style="margin-top:10px">Otwórz film w aplikacji YouTube i dotknij ikony przesyłania na ekran. Telefon i telewizor muszą być w tej samej sieci Wi-Fi.</p></section>
    <div class="chips" style="margin-bottom:16px">${chip('vid', '', 'Wszystkie')}${chip('vid', 'pl', 'Po polsku')}${chip('vid', 'joga', 'Joga')}${chip('vid', 'roz', 'Rozciąganie')}${chip('vid', 'sila', 'Siła')}${chip('vid', 'back', 'Łagodne dla pleców')}</div>
    <div class="grid w">${VID.filter(f).map(v => `<article class="card vid t-${v.k}"><a href="https://www.youtube.com/watch?v=${v.y}" target="_blank" rel="noopener"><img src="https://i.ytimg.com/vi/${v.y}/mqdefault.jpg" alt="" loading="lazy" width="320" height="180"><i class="pl">${IC.play}</i><span class="b"><span class="tag">${TYPES[v.k].n}, ${v.m} min</span><strong lang="${v.pl ? 'pl' : 'en'}">${esc(v.t)}</strong><small>${esc(v.c)}${v.pl ? '' : ', po angielsku'}</small></span></a><div class="row sp"><button class="btn alt" data-a="seen" data-id="${v.y}">${IC.check}Zrobione</button>${seen(v.y) ? `<small>${pl(seen(v.y), 'raz', 'razy', 'razy')}</small>` : ''}</div></article>`).join('')}</div>
    <section class="sec cols"><div class="note"><h3>Ta apka na dużym ekranie</h3><p>W Chrome otwórz menu, wybierz „Przesyłaj, zapisz i udostępnij”, potem „Przesyłaj”. Trening sam ułoży się poziomo, z dużym zegarem.</p></div><div class="note"><h3>Guma w drzwiach</h3><p>Zaczepiaj ją w zamkniętych drzwiach, od strony, w którą się nie otwierają, i sprawdź chwyt przed ćwiczeniem.</p><a href="https://www.youtube.com/watch?v=fXncsqemFcQ" target="_blank" rel="noopener">Film: jak bezpiecznie zaczepić gumę</a></div></section></div>`;
  }

  function streak() { // tygodnie z co najmniej 2 treningami; bieżący liczy się, gdy już spełniony
    let m = mon(new Date()), n = 0; if (weekDone(m).length >= 2) n++; m = add(m, -7);
    while (weekDone(m).length >= 2) { n++; m = add(m, -7); } return n;
  }
  const needBk = () => S.log.length >= 10 && (!S.backup || S.log.filter(l => l.d > S.backup).length >= 10);
  function prog() {
    const now = new Date(), M = new Date(now.getFullYear(), now.getMonth() + F.cal, 1), len = new Date(M.getFullYear(), M.getMonth() + 1, 0).getDate(), from = ds(add(now, -6)), cnt = {};
    S.log.filter(l => l.d >= from).forEach(l => Object.entries(l.ex).forEach(([x, r]) => EXM[x]?.parts.forEach(p => cnt[p] = (cnt[p] || 0) + r.length)));
    const mx = Math.max(1, ...Object.values(cnt)), used = EX.filter(e => e.type === 'sila' && S.log.some(l => l.ex[e.id])), cur = used.find(e => e.id === F.exs) || used[0];
    const ser = cur ? S.log.filter(l => l.ex[cur.id]).slice(-10).map(l => [l.d, Math.max(...l.ex[cur.id])]) : [], top = Math.max(1, ...ser.map(x => x[1])), tot = S.log.reduce((a, l) => a + l.min, 0);
    return `<div class="wrap"><section class="sec row sp"><h1>Postępy</h1><a class="btn alt" href="#ustawienia">${IC.gear}Ustawienia</a></section>
    ${S.log.length ? '' : `<div class="note"><h3>Tu pojawią się Twoje treningi</h3><p>Po pierwszym zobaczysz kalendarz, serie na każdą część ciała i wyniki w ćwiczeniach.</p><a class="btn" style="justify-self:start" href="#dzis">Zacznij pierwszy trening</a></div>`}
    <section class="sec nums"><div><b>${S.log.length}</b>${pl(S.log.length, 'trening', 'treningi', 'treningów').replace(/^\d+ /, '')} łącznie</div><div><b>${weekDone(mon(now)).length}</b>w tym tygodniu</div><div><b>${streak()}</b>${pl(streak(), 'tydzień', 'tygodnie', 'tygodni').replace(/^\d+ /, '')} z rzędu<br><small class="soft">co najmniej 2 treningi</small></div><div><b>${tot}</b>${pl(tot, 'minuta', 'minuty', 'minut').replace(/^\d+ /, '')} ruchu</div></section>
    <div class="cols"><section><div class="row sp" style="max-width:460px"><h2>${M.toLocaleDateString('pl', { month: 'long', year: 'numeric' })}</h2><span><button class="ib" data-a="cal" data-v="-1" aria-label="Poprzedni miesiąc">${IC.prev}</button><button class="ib" data-a="cal" data-v="1" aria-label="Następny miesiąc" ${F.cal >= 0 ? 'disabled style="opacity:.3"' : ''}>${IC.next}</button></span></div>
      <div class="cal">${DN.map(d => `<span class="h">${d}</span>`).join('')}${'<span></span>'.repeat(wd(M))}${Array.from({ length: len }, (_, i) => { const D = ds(new Date(M.getFullYear(), M.getMonth(), i + 1)), l = doneOn(D); return `<span class="${l.length ? 'f t-' + l[l.length - 1].type : ''} ${D === ds(now) ? 'now' : ''}" ${l.length ? `title="${esc(l.map(x => x.n).join(', '))}"` : ''}>${i + 1}</span>`; }).join('')}</div>
      ${LEG}</section>
    <section><h2 style="margin-bottom:12px">Części ciała, ostatnie 7 dni</h2><div class="bars">${PARTS.map(p => `<div class="bar"><span>${p}</span><div><i style="width:${(cnt[p] || 0) / mx * 100}%"></i></div><b>${cnt[p] || 0}</b></div>`).join('')}</div><p class="soft" style="margin-top:10px">Liczba serii i pozycji.</p></section></div>
    ${needBk() ? '<div class="note" style="margin-top:28px"><h3>Zrób kopię postępów</h3><p>Masz już sporo treningów, a są zapisane tylko w tej przeglądarce.</p><button class="btn" style="justify-self:start" data-a="exp">Zapisz kopię</button></div>' : ''}<div class="cols">${cur ? `<section class="sec"><h2>Najlepsza seria</h2><div style="max-width:460px;margin-bottom:16px"><select id="exs" aria-label="Ćwiczenie">${used.map(e => `<option value="${e.id}" ${e === cur ? 'selected' : ''}>${e.n}</option>`).join('')}</select></div><div class="spark">${ser.map(([d, v]) => `<div>${v}<i style="height:${v / top * 96}px"></i><small class="soft">${pd(d).getDate()}.${pad(pd(d).getMonth() + 1)}</small></div>`).join('')}</div><p class="soft" style="margin-top:8px">${cur.mode === 'time' ? 'Sekundy' : 'Powtórzenia'} w kolejnych treningach.</p></section>` : ''}
    ${S.log.length ? `<section class="sec"><h2>Historia</h2><ul class="list hist">${S.log.map((l, i) => [l, i]).reverse().slice(0, F.all ? 1e4 : 12).map(([l, i]) => `<li class="t-${esc(l.type)}"><i></i><span><strong>${esc(l.n)}</strong><small>${pd(l.d).toLocaleDateString('pl', { weekday: 'long', day: 'numeric', month: 'long' })}, ${l.min} min${l.note ? '. ' + esc(l.note) : ''}</small></span><button class="ib" data-a="del" data-id="${i}" aria-label="Usuń wpis ${esc(l.n)}">${IC.x}</button></li>`).join('')}</ul>${S.log.length > 12 && !F.all ? '<button class="lnk" data-a="all">Pokaż wszystkie</button>' : ''}</section>` : ''}</div></div>`;
  }

  const sel = (k, o) => `<select id="set-${k}" data-set="${k}">${o.map(([v, n]) => `<option value="${v}" ${String(S[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  function setup() {
    return `<div class="wrap" style="max-width:760px"><section class="sec"><h1>Ustawienia</h1></section>
    <div class="set"><label for="name">Imię</label><input type="text" id="name" maxlength="24" autocomplete="given-name" value="${esc(S.name)}"></div>
    <div class="set"><label for="set-sound">Dźwięki</label>${sel('sound', [['true', 'Sygnał na start i koniec'], ['false', 'Bez dźwięku']])}</div>
    <div class="set"><label for="set-voice">Głos</label>${sel('voice', [['false', 'Wyłączony'], ['true', 'Czyta nazwy ćwiczeń']])}</div>
    <div class="set"><label for="set-rest">Przerwa między seriami</label>${sel('rest', [[30, '30 sekund'], [45, '45 sekund'], [60, '60 sekund'], [90, '90 sekund']])}</div>
    <div class="set"><label for="set-hold">Tempo jogi i rozciągania</label>${sel('hold', [[.7, 'Krócej w pozycjach'], [1, 'Zwykłe'], [1.5, 'Dłużej w pozycjach'], [2, 'Dwa razy dłużej']])}</div>
    <div class="set"><h3>Kopia postępów</h3><p>Postępy są zapisane tylko w tej przeglądarce. Zapisz kopię przed zmianą telefonu albo czyszczeniem danych.${S.backup ? ` Ostatnia kopia: ${pd(S.backup).toLocaleDateString('pl')}.` : ''}</p><div class="row"><button class="btn" data-a="exp">Zapisz kopię</button><label class="btn alt" for="imp" style="cursor:pointer">Wczytaj kopię</label><input type="file" id="imp" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0"></div></div>
    <div class="set"><h3>Ikona na telefonie</h3><p>iPhone: Safari, Udostępnij, „Do ekranu początkowego”. Android: Chrome, menu, „Dodaj do ekranu głównego”. Apka działa potem także bez internetu. Na iPhonie dodaj ikonę przed pierwszym treningiem, bo ma osobny zapis niż Safari.</p></div>
    <div class="set"><h3>Jak ułożone są treningi</h3><p>Siła ćwiczy całe ciało, głównie ruchami wielostawowymi, z prostymi plecami i bez skoków. Zaczynasz od 2 serii, po sześciu treningach siłowych są 3. Gdy zrobisz cały cel i nie było za ciężko, następnym razem cel rośnie. Seria powinna kończyć się z zapasem 2–3 powtórzeń. Pozycje rozciągające trzymasz około 30 sekund, bez bólu.</p><p>Przerwij, jeśli pojawi się ostry ból, drętwienie albo osłabienie nogi lub ręki. Gdy to nie mija, skontaktuj się z lekarzem. Po operacji lub przy chorobie ustal z lekarzem albo fizjoterapeutą, co możesz robić.</p><ul class="steps">${SRC.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join('')}</ul></div>
    <div class="set" style="border:0"><button class="lnk" data-a="wipe" style="justify-self:start">Usuń wszystkie dane</button></div></div>`;
  }

  // ---------- dźwięk, głos, ekran ----------
  let ac, wl;
  const beep = (f = 880, d = .14, w = 0) => { if (!S.sound || !ac) return; try { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + w; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .05); } catch {} };
  const say = s => { if (!S.voice || !self.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'pl-PL'; speechSynthesis.speak(u); } catch {} };
  const wake = async on => { try { if (on) wl = await navigator.wakeLock?.request('screen'); else { await wl?.release(); wl = null; } } catch {} };
  const unlock = () => { try { ac = ac || new (self.AudioContext || self.webkitAudioContext)(); ac.resume(); } catch {} };

  // ---------- trening ----------
  let P = null, tick;
  const load = () => { try { const r = JSON.parse(localStorage.getItem(RUN)); return r && ses(r.sid) && Array.isArray(r.st) && r.st.every(x => EXM[x.id]) && r.st[r.i] ? r : null; } catch { return null; } };
  const keep = () => { try { P ? localStorage.setItem(RUN, JSON.stringify({ ...P, run: false })) : localStorage.removeItem(RUN); } catch {} };
  const E = () => EXM[P.st[P.i].id], N = () => P.st[P.i];
  function start(id) {
    const s = ses(id); if (!s) return; const st = steps(s);
    if (!st.length) return toast('Wszystkie ćwiczenia z tej sesji są pomijane.');
    unlock(); $('#toast').textContent = ''; P = { sid: id, st, i: 0, ph: '', left: 0, run: true, log: {}, sec: 0 }; begin();
  }
  function begin() { wake(true); document.body.style.overflow = 'hidden'; $('#player').hidden = false; go(P.ph || 'prep', P.ph ? P.left : 0); clearInterval(tick); P.at = Date.now(); tick = setInterval(step, 200); }
  function go(ph, left) {
    const e = E(), n = N(); P.ph = ph; P.run = true;
    P.left = left || (ph === 'prep' ? (e.mode === 'reps' ? 0 : n.side === 1 ? 5 : 7) : ph === 'rest' ? S.rest : ph === 'work' && e.mode === 'time' ? n.t : 0);
    if (ph === 'prep' && e.mode === 'reps') P.ph = 'work';
    if (P.ph === 'work') P.v = n.t;
    if (ph === 'prep') say(e.n + (n.side === 1 ? ', druga strona' : ''));
    P.end = Date.now() + P.left * 1000; P.beep = 9; halt = false; t0 = performance.now(); keep(); draw();
  }
  function step() {
    if (!P) return; const now = Date.now(); if (P.run) P.sec += Math.min(90, (now - P.at) / 1000); P.at = now;
    const timed = P.ph !== 'work' || E().mode === 'time'; if (!timed || !P.run || P.ph === 'end') return;
    P.left = Math.max(0, (P.end - now) / 1000); const c = Math.ceil(P.left), k = $('#clk');
    if (k && k.textContent !== String(c)) { k.textContent = c; if (c <= 3 && c > 0 && c < P.beep) { P.beep = c; beep(620, .1); } }
    if (P.left <= 0) fin();
  }
  function fin() { // koniec bieżącej fazy
    if (P.ph === 'prep') { beep(990, .25); return go('work'); }
    if (P.ph === 'rest') { beep(880, .2); return nextStep(); }
    const n = N(), e = E(); (P.log[n.id] = P.log[n.id] || []).push(e.mode === 'time' ? n.t : P.v); beep(660, .14); beep(990, .22, .15); try { navigator.vibrate?.(120); } catch {}
    if (P.i === P.st.length - 1) return end();
    if (e.type === 'sila' && n.side !== 0) { P.i++; return go('rest'); }
    P.i++; P.how = false; go('prep');
  }
  const nextStep = () => go('prep');
  function skip(d) { if (P.ph === 'rest' && d > 0) return nextStep(); const i = P.i + d; if (i < 0) return go('prep'); if (i >= P.st.length) return end(); P.i = i; P.how = false; go('prep'); }
  function draw() {
    const n = N(), e = E(), pl0 = $('#player'), rest = P.ph === 'rest', timed = P.ph !== 'work' || e.mode === 'time', c = Math.ceil(P.left);
    pl0.className = 't-' + e.type;
    const sub = [n.of > 1 ? `Seria ${n.set} z ${n.of}` : '', n.side >= 0 ? (n.side ? 'druga strona' : 'pierwsza strona') : ''].filter(Boolean).join(', ');
    const tip = S.prog[e.id]?.hard && e.hard ? 'Trudniejszy wariant: ' + e.hard : e.cue;
    pl0.innerHTML = `<div class="bartop"><button class="ib" data-a="quit" aria-label="Zakończ trening">${IC.x}</button><div class="pbar" role="progressbar" aria-label="Postęp treningu" aria-valuenow="${P.i}" aria-valuemax="${P.st.length}"><i style="width:${P.i / P.st.length * 100}%"></i></div><button class="ib" data-a="snd" aria-label="${S.sound ? 'Wyłącz dźwięk' : 'Włącz dźwięk'}">${S.sound ? IC.snd : IC.mute}</button><a class="ib" href="https://www.youtube.com/watch?v=${e.yt}" target="_blank" rel="noopener" data-a="yt" aria-label="Film na YouTube">${IC.tv}</a></div>
    <div class="stage">${fig(e, 1, n.side === 1)}</div>
    <div class="ctl"><div><p class="meta soft">${rest ? 'Przerwa. Następne:' : P.ph === 'prep' ? (n.side === 1 ? 'Zmień stronę' : 'Przygotuj się') : sub || TYPES[e.type].n}</p><h2>${e.n}</h2></div>
    ${timed ? `<div class="clock" id="clk" role="timer">${c}</div>` : `<div><div class="stepper"><button class="ib" data-a="v" data-v="-1" aria-label="Mniej powtórzeń">−</button><b id="reps">${P.v}</b><button class="ib" data-a="v" data-v="1" aria-label="Więcej powtórzeń">+</button></div><p class="soft">powtórzeń${e.sides ? ' na tę stronę' : ''}</p></div>`}
    ${P.how ? `<ol class="steps how">${e.how.map(x => `<li>${x}</li>`).join('')}</ol>` : `<p>${rest || P.ph === 'prep' ? (sub || e.how[0]) : tip}</p>`}<button class="lnk hb" data-a="how" aria-expanded="${!!P.how}">${P.how ? 'Ukryj opis' : 'Jak to zrobić'}</button>
    <div class="act"><button class="ib" data-a="prev" aria-label="Poprzednie">${IC.prev}</button>${!timed ? `<button class="btn big" data-a="ok">${IC.check}Seria gotowa</button>` : rest ? '<button class="btn big" data-a="skip">Zaczynam</button>' : `<button class="btn big" data-a="pp">${P.run ? IC.pause + 'Pauza' : IC.play + 'Dalej'}</button>`}<button class="ib" data-a="skip" aria-label="Pomiń">${IC.next}</button></div></div>`;
  }
  function end() {
    if (!Object.keys(P.log).length) return quit();
    P.ph = 'end'; P.run = false; P.feel = P.feel || 'ok'; P.bad = P.bad || []; keep(); beep(660, .2); beep(880, .2, .18); beep(1100, .4, .36);
    const s = ses(P.sid), pl0 = $('#player'), ids = Object.keys(P.log); pl0.className = 't-' + s.type;
    pl0.innerHTML = `<div class="end"><div class="wrap"><div class="field">${fig(EXM[s.type === 'sila' ? 'mountain' : 'sit'], 1)}</div><div><h1>Zrobione</h1><p style="margin-top:8px">${esc(s.n)}: ${Math.max(1, Math.round(P.sec / 60))} min, ${pl(ids.length, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')}.</p></div>
    <div style="display:grid;gap:10px"><h3>Jak było?</h3><div class="pick">${[['lekko', 'Lekko'], ['ok', 'W sam raz'], ['ciezko', 'Ciężko']].map(([v, n]) => `<button data-a="feel" data-v="${v}" aria-pressed="${P.feel === v}">${n}</button>`).join('')}</div></div>
    <div style="display:grid;gap:10px"><h3>Coś było nieprzyjemne?</h3><p class="soft">Zaznaczone ćwiczenia będą pomijane, dopóki ich nie przywrócisz.</p><div class="row">${ids.map(x => `<button class="chip" data-a="bad" data-v="${x}" aria-pressed="${P.bad.includes(x)}">${EXM[x].n}</button>`).join('')}</div></div>
    <div style="display:grid;gap:8px"><label for="note">Notatka</label><textarea id="note" rows="2" maxlength="300">${esc(P.note)}</textarea></div><button class="btn big" data-a="save">Zapisz trening</button></div></div>`;
  }
  function store() {
    const s = ses(P.sid), up = [], ready = [];
    for (const [id, r] of Object.entries(P.log)) {
      const e = EXM[id], pr = S.prog[id] = S.prog[id] || {}; if (P.bad.includes(id)) { pr.off = true; continue; }
      if (e.type !== 'sila' || !e.max) continue; const t = target(e), need = P.st.filter(x => x.id === id).length;
      if (r.length >= need && r.every(v => v >= t) && P.feel !== 'ciezko') { if (t >= e.max) ready.push(id); else { pr.t = Math.min(e.max, t + (e.step || 1)); up.push(e.n); } }
    }
    S.log.push({ d: ds(new Date()), s: P.sid, n: s.n, type: s.type, min: Math.max(1, Math.round(P.sec / 60)), feel: P.feel, note: $('#note')?.value.trim() || '', ex: P.log });
    save(); quit(); location.hash === '#postepy' ? render() : location.hash = 'postepy';
    const id = ready.find(x => !S.prog[x].hard);
    if (id) toast(`${EXM[id].n}: cel zrobiony. Czas na trudniejszy wariant?`, 'Tak', () => { const e = EXM[id]; if (e.next) S.swap[id] = e.next; else { S.prog[id].hard = true; S.prog[id].t = e.base; } save(); render(true); toast(e.next ? `Od teraz: ${EXM[e.next].n}` : e.hard); });
    else toast(up.length ? `Zapisane. Cel rośnie: ${up.slice(0, 2).join(', ')}${up.length > 2 ? ` i ${up.length - 2} więcej` : ''}.` : 'Trening zapisany.');
  }
  function quit() { P = null; keep(); clearInterval(tick); wake(false); halt = false; try { speechSynthesis?.cancel(); } catch {} $('#player').hidden = true; $('#player').innerHTML = ''; document.body.style.overflow = ''; render(true); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && P) wake(true); if (document.hidden) keep(); });

  // ---------- zdarzenia ----------
  const A = {
    start: b => start(b.dataset.id), resume: () => { unlock(); P = load(); if (!P) return render(); P.ph === 'end' ? (begin0(), end()) : begin(); }, drop: () => { localStorage.removeItem(RUN); render(); },
    plan: b => { const p = PLANS.find(x => x.id === b.dataset.id), old = [...S.week]; S.week = [...p.w]; save(); render(true); toast(`Wybrany plan: ${p.n}`, 'Cofnij', () => { S.week = old; save(); render(true); }); },
    mine: b => { S.mine.push(b.dataset.id); save(); render(true); toast('Dodane do Twojego zestawu.', 'Pokaż', () => location.hash = 'plany'); },
    unmine: b => { S.mine = S.mine.filter(x => x !== b.dataset.id); if (!S.mine.length) S.week = S.week.map(x => x === 'my' ? null : x); save(); render(true); },
    off: b => { const p = S.prog[b.dataset.id] = S.prog[b.dataset.id] || {}; p.off = !p.off; save(); render(true); },
    soft: b => { S.prog[b.dataset.id].hard = false; save(); render(true); }, unswap: b => { delete S.swap[b.dataset.id]; save(); location.hash = 'c-' + b.dataset.id; },
    f: b => { const { k, v } = b.dataset; F[k] = F[k] === v ? '' : v; const x = b.parentElement.scrollLeft, i = [...document.querySelectorAll('.chips')].indexOf(b.parentElement); render(true); const c = document.querySelectorAll('.chips')[i]; if (c) c.scrollLeft = x; },
    back: () => history.length > 1 ? history.back() : location.hash = 'cwiczenia', move: () => { force = true; render(true); force = true; },
    cal: b => { F.cal = Math.min(0, F.cal + +b.dataset.v); render(true); }, all: () => { F.all = 1; render(true); },
    del: b => { const i = +b.dataset.id, [l] = S.log.splice(i, 1); save(); render(true); toast('Wpis usunięty.', 'Cofnij', () => { S.log.splice(i, 0, l); save(); render(true); }); },
    seen: b => { const v = VID.find(x => x.y === b.dataset.id), l = { d: ds(new Date()), s: 'yt', y: v.y, n: v.t, type: v.k, min: v.m, ex: {} }; S.log.push(l); save(); render(true); toast(`Zapisane: ${v.m} min.`, 'Cofnij', () => { S.log = S.log.filter(x => x !== l); save(); render(true); }); },
    exp: async () => { const old = S.backup; S.backup = ds(new Date()); save(); const n = `mata-${S.backup}.json`, fl = new File([JSON.stringify(S)], n, { type: 'application/json' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [fl] })) { try { await navigator.share({ files: [fl] }); return render(true); } catch (e) { if (e.name === 'AbortError') { S.backup = old; save(); return; } } }
      const u = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); render(true); },
    wipe: b => { if (b.dataset.y) { S = blank(); save(); localStorage.removeItem(RUN); location.hash = 'dzis'; return toast('Dane usunięte.'); } b.dataset.y = 1; b.textContent = 'Na pewno? Tego nie da się cofnąć. Dotknij jeszcze raz'; },
    quit: () => { if (!Object.keys(P.log).length) return quit(); end(); }, how: () => { P.how = !P.how; draw(); $('#player .hb')?.focus({ preventScroll: true }); }, snd: () => { S.sound = !S.sound; save(); draw(); }, yt: () => { if (P.run && (P.ph !== 'work' || E().mode === 'time')) A.pp(); },
    pp: () => { P.run = !P.run; pause(!P.run); if (P.run) P.end = Date.now() + P.left * 1000; keep(); draw(); }, ok: () => fin(), skip: () => skip(1), prev: () => skip(P.ph === 'work' && P.st[P.i].t - P.left > 3 && E().mode === 'time' ? 0 : -1),
    v: b => { P.v = Math.max(0, P.v + +b.dataset.v); $('#reps').textContent = P.v; }, feel: b => { P.note = $('#note').value; P.feel = b.dataset.v; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); },
    bad: b => { const v = b.dataset.v, i = P.bad.indexOf(v); i < 0 ? P.bad.push(v) : P.bad.splice(i, 1); b.setAttribute('aria-pressed', i < 0); }, save: () => store()
  };
  const begin0 = () => { document.body.style.overflow = 'hidden'; $('#player').hidden = false; };
  document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b); });
  document.addEventListener('keydown', ev => { if (!P || P.ph === 'end' || ev.target.closest('button,a,input')) return; if (ev.key === ' ') { ev.preventDefault(); P.ph === 'work' && E().mode === 'reps' ? fin() : P.ph === 'rest' ? skip(1) : A.pp(); } if (ev.key === 'ArrowRight') skip(1); if (ev.key === 'ArrowLeft') skip(-1); });
  document.addEventListener('input', ev => { if (ev.target.id === 'q') { F.q = ev.target.value; $('#cards').innerHTML = cards(); } if (ev.target.id === 'name') { S.name = ev.target.value.trim(); save(); } if (ev.target.id === 'note' && P) P.note = ev.target.value; });
  document.addEventListener('change', async ev => {
    const t = ev.target;
    if (t.dataset.wd) { S.week[t.dataset.wd] = t.value || null; save(); render(true); }
    if (t.dataset.set) { S[t.dataset.set] = t.value === 'true' ? true : t.value === 'false' ? false : +t.value; save(); toast('Zapisane.'); }
    if (t.id === 'exs') { F.exs = t.value; render(true); }
    if (t.id === 'imp' && t.files[0]) { try { const o = JSON.parse(await t.files[0].text()); if (!o || !Array.isArray(o.log)) throw 0; const old = S; S = clean(o); save(); render(true); toast(`Wczytane: ${pl(S.log.length, 'trening', 'treningi', 'treningów')}.`, 'Cofnij', () => { S = old; save(); render(true); }); } catch { toast('To nie jest kopia z tej apki. Wybierz plik „mata-….json”.'); } }
  });
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
