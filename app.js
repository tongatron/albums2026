import { creaPlaylist } from './playlist.js';

const $ = s => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const FAM = ['main', 'alt', 'ricerca', 'italia'];
const NOME = { main: 'Main', alt: 'Alternativa', ricerca: 'Ricerca', italia: 'Stampa italiana', ita: 'Dischi italiani' };
const it1 = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;

// Crea elementi senza innerHTML: i nomi arrivano da fonti esterne.
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}
function s(tag, props = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) if (v != null) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}
function norm(x) { return x.toLowerCase().replaceAll('$', 's').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }

const [FONTI, DISCHI, USCITE] = await Promise.all(['fonti', 'albums', 'uscite'].map(f => fetch(`data/${f}.json`).then(r => r.json())));
const F = Object.fromEntries(FONTI.map(f => [f.id, f]));
const D = Object.fromEntries(DISCHI.map(d => [d.id, d]));
const LISTE = FONTI.filter(f => f.family !== 'ita');
const LISTE_ITA = FONTI.filter(f => f.family === 'ita');

/* ---------- punteggi ---------- */
const punti = r => Math.max(0, 100 * (1 - Math.log(r) / Math.log(101)));
for (const f of FONTI) {
  const n = f.items.length;
  f.media = Array.from({ length: n }, (_, i) => punti(i + 1)).reduce((a, b) => a + b, 0) / n;
  f.pt = r => (f.ranked ? punti(r) : f.media);
}
const quante = Object.fromEntries([...FAM, 'ita'].map(k => [k, FONTI.filter(f => f.family === k).length]));
for (const d of DISCHI) {
  d.fam = Object.fromEntries([...FAM, 'ita'].map(k => [k, 0]));
  d.cnt = Object.fromEntries([...FAM, 'ita'].map(k => [k, 0]));
  d.pos = Object.entries(d.p).map(([id, r]) => ({ f: F[id], r, pt: F[id].pt(r) }));
  for (const p of d.pos) { d.fam[p.f.family] += p.pt; d.cnt[p.f.family]++; }
  for (const k in d.fam) d.fam[k] /= quante[k];
  d.liste = FAM.reduce((a, k) => a + d.cnt[k], 0);
  d.base = FAM.reduce((a, k) => a + d.fam[k], 0) / 4;
  d.cerca = norm(d.a + ' ' + d.t);
}

/* ---------- disco: un solco per lista ---------- */
function disco(d, grande) {
  const v = s('svg', { viewBox: '0 0 100 100', class: 'disc', 'aria-hidden': 'true' });
  v.append(s('circle', { cx: 50, cy: 50, r: 49.5, fill: 'var(--vinyl)', stroke: 'var(--line)', 'stroke-width': .6 }));
  if (grande) for (let r = 20; r < 49; r += 1.6) v.append(s('circle', { cx: 50, cy: 50, r, fill: 'none', stroke: 'var(--groove)', 'stroke-width': .35 }));
  const ita = d.liste === 0;
  for (const p of d.pos) {
    if (!ita && p.f.family === 'ita') continue;
    const c = s('circle', { cx: 50, cy: 50, r: (19 + 28.5 * p.pt / 100).toFixed(2), fill: 'none', stroke: `var(--v-${ita ? 'italia' : p.f.family})`, 'stroke-width': grande ? 1.15 : 1.6 });
    if (grande) {
      const hit = s('circle', { cx: 50, cy: 50, r: c.getAttribute('r'), fill: 'none', stroke: 'transparent', 'stroke-width': 2.4 });
      tip(hit, () => [p.f.name, p.f.ranked ? `Posizione ${p.r} su ${p.f.items.length}` : 'Lista senza ordine']);
      v.append(c, hit);
    } else v.append(c);
  }
  v.append(s('circle', { cx: 50, cy: 50, r: 15, fill: 'var(--panel)' }), s('circle', { cx: 50, cy: 50, r: 1.8, fill: 'var(--vinyl)' }));
  return v;
}

/* ---------- tooltip ---------- */
function tip(el, testo) {
  const TIP = $('#tip');
  const show = (x, y) => {
    const [a, ...b] = testo();
    TIP.replaceChildren(h('strong', {}, a), ...b.filter(Boolean).map(t => h('div', {}, t)));
    (document.querySelector('dialog[open]') || document.body).append(TIP);
    TIP.hidden = false;
    const w = TIP.offsetWidth, hh = TIP.offsetHeight;
    TIP.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + 'px';
    TIP.style.top = (y + hh + 22 > innerHeight ? y - hh - 12 : y + 16) + 'px';
  };
  el.addEventListener('pointermove', e => show(e.clientX, e.clientY));
  el.addEventListener('pointerleave', () => (TIP.hidden = true));
  el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); show(r.x + r.width / 2, r.y + r.height / 2); });
  el.addEventListener('blur', () => (TIP.hidden = true));
}

/* ---------- classifica ---------- */
const MIX = [
  ['Consenso', [100, 100, 100, 100], 'I quattro gruppi pesano uguale.'],
  ['Solo ricerca', [0, 0, 100, 0], 'The Wire, The Quietus, Resident Advisor, A Closer Listen e le liste di genere.'],
  ['Alternativa e ricerca', [0, 100, 100, 0], 'Senza le testate main.'],
  ['Solo main', [100, 0, 0, 0], 'Guardian, Rolling Stone, NME, Billboard, Uncut, Mojo e le altre grandi.'],
  ['Stampa italiana', [0, 0, 0, 100], 'Come hanno votato OndaRock, Kalporz, ImpattoSonoro e gli altri.'],
];
const TAGLI = {
  tutti: ['Tutti', () => true, ''],
  ponti: ['Ponti', d => FAM.every(k => d.cnt[k]), 'Dischi presenti in tutti e quattro i gruppi di testate.'],
  ricerca: ['Fuori dai radar', d => d.cnt.ricerca && !d.cnt.main && !d.cnt.alt, 'Segnalati dalla ricerca, assenti da tutte le liste main e alternative.'],
  soli: ['Numeri uno solitari', d => d.liste === 1 && d.pos.some(p => p.f.ranked && p.r === 1 && p.f.family !== 'ita'), 'Primi in una lista e assenti da tutte le altre.'],
};
const stato = { mix: [100, 100, 100, 100], taglio: 'tutti', q: '', n: 50 };
const daUrl = new URLSearchParams(location.search).get('mix')?.split('-').map(Number);
if (daUrl?.length === 4 && daUrl.every(x => x >= 0 && x <= 100)) stato.mix = daUrl;
const righe = new Map();

function calcola() {
  const tot = stato.mix.reduce((a, b) => a + b, 0);
  const w = tot ? stato.mix.map(x => x / tot) : [.25, .25, .25, .25];
  for (const d of DISCHI) { d.parti = FAM.map((k, i) => d.fam[k] * w[i]); d.ind = d.parti.reduce((a, b) => a + b, 0); }
  return DISCHI.filter(d => d.ind > 0).sort((a, b) => b.ind - a.ind || b.liste - a.liste || a.a.localeCompare(b.a));
}
function generiInLista(d) {
  return d.g?.length ? h('small', { class: 'generi-disco' }, d.g.join(' · ')) : null;
}
function riga(d) {
  if (righe.has(d.id)) return righe.get(d.id);
  const r = { n: h('span', { class: 'n' }), b: h('b', {}, d.a), bar: h('span', { class: 'bar' }), val: h('span', { class: 'val' }) };
  r.b.style.setProperty('--n', Math.max(...d.a.split(/[\s-]+/).map(x => x.length))); // parola più lunga: il corpo si riduce per non spezzarla
  r.seg = FAM.map(k => h('span', { class: 'f-' + k }));
  r.bar.append(...r.seg);
  r.li = h('li', {}, h('button', { class: 'row', type: 'button', onclick: () => apri(d.id) },
    r.n, h('span', { class: 'd' }, disco(d)), h('span', { class: 'who' }, r.b, h('i', {}, d.t), generiInLista(d)),
    h('span', { class: 'meta' }, r.bar, r.val, ` · ${d.liste} ${d.liste === 1 ? 'lista' : 'liste'}`)));
  righe.set(d.id, r);
  return r;
}
function disegna(anima) {
  const tutti = calcola();
  tutti.forEach((d, i) => (d.rank = i + 1));
  const q = norm(stato.q);
  const sel = tutti.filter(d => TAGLI[stato.taglio][1](d) && (!q || d.cerca.includes(q)));
  const vis = sel.slice(0, stato.n), max = tutti[0].ind, ol = $('#rank');
  const prima = new Map();
  if (anima && !calmo) for (const li of ol.children) { const b = li.getBoundingClientRect(); if (b.bottom > -200 && b.top < innerHeight + 200) prima.set(li, b.top); }
  const grandi = !q && stato.taglio === 'tutti' ? 10 : 0;
  const lis = vis.map((d, i) => {
    const r = riga(d);
    r.n.textContent = d.rank;
    r.li.className = i < grandi ? 'big' : '';
    r.b.style.setProperty('--w', (62 + 63 * Math.pow(d.ind / max, .85)).toFixed(1) + '%');
    r.val.textContent = 'indice ' + it1.format(d.ind);
    d.parti.forEach((p, k) => { r.seg[k].style.width = (100 * p / max).toFixed(2) + '%'; r.seg[k].hidden = p === 0; });
    return r.li;
  });
  ol.replaceChildren(...(lis.length ? lis : [h('li', { class: 'empty' }, q ? `Nessun disco per “${stato.q}”. Prova solo con l’artista o una parola del titolo.` : 'Con questi pesi il taglio è vuoto. Alza un altro fader.')]));
  for (const li of lis) if (prima.has(li)) {
    const dy = prima.get(li) - li.getBoundingClientRect().top;
    if (Math.abs(dy) > 1) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  $('#altri').hidden = sel.length <= stato.n;
  const nota = TAGLI[stato.taglio][2];
  $('#taglio-nota').textContent = q ? `${sel.length} ${sel.length === 1 ? 'risultato' : 'risultati'}. I numeri sono le posizioni nella classifica completa.` : nota && `${nota} Sono ${sel.length}.`;
}
function banco() {
  $('#faders').replaceChildren(...FAM.map((k, i) => {
    const out = h('output', {}, stato.mix[i]);
    const inp = h('input', { type: 'range', min: 0, max: 100, step: 5, value: stato.mix[i], 'aria-label': 'Peso ' + NOME[k], style: `--c:var(--${k})` });
    let raf;
    inp.addEventListener('input', () => { stato.mix[i] = +inp.value; out.textContent = inp.value; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { disegna(true); presetAttivo(); }); });
    inp.addEventListener('change', salvaMix);
    return h('label', { class: 'fader' }, h('span', { class: 'lab' }, NOME[k]), h('span', { class: 'slot' }, inp), out);
  }));
}
function presetAttivo() {
  const i = MIX.findIndex(p => p[1].every((x, j) => x === stato.mix[j]));
  document.querySelectorAll('#presets button').forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  $('#mix-nome').textContent = i >= 0 ? MIX[i][0] : 'Mix personale';
  $('#mix-nota').textContent = stato.mix.every(x => !x) ? 'Tutti i fader sono a zero: la classifica usa pesi uguali.' : i >= 0 ? MIX[i][2] : 'Mix personale. L’indirizzo della pagina lo conserva: copialo per condividerlo.';
}
function salvaMix() {
  const u = new URL(location);
  if (stato.mix.every(x => x === 100)) u.searchParams.delete('mix'); else u.searchParams.set('mix', stato.mix.join('-'));
  history.replaceState(null, '', u);
}
function classifica() {
  $('#intro').textContent = `${LISTE.length} liste di fine anno incrociate, ${DISCHI.filter(d => d.liste).length} dischi. Sposta i fader per decidere quanto pesa ogni gruppo di testate: la classifica si ricalcola e i nomi si allargano con il consenso.`;
  $('#tagli').append(...Object.entries(TAGLI).map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === 'tutti'), onclick: e => {
    stato.taglio = k; stato.n = 50;
    for (const b of $('#tagli').children) b.setAttribute('aria-pressed', b === e.currentTarget);
    disegna();
  } }, t[0])));
  $('#presets').append(...MIX.map(p => h('button', { type: 'button', onclick: () => { stato.mix = [...p[1]]; banco(); disegna(true); presetAttivo(); salvaMix(); } }, p[0])));
  $('#cerca').addEventListener('input', e => { stato.q = e.target.value; stato.n = 50; disegna(); });
  $('#altri').addEventListener('click', () => { stato.n += 50; disegna(); });
  $('#apri-fader').addEventListener('click', e => { const o = $('#console').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); });
  $('#leg-disc').replaceWith(disco([...DISCHI].sort((a, b) => b.base - a.base)[0]));
  banco(); disegna(); presetAttivo();
}

/* ---------- mappa ---------- */
const lato = d => (d.fam.ricerca - d.fam.main) / (d.fam.ricerca + d.fam.main + d.fam.alt || 1);
const prevale = d => ['main', 'alt', 'ricerca'].reduce((a, k) => (d.fam[k] > d.fam[a] ? k : a), 'main');
function mappa() {
  const box = $('#map'), W = Math.max(340, box.clientWidth), stretto = W < 700, H = stretto ? 560 : Math.min(760, Math.max(560, W * .54));
  const M = { l: stretto ? 30 : 44, r: 16, t: 14, b: 46 };
  const pts = DISCHI.filter(d => d.liste >= 3 && (d.fam.main || d.fam.alt || d.fam.ricerca));
  const top = Math.max(...pts.map(d => d.base)) * 1.06;
  const X = v => M.l + (v + 1) / 2 * (W - M.l - M.r), Y = v => H - M.b - Math.sqrt(v / top) * (H - M.t - M.b);
  const v = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Mappa dei dischi fra stampa main e ricerca' });
  for (const t of [1, 5, 10, 20, 30]) if (t < top) v.append(s('line', { x1: M.l, x2: W - M.r, y1: Y(t), y2: Y(t), stroke: 'var(--line2)' }), s('text', { x: M.l - 8, y: Y(t) + 4, 'text-anchor': 'end' }, String(t)));
  v.append(s('line', { x1: X(0), x2: X(0), y1: M.t, y2: H - M.b, stroke: 'var(--line)' }), s('line', { x1: M.l, x2: W - M.r, y1: H - M.b, y2: H - M.b, stroke: 'var(--line)' }));
  v.append(s('text', { x: M.l, y: H - 16 }, '← stampa main'), s('text', { x: X(0), y: H - 16, 'text-anchor': 'middle' }, stretto ? '' : 'in equilibrio'), s('text', { x: W - M.r, y: H - 16, 'text-anchor': 'end' }, 'ricerca →'));
  const occ = pts.map(d => ({ x: X(lato(d)) - 6, y: Y(d.base) - 6, w: 12, h: 12 })), scritte = [];
  const ord = [...pts].sort((a, b) => b.base - a.base);
  for (const d of [...ord].reverse()) {
    const c = s('circle', { class: 'dot', cx: X(lato(d)), cy: Y(d.base), r: 4 + Math.sqrt(d.liste) * 1.1, fill: `var(--${prevale(d)})` });
    const a = s('a', { href: '#', tabindex: 0, 'aria-label': `${d.a}, ${d.t}: ${d.liste} liste` }, s('circle', { cx: X(lato(d)), cy: Y(d.base), r: 13, fill: 'transparent' }), c);
    a.addEventListener('click', e => { e.preventDefault(); apri(d.id); });
    tip(a, () => [d.a, d.t, `${d.liste} liste: ${d.cnt.main} main, ${d.cnt.alt} alternative, ${d.cnt.ricerca} di ricerca, ${d.cnt.italia} italiane`]);
    v.append(a);
  }
  const lim = stretto ? 14 : 46;
  const cand = [...ord.slice(0, 40), ...[...ord].sort((a, b) => lato(b) - lato(a)).slice(0, 14)];
  for (const d of new Set(cand)) {
    if (scritte.length >= lim) break;
    const w = d.a.length * 6.9 + 6, x = X(lato(d)), y = Y(d.base), r = 6 + Math.sqrt(d.liste) * 1.1;
    for (const p of [{ x: x + r, y: y - 8 }, { x: x - r - w, y: y - 8 }, { x: x - w / 2, y: y - r - 17 }, { x: x - w / 2, y: y + r }]) {
      const b = { ...p, w, h: 16 };
      if (b.x < M.l || b.x + w > W || b.y < 0) continue;
      const urta = o => o.x < b.x + b.w && o.x + o.w > b.x && o.y < b.y + b.h && o.y + o.h > b.y;
      if (occ.some(o => !(Math.abs(o.x + 6 - x) < 1 && Math.abs(o.y + 6 - y) < 1) && urta(o)) || scritte.some(urta)) continue;
      scritte.push(b); v.append(s('text', { class: 'lbl', x: b.x + 3, y: b.y + 12, 'pointer-events': 'none' }, d.a)); break;
    }
  }
  box.replaceChildren(v);
}
const mini = (d, sub) => h('li', {}, h('button', { class: 'mini', type: 'button', onclick: () => apri(d.id) }, disco(d), h('span', {}, h('b', {}, d.a), h('small', {}, sub || d.t))));
function letture() {
  $('#map-leg').replaceChildren(...['main', 'alt', 'ricerca'].map(k => h('span', {}, h('i', { class: 'f-' + k }), `prevale ${NOME[k].toLowerCase()}`)), h('span', {}, 'Altezza: indice di consenso, in scala a radice quadrata'));
  const con = DISCHI.filter(d => d.liste), uno = con.filter(d => d.liste === 1).length;
  const ordinate = LISTE.filter(f => f.ranked), primi = {};
  for (const f of ordinate) for (const d of con) if (d.p[f.id] === 1) (primi[d.id] ??= []).push(f.name);
  const vette = Object.entries(primi).sort((a, b) => b[1].length - a[1].length || D[b[0]].base - D[a[0]].base);
  const blocco = (t, p, ds, sub) => h('div', {}, h('h2', {}, t), h('p', {}, p), h('ol', {}, ds.map(d => mini(d, sub?.(d)))));
  const estero = d => (d.fam.main + d.fam.alt + d.fam.ricerca) / 3;
  $('#letture').replaceChildren(
    blocco('Nessun disco mette d’accordo tutti', `${Math.round(100 * uno / con.length)}% dei dischi compare in una sola lista. Le ${ordinate.length} liste ordinate hanno eletto ${vette.length} numeri uno diversi: questi sono i più votati.`, vette.slice(0, 5).map(x => D[x[0]]), d => `${d.t}, primo in ${primi[d.id].length} ${primi[d.id].length === 1 ? 'lista' : 'liste'}`),
    blocco('La ricerca li ama, il main non li vede', 'I più forti nelle liste di ricerca senza un solo piazzamento main.', con.filter(d => !d.cnt.main && d.cnt.ricerca).sort((a, b) => b.fam.ricerca - a.fam.ricerca).slice(0, 5), d => `${d.t}, ${d.cnt.ricerca} ${d.cnt.ricerca === 1 ? 'lista' : 'liste'} di ricerca`),
    blocco('Il main li ama, la ricerca li ignora', 'Molto presenti nella stampa main, mai citati da quella di ricerca.', con.filter(d => !d.cnt.ricerca && d.cnt.main).sort((a, b) => b.fam.main - a.fam.main).slice(0, 5), d => `${d.t}, ${d.cnt.main} liste main`),
    blocco('Amati in Italia più che altrove', 'Dove la stampa italiana si stacca di più dalla media delle altre.', con.filter(d => d.cnt.italia >= 2).sort((a, b) => (b.fam.italia - estero(b)) - (a.fam.italia - estero(a))).slice(0, 5), d => `${d.t}, ${d.cnt.italia} liste italiane su ${quante.italia}`));
}

/* ---------- italia ---------- */
let itaTutti = false;
function italia() {
  const R = DISCHI.filter(d => d.cnt.ita).sort((a, b) => b.fam.ita - a.fam.ita || a.a.localeCompare(b.a));
  R.forEach((d, i) => (d.rita = i + 1));
  $('#ita-lead').textContent = `${R.length} dischi italiani da ${LISTE_ITA.length} liste dedicate. È una classifica a parte: qui non contano i fader. I numeri sono le posizioni in ogni lista: più la casella risalta, più il disco è in alto.`;
  $('#ita-tab').replaceChildren(h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'N.'), h('th', { scope: 'col' }, 'Disco'), h('th', { scope: 'col' }, 'Indice'), LISTE_ITA.map(f => h('th', { scope: 'col' }, h('a', { href: f.url, target: '_blank', rel: 'noopener' }, f.name))))),
    h('tbody', {}, (itaTutti ? R : R.slice(0, 30)).map(d => h('tr', {}, h('td', {}, d.rita), h('td', {}, h('button', { class: 'nm', type: 'button', onclick: () => apri(d.id) }, h('b', {}, d.a), h('span', {}, d.t), generiInLista(d))), h('td', { class: 'sum' }, it1.format(d.fam.ita)),
      LISTE_ITA.map(f => { const r = d.p[f.id]; if (r == null) return h('td', {}); const o = f.pt(r) / 100; return h('td', {}, h('span', { class: 'cell', style: `background:rgba(var(--heat),${(.06 + .86 * o).toFixed(2)});color:${o > .46 ? 'var(--bg)' : 'var(--ink)'}` }, r)); })))));
  $('#ita-altri').hidden = itaTutti;
}
$('#ita-altri').addEventListener('click', () => { itaTutti = true; italia(); });

/* ---------- fonti ---------- */
const vet = Object.fromEntries(LISTE.map(f => [f.id, new Map(DISCHI.filter(d => d.p[f.id] != null).map(d => [d.id, f.pt(d.p[f.id])]))]));
function affine(a, b) {
  let x = 0, na = 0, nb = 0; const A = vet[a.id], B = vet[b.id], com = [];
  for (const v of A.values()) na += v * v;
  for (const v of B.values()) nb += v * v;
  for (const [k, v] of A) if (B.has(k)) { x += v * B.get(k); com.push([k, v + B.get(k)]); }
  return { v: x / Math.sqrt(na * nb), com: com.sort((p, q) => q[1] - p[1]).map(c => D[c[0]]) };
}
let scelta = 'wire';
function fonti() {
  const L = FAM.flatMap(k => LISTE.filter(f => f.family === k)), n = L.length, c = 15, lx = 168, ty = 156, W = lx + n * c + 6, H = ty + n * c + 6;
  const v = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Somiglianza fra le liste, i valori sono leggibili scegliendo una testata' });
  const lab = f => { const t = s('text', { 'data-f': f.id }, f.name); t.addEventListener('click', () => scegli(f.id)); return t; };
  L.forEach((f, i) => {
    const t = lab(f); t.setAttribute('x', lx - 14); t.setAttribute('y', ty + i * c + 11); t.setAttribute('text-anchor', 'end');
    const u = lab(f); u.setAttribute('transform', `translate(${lx + i * c + 11},${ty - 14}) rotate(-90)`);
    v.append(t, u, s('rect', { x: lx - 9, y: ty + i * c, width: 4, height: c - 1, fill: `var(--${f.family})` }), s('rect', { x: lx + i * c, y: ty - 9, width: c - 1, height: 4, fill: `var(--${f.family})` }));
    L.forEach((g, j) => {
      if (i === j) return;
      const a = affine(f, g), o = Math.min(1, a.v / .6);
      const r = s('rect', { class: 'c', x: lx + j * c, y: ty + i * c, width: c - 1, height: c - 1, fill: `rgba(var(--heat),${(.05 + .9 * o).toFixed(2)})` });
      tip(r, () => [`${f.name} e ${g.name}`, `Somiglianza ${Math.round(a.v * 100)}%, ${a.com.length} ${a.com.length === 1 ? 'disco' : 'dischi'} in comune`, a.com.slice(0, 3).map(d => d.a).join(', ')]);
      r.addEventListener('click', () => scegli(f.id));
      v.append(r);
    });
  });
  $('#aff').replaceChildren(v);
  $('#aff-leg').replaceChildren(...FAM.map(k => h('span', {}, h('i', { class: 'f-' + k }), NOME[k])), h('span', {}, 'poco simili', ...[.05, .3, .6, .95].map(o => h('i', { class: 'sq', style: `background:rgba(var(--heat),${o});margin-right:-5px` })), h('span', { style: 'margin-left:5px' }, 'molto simili')));
  scegli(scelta);
}
function scegli(id) {
  scelta = id; const f = F[id];
  document.querySelectorAll('#aff text').forEach(t => t.classList.toggle('on', t.dataset.f === id));
  const sim = LISTE.filter(g => g !== f).map(g => [g, affine(f, g).v]).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const ds = DISCHI.filter(d => d.p[id] != null).sort((a, b) => a.p[id] - b.p[id] || a.a.localeCompare(b.a)), soli = ds.filter(d => d.liste === 1).length;
  $('#fonte').replaceChildren(
    h('label', {}, h('span', { class: 'vh' }, 'Testata'), h('select', { onchange: e => scegli(e.target.value) }, FAM.map(k => h('optgroup', { label: NOME[k] }, LISTE.filter(g => g.family === k).map(g => h('option', { value: g.id, selected: g.id === id }, g.name)))))),
    h('p', { class: 'note' }, `${ds.length} dischi, ${soli} non compaiono in nessun’altra lista. `, f.note ? f.note + '. ' : '', h('a', { href: f.url, target: '_blank', rel: 'noopener' }, f.via ? `Letta tramite ${f.via}` : 'Lista originale')),
    h('h2', { style: 'margin-top:18px;font-size:16px' }, 'Le liste più vicine'),
    h('div', { class: 'sim' }, sim.flatMap(([g, x]) => [h('span', {}, `${g.name}, ${Math.round(x * 100)}%`), h('div', { style: `width:${Math.min(100, x / .7 * 100)}%` })])),
    h('ol', {}, ds.map(d => h('li', {}, h('button', { type: 'button', onclick: () => apri(d.id) }, h('em', {}, f.ranked ? d.p[id] : '·'), h('span', {}, h('b', {}, d.a), ` ${d.t}`), h('em', {}, d.liste === 1 ? 'solo qui' : `${d.liste} liste`))))));
}

/* ---------- in arrivo ---------- */
const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
function dataIt(x) { const [y, mm, g] = x.split('-'); return [g && +g, mm && MESI[mm - 1].toLowerCase(), y].filter(Boolean).join(' '); }
function arrivo() {
  const U = [...USCITE.uscite].sort((a, b) => (a.data + '~').localeCompare(b.data + '~') || a.artista.localeCompare(b.artista));
  $('#arr-lead').replaceChildren(`Una prima selezione di ${U.length} dischi, con date uguali in due calendari: `, ...USCITE.calendari.flatMap((c, i) => [i ? ' e ' : '', h('a', { href: c.url, target: '_blank', rel: 'noopener' }, c.nome)]), `. Controllate il ${dataIt(USCITE.aggiornato)}; possono cambiare.`);
  const g = new Map();
  for (const u of U) { const k = u.data.slice(0, 7); g.set(k, [...(g.get(k) || []), u]); }
  $('#arrivi').replaceChildren(...[...g].map(([k, us]) => h('div', { class: 'mese' }, h('h2', {}, k.length > 4 ? MESI[+k.slice(5) - 1] : 'Data da definire'),
    h('div', {}, us.map(u => h('div', { class: 'usc' }, h('span', { class: 'g' }, u.data.length === 10 ? +u.data.slice(8) : '–'), h('div', {}, h('b', {}, u.artista), h('br'), h('span', {}, u.titolo || 'Titolo da annunciare')), h('small', {}, [u.genere, u.etichetta, u.stato !== 'confermato' && u.stato].filter(Boolean).join(' · '))))))));
}

/* ---------- metodo ---------- */
function metodo() {
  const p = (...x) => h('p', {}, ...x), H = x => h('h2', {}, x), n = k => `${NOME[k]} (${quante[k]})`;
  $('#metodo').append(
    H('Come si calcola l’indice'),
    p('Ogni piazzamento vale da 100 punti per il primo posto a quasi zero per il centesimo, con una curva logaritmica: il decimo vale 50, il cinquantesimo 15. Così il podio pesa molto e la coda poco.'),
    p('Nelle liste senza ordine ogni disco riceve la media dei punti di una lista lunga uguale. I punti si mediano prima dentro ciascun gruppo e poi fra i gruppi, con i pesi scelti ai fader: un gruppo con più liste non conta di più. Un indice di 100 vorrebbe dire primo in tutte le liste.'),
    H('I gruppi'),
    p(`Sono quattro: ${FAM.map(n).join(', ')}. Collocare una testata è una scelta editoriale di questo sito, e su alcune si può discutere. I ${quante.ita} elenchi di soli dischi italiani restano fuori dalla classifica generale e formano quella della sezione Italia.`),
    H('Limiti da conoscere'),
    p('Alcune liste sono state lette attraverso chi le ha ripubblicate, non sulla pagina originale: la tabella lo dice caso per caso. Di quattro testate si conoscono solo le prime dieci posizioni.'),
    p('Mancano SentireAscoltare, Boomkat e Album of the Year, che non permettono la lettura automatica, e le classifiche di Rumore e Blow Up, uscite su carta. Manca anche la lista italiana di Musicletter, che non si è caricata. I dischi pubblicati a dicembre sono penalizzati, perché molte liste chiudono prima.'),
    p('Date e generi arrivano da MusicBrainz e non ci sono per tutti i dischi. Quando apri una scheda, il browser chiede copertina e anteprime ad Apple.'),
    H('La playlist'),
    p('La playlist su misura dà un punteggio a ogni disco di cui conosce un brano. Contano i generi che scegli, quanto un disco piace alle stesse liste che amano i dischi che ti piacciono, e quanto è votato o, se preferisci le scoperte, quanto è in alto in poche liste. Quello che segni con il No resta fuori. I generi sono quelli di MusicBrainz e di Apple Music, più le liste dedicate a un genere: possono sbagliare.'),
    p('Le selezioni pronte prendono un brano per disco: il primo che Apple Music propone per quel disco, saltando i più corti di 90 secondi. Non è un giudizio su quale sia il migliore: dalla scheda puoi sceglierne altri. La playlist e i gusti restano nel tuo browser; il link condiviso contiene solo il nome e i codici dei brani.'),
    H('Tutte le liste'),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Lista', 'Gruppo', 'Dischi', 'Lettura'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, [...FAM, 'ita'].flatMap(k => FONTI.filter(f => f.family === k)).map(f => h('tr', {}, h('td', {}, h('a', { href: f.url, target: '_blank', rel: 'noopener' }, f.name)), h('td', {}, NOME[f.family]), h('td', {}, f.items.length), h('td', {}, [f.via ? `tramite ${f.via}` : 'originale', f.note].filter(Boolean).join('. '))))))));
}

/* ---------- scheda disco ---------- */
const DLG = $('#scheda'), audio = new Audio();
let aperta = null, premuto = null;
const fermo = () => { audio.pause(); premuto?.setAttribute('aria-pressed', 'false'); premuto = null; DLG.querySelector('.plate')?.classList.remove('play'); };
audio.addEventListener('ended', fermo);
function fattiDisco(d, apple) {
  const data = d.d || apple?.releaseDate?.slice(0, 10);
  const generi = d.g?.length ? d.g.join(', ') : apple?.primaryGenreName;
  return [
    data && `Uscito ${data.length === 10 ? 'il' : 'nel'} ${dataIt(data)}`,
    generi && `Genere · ${generi} (${d.g?.length ? 'MusicBrainz' : 'Apple Music'})`
  ].filter(Boolean).join('. ') || 'Data e genere non disponibili';
}
function apri(id) {
  const d = D[id]; if (!d) return;
  fermo(); aperta = id; calcola().forEach((x, i) => (x.rank = i + 1));
  const soloIta = d.liste === 0, q = encodeURIComponent(`${d.a} ${d.t}`.replaceAll('’', "'"));
  const plate = h('div', { class: 'plate' }, disco(d, true), h('div', { class: 'label' }), h('div', { class: 'hole' }));
  const ascolta = h('section', { id: 's-ascolta' }, h('h3', {}, 'Ascolta'), h('p', { class: 'note' }, 'Cerco le anteprime…'));
  const gruppi = [...FAM, 'ita'].filter(k => d.cnt[k]);
  DLG.replaceChildren(h('div', { class: 'sk' },
    h('div', { class: 'bar-top' }, h('span', {}, soloIta ? `N. ${d.rita} fra i dischi italiani` : d.ind ? `N. ${d.rank} con il mix attuale` : 'Fuori dal mix attuale'), h('button', { class: 'quiet', type: 'button', onclick: () => DLG.close() }, 'Chiudi')),
    plate,
    h('h2', { class: 'art', id: 's-artista', style: `font-stretch:${d.a.length > 22 ? 80 : 110}%` }, d.a),
    h('p', { class: 'tit' }, d.t),
    h('p', { class: 'fatti' }, fattiDisco(d)),
    soloIta ? null : h('div', { class: 'fam' }, FAM.map(k => h('div', { style: `--c:var(--${k})` }, h('strong', {}, `${d.cnt[k]}/${quante[k]}`), NOME[k]))),
    ascolta,
    h('div', { class: 'links' }, [['Bandcamp', 'https://bandcamp.com/search?q='], ['Spotify', 'https://open.spotify.com/search/'], ['YouTube', 'https://www.youtube.com/results?search_query='], ['Discogs', 'https://www.discogs.com/search/?q=']].map(([t, u]) => h('a', { href: u + q, target: '_blank', rel: 'noopener' }, t)),
      d.mb && h('a', { href: 'https://musicbrainz.org/release-group/' + d.mb, target: '_blank', rel: 'noopener' }, 'MusicBrainz')),
    gruppi.map(k => h('section', {}, h('h3', {}, h('i', { class: 'f-' + (k === 'ita' ? 'italia' : k) }), NOME[k]), h('ol', { class: 'pos' }, d.pos.filter(p => p.f.family === k).sort((a, b) => b.pt - a.pt).map(p => h('li', {}, p.f.ranked ? h('b', {}, p.r) : h('b', { class: 'u' }, 'in lista'), h('a', { href: p.f.url, target: '_blank', rel: 'noopener' }, p.f.name))))))));
  if (!DLG.open) DLG.showModal();
  DLG.scrollTop = 0;
  anteprime(d, ascolta, plate);
}
// Pulsante + / ✓ accanto a ogni brano della scheda.
function piu(t, d) {
  const segno = s('path', { fill: 'none', stroke: 'currentColor', 'stroke-width': 2 });
  const b = h('button', { type: 'button', class: 'agg', 'aria-label': `${t.trackName} nella tua playlist` }, s('svg', { viewBox: '0 0 20 20', width: 20, height: 20, 'aria-hidden': 'true' }, segno));
  const mostra = c => { b.setAttribute('aria-pressed', c); b.title = c ? 'Togli dalla playlist' : 'Aggiungi alla playlist'; segno.setAttribute('d', c ? 'M3.5 10.5 8 15l8.5-10' : 'M10 3.5v13M3.5 10h13'); };
  b.addEventListener('click', () => { const c = PL.alterna(t, d); if (c === null) b.title = 'La playlist è piena: 100 brani'; else mostra(c); });
  mostra(PL.ha(t.trackId));
  return b;
}
async function anteprime(d, box, plate) {
  const no = t => box.replaceChildren(h('h3', {}, 'Ascolta'), h('p', { class: 'note' }, t));
  try {
    const api = u => fetch('https://itunes.apple.com/' + u).then(r => { if (!r.ok) throw r.status; return r.json(); });
    const titolo = d.t.split(' / ')[0].replaceAll('’', "'"), k = x => norm(x).replace(/ /g, '');
    const { results } = await api(`search?entity=album&country=IT&limit=12&term=${encodeURIComponent(d.a.replaceAll('’', "'") + ' ' + titolo)}`);
    const primo = norm(d.a).split(' ').find(w => w.length > 2 && w !== 'the') || norm(d.a);
    const giusto = r => r.collectionName && k(r.collectionName).startsWith(k(titolo) || '\0') && norm(r.artistName).includes(primo) && +r.releaseDate.slice(0, 4) >= 2025;
    let al = results.find(giusto);
    if (!al) { // la ricerca di Apple salta alcuni dischi: provo il catalogo recente dell’artista
      const art = (await api(`search?entity=musicArtist&country=IT&limit=3&term=${encodeURIComponent(d.a.replaceAll('’', "'"))}`)).results.find(r => k(r.artistName) === k(d.a));
      if (art) al = (await api(`lookup?id=${art.artistId}&entity=album&country=IT&sort=recent&limit=25`)).results.find(giusto);
    }
    if (aperta !== d.id) return;
    if (!al) return no('Non l’ho trovato su Apple Music. Prova con i link qui sotto.');
    plate.querySelector('.label').style.backgroundImage = `url("${al.artworkUrl100.replace('100x100', '300x300')}")`;
    DLG.querySelector('.fatti').textContent = fattiDisco(d, al);
    const tr = (await api(`lookup?id=${al.collectionId}&entity=song&country=IT`)).results.filter(r => r.previewUrl);
    if (aperta !== d.id) return;
    box.replaceChildren(h('h3', {}, 'Ascolta'), ...(tr.length ? [h('ol', { class: 'tracks' }, tr.map((t, i) => h('li', {}, h('button', { type: 'button', class: 'tk', 'aria-pressed': 'false', onclick: e => {
      const b = e.currentTarget, era = premuto === b; fermo(); if (era) return;
      audio.src = t.previewUrl; audio.play().then(() => { premuto = b; b.setAttribute('aria-pressed', 'true'); plate.classList.add('play'); }).catch(() => no('Il browser ha bloccato l’anteprima. Prova con i link qui sotto.'));
    } }, h('em', {}, i + 1), h('span', {}, t.trackName), h('em', {}, `${Math.floor(t.trackTimeMillis / 6e4)}:${String(Math.floor(t.trackTimeMillis / 1e3) % 60).padStart(2, '0')}`)), piu(t, d))))] : []),
      h('p', { class: 'note' }, tr.length ? 'Anteprime di 30 secondi fornite da ' : 'Nessuna anteprima disponibile. ', h('a', { href: al.collectionViewUrl, target: '_blank', rel: 'noopener' }, 'Apple Music')));
  } catch { if (aperta === d.id) no('Anteprime non raggiungibili ora. Prova con i link qui sotto.'); }
}
DLG.addEventListener('close', () => { fermo(); aperta = null; const t = $('#tip'); t.hidden = true; document.body.append(t); });
DLG.addEventListener('click', e => { if (e.target === DLG) DLG.close(); });

/* ---------- playlist ---------- */
const PL = creaPlaylist({ $, h, s, tip, norm, disco, FAM, MIX, TAGLI, DISCHI, D, apri, zittisci: fermo, mixOra: () => stato.mix, nomeMix: () => MIX.find(p => p[1].every((x, j) => x === stato.mix[j]))?.[0] ?? 'personale' });
audio.addEventListener('play', PL.pausa);
$('#mix-playlist').addEventListener('click', () => { location.hash = '#/playlist'; PL.entra(); PL.daMix(); });

/* ---------- navigazione ---------- */
const VISTE = { classifica, playlist: () => {}, mappa: () => { letture(); mappa(); }, italia, fonti, arrivo, metodo };
const fatte = new Set();
function vai() {
  const k = location.hash.slice(2) in VISTE ? location.hash.slice(2) : 'classifica';
  document.querySelectorAll('.view').forEach(v => (v.hidden = v.id !== 'v-' + k));
  document.querySelectorAll('.top nav a').forEach(a => a.hash === '#/' + k ? (a.setAttribute('aria-current', 'page'), a.scrollIntoView({ block: 'nearest', inline: 'center' })) : a.removeAttribute('aria-current'));
  if (!fatte.has(k)) { fatte.add(k); VISTE[k](); }
  if (k === 'playlist') PL.entra(); else PL.pausa();
  scrollTo(0, 0);
}
italia();
addEventListener('hashchange', vai);
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => !$('#v-mappa').hidden && mappa(), 150); });
$('#tema').addEventListener('click', () => {
  const r = document.documentElement, buio = r.dataset.theme === 'dark';
  r.dataset.theme = buio ? 'light' : 'dark';
  try { localStorage.setItem('tema', r.dataset.theme); } catch {}
});
vai();
