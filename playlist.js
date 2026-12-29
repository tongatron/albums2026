// La tua playlist: brani scelti dalle schede o da una selezione, da ascoltare, riordinare e condividere.
// Vive nel browser di chi la crea; il link condiviso contiene solo il nome e gli identificativi dei brani.
import { generiDi, scegli, con, inJson, ripulisci } from './gusti.js';
import { creaGuida } from './guida.js';
const CHIAVE = 'playlist-2026', VUOTA = 'La mia playlist', MAX = 100;
const COLORI = { main: 'Main', alt: 'Alternativa', ricerca: 'Ricerca', italia: 'Stampa italiana' };

export function creaPlaylist({ $, h, s, tip, norm, FAM, MIX, TAGLI, DISCHI, D, disco, mixOra, nomeMix, apri, zittisci }) {
  let mia = leggi(), condivisa = null, ultima = null, corrente = null, occupata = false, quanti = 20, avviata = false, mappaBrani = null;
  const audio = new Audio();
  const lista = () => (condivisa || mia).brani;

  /* ---------- dati ---------- */
  function leggi() {
    try {
      const x = JSON.parse(localStorage.getItem(CHIAVE));
      if (Array.isArray(x?.brani)) return { nome: String(x.nome || VUOTA), brani: x.brani.filter(b => b && b.i && b.t), gusti: x.gusti ? ripulisci(x.gusti, D) : null, creata: x.creata || null, modificata: x.modificata || null, scartati: Array.isArray(x.scartati) ? x.scartati.filter(id => D[id]) : [] };
    } catch {}
    return { nome: VUOTA, brani: [], gusti: null, creata: null, modificata: null, scartati: [] };
  }
  function salva() {
    mia.modificata = new Date().toISOString(); mia.creata = mia.brani.length ? mia.creata || mia.modificata : null;
    try { localStorage.setItem(CHIAVE, JSON.stringify(mia)); } catch {}
    conta();
  }
  function conta() { const n = $('#pl-n'); n.textContent = mia.brani.length || ''; n.hidden = !mia.brani.length; }
  const daApple = (r, d) => ({ i: r.trackId, a: r.artistName, t: r.trackName, al: r.collectionName, ms: r.trackTimeMillis, p: r.previewUrl, img: r.artworkUrl100, u: r.trackViewUrl, d: d?.id, g: r.primaryGenreName, rd: r.releaseDate?.slice(0, 10) });
  async function idBrani() {
    if (!mappaBrani) { const r = await fetch('data/brani.json'); if (!r.ok) throw r.status; mappaBrani = await r.json(); }
    return mappaBrani;
  }
  async function daId(ids) {
    const out = new Map();
    for (let i = 0; i < ids.length; i += 150) {
      const r = await fetch(`https://itunes.apple.com/lookup?country=IT&id=${ids.slice(i, i + 150).join(',')}`);
      if (!r.ok) throw r.status;
      for (const x of (await r.json()).results) if (x.trackId && x.previewUrl) out.set(x.trackId, x);
    }
    return out;
  }
  const stretto = x => norm(x).replace(/ /g, '');
  function discoDi(r) {
    const al = stretto(r.collectionName), ar = norm(r.artistName);
    return DISCHI.find(d => { const t = stretto(d.t.split(' / ')[0]); return t && (al === t || (t.length > 3 && al.startsWith(t))) && ar.includes(norm(d.a).split(' ').find(w => w.length > 2 && w !== 'the') || norm(d.a)); });
  }
  const famiglia = b => { const d = D[b.d]; return !d ? null : d.liste === 0 ? 'italia' : FAM.reduce((a, k) => (d.fam[k] > d.fam[a] ? k : a), FAM[0]); };

  /* ---------- selezioni pronte ---------- */
  const conMix = m => { const w = m.some(Boolean) ? m : [1, 1, 1, 1]; const v = d => FAM.reduce((a, k, i) => a + d.fam[k] * w[i], 0); return DISCHI.filter(d => v(d) > 0).sort((a, b) => v(b) - v(a) || b.liste - a.liste); };
  const conTaglio = k => DISCHI.filter(TAGLI[k][1]).sort((a, b) => b.base - a.base);
  const SCELTE = {
    mix: [() => `Il mix dei fader: ${nomeMix()}`, () => conMix(mixOra())],
    ...Object.fromEntries(MIX.map(([n, m], i) => ['m' + i, [() => n, () => conMix(m)]])),
    ponti: [() => 'Ponti fra tutti i gruppi', () => conTaglio('ponti')],
    radar: [() => 'Fuori dai radar', () => conTaglio('ricerca')],
    ita: [() => 'Dischi italiani', () => DISCHI.filter(d => d.fam.ita > 0).sort((a, b) => b.fam.ita - a.fam.ita)],
  };
  async function genera(k = $('#pl-da').value) {
    if (occupata) return;
    occupata = true; bottoneCrea(); avviso('Scelgo i brani…');
    try {
      const B = await idBrani(), gia = new Set(mia.brani.map(b => b.d)), posto = Math.min(quanti, MAX - mia.brani.length);
      const scelti = []; let saltati = 0;
      for (const d of SCELTE[k][1]()) {
        if (scelti.length >= posto) break;
        if (gia.has(d.id)) continue;
        if (B[d.id]) scelti.push(d); else saltati++;
      }
      const R = scelti.length ? await daId(scelti.map(d => B[d.id])) : new Map();
      const nuovi = scelti.map(d => R.get(B[d.id]) && { ...daApple(R.get(B[d.id]), d), o: SCELTE[k][0]() }).filter(Boolean);
      saltati += scelti.length - nuovi.length;
      if (!nuovi.length) avviso(posto <= 0 ? `La playlist è piena: ${MAX} brani.` : 'Questa selezione è finita: i suoi dischi disponibili ci sono già tutti.');
      else {
        cambia([...mia.brani, ...nuovi]);
        avviso(`${nuovi.length === 1 ? 'Aggiunto un brano' : `Aggiunti ${nuovi.length} brani, uno per disco`}.${saltati ? ` ${saltati === 1 ? 'Un disco saltato' : `${saltati} dischi saltati`}: non ne conosco un brano.` : ''}`, true);
      }
    } catch { avviso('Apple non risponde. Riprova fra poco.'); }
    occupata = false; bottoneCrea();
  }

  /* ---------- su misura ---------- */
  // Un brano ha m, il motivo, se l'ha scelto il percorso guidato. Gli altri li ha messi chi usa la pagina e non si toccano.
  const noti = new Map(); let generi = null;
  async function preparaBrani() {
    const B = await idBrani(), mancano = Object.values(B).filter(i => i && !noti.has(i));
    if (mancano.length) { const R = await daId(mancano); for (const i of mancano) noti.set(i, R.get(i) || null); generi = null; }
    generi ??= new Map(DISCHI.map(d => [d.id, generiDi(d, noti.get(B[d.id])?.primaryGenreName)]));
    return B;
  }
  const conMotivo = (x, B) => ({ ...daApple(noti.get(B[x.d.id]), x.d), m: x.motivo });
  const quantiBrani = n => n === 1 ? 'un brano' : `${n} brani`;
  async function suMisura(gusti) {
    avviso('Scelgo i brani…');
    try {
      const B = await preparaBrani(), mano = mia.brani.filter(b => !b.m), posto = Math.min(gusti.quanti, MAX - mano.length), amati = con(gusti.dischi, 1);
      if (posto <= 0) { avviso(`La playlist è piena: ${MAX} brani. Togline qualcuno e riprova.`); return false; }
      // Un disco tolto non torna, a meno di segnarlo fra quelli che piacciono e ricominciare il percorso.
      const scartati = gusti.giro ? mia.scartati : mia.scartati.filter(id => !amati.includes(id));
      const scelti = scegli({ gusti, D, generi, quanti: posto, candidati: DISCHI.filter(d => noti.get(B[d.id])), fuori: new Set([...mano.map(b => b.d), ...scartati]), prima: new Set(mia.brani.filter(b => b.m).map(b => b.d)) });
      if (!scelti.length) { avviso('Con questi gusti non trovo nessun disco. Prova a togliere qualche No.'); return false; }
      const era = mia.brani.length, senza = amati.filter(id => !noti.get(B[id]) && !mano.some(b => b.d === id)).map(id => D[id].a), altri = con(gusti.generi, 1).length ? scelti.filter(x => x.centro === false).length : 0;
      ferma(); cambia([...mano, ...scelti.map(x => conMotivo(x, B))], { gusti: structuredClone(gusti), creata: new Date().toISOString(), scartati });
      avviso([`Ho scelto ${quantiBrani(scelti.length)}, uno per disco.`, scelti.length < posto && 'Altri adatti non ne ho trovati.', altri && `${altri === 1 ? 'Uno è' : `${altri} sono`} di altri generi: di quelli che hai chiesto conosco pochi brani.`,
        mano.length && `In cima ${mano.length === 1 ? 'resta il brano che avevi' : `restano i ${mano.length} che avevi`} aggiunto tu.`, senza.length && `Non conosco un brano di ${senza.join(', ')}: puoi aggiungerlo dalla scheda del disco.`].filter(Boolean).join(' '), era > 0);
      return true;
    } catch { avviso('Apple non risponde. Riprova fra poco.'); return false; }
  }
  async function sostituisci(i, tasto) {
    tasto.disabled = true;
    try {
      const B = await preparaBrani(), k = mia.brani.findIndex(b => b.i === i), b = mia.brani[k]; if (!b) return;
      const scartati = [...new Set([...mia.scartati, b.d])], artisti = new Set(mia.brani.map(x => D[x.d]?.a));
      const [x] = scegli({ gusti: mia.gusti || guida.gusti(), D, generi, quanti: 1, soloNuovi: true, candidati: DISCHI.filter(d => noti.get(B[d.id]) && !artisti.has(d.a)), fuori: new Set(scartati) });
      if (!x) { tasto.disabled = false; return avviso('Non ho altri dischi adatti ai tuoi gusti.'); }
      const nuovo = conMotivo(x, B); if (corrente === i) ferma();
      cambia(mia.brani.with(k, nuovo), { scartati }); avviso(`“${nuovo.t}” di ${nuovo.a} al posto di “${b.t}”.`, true);
      $(`#pl li[data-i="${nuovo.i}"] .cambia`).focus();
    } catch { tasto.disabled = false; avviso('Apple non risponde. Riprova fra poco.'); }
  }
  function ricomincia() {
    const g = guida.gusti(), pieni = mia.brani.length > 0;
    ferma(); cambia([], { nome: VUOTA, gusti: null, scartati: [] }); ultima.gusti = g; guida.metti(null);
    avviso(pieni ? 'Gusti e playlist cancellati.' : 'Gusti cancellati.', true); $('#pl-guida h2').focus();
  }
  const guida = creaGuida({ box: $('#pl-guida'), h, disco, norm, FAM, DISCHI, D, apri, crea: suMisura, ricomincia, fatta: () => mia.brani.some(b => b.m),
    prepara: () => preparaBrani().then(() => generi, () => new Map(DISCHI.map(d => [d.id, generiDi(d)]))) });

  /* ---------- modifiche ---------- */
  function cambia(brani, altro = {}) { ultima = { mia: { ...mia }, gusti: null }; mia = { ...mia, ...altro, brani }; salva(); disegna(); }
  function annulla() {
    if (!ultima) return;
    const u = ultima; ultima = null; mia = { ...u.mia, nome: u.gusti ? u.mia.nome : mia.nome };
    salva(); if (u.gusti) guida.metti(u.gusti); disegna(); avviso('Annullato.');
  }
  const ha = i => mia.brani.some(b => b.i === i);
  // Restituisce se il brano ora c'è, oppure null se la playlist è piena.
  function alterna(r, d) {
    if (ha(r.trackId)) { if (corrente === r.trackId && !condivisa) ferma(); cambia(mia.brani.filter(b => b.i !== r.trackId)); return false; }
    if (mia.brani.length >= MAX) return null;
    cambia([...mia.brani, daApple(r, d)]); return true;
  }
  function togli(i) {
    const L = mia.brani, k = L.findIndex(b => b.i === i), b = L[k];
    if (corrente === i) ferma();
    cambia(L.filter(x => x.i !== i), b.m ? { scartati: [...new Set([...mia.scartati, b.d])] } : {}); avviso(`Tolto “${b.t}”.`, true);
    ($('#pl').children[Math.min(k, L.length - 2)]?.querySelector('.via') || $('#pl-crea')).focus();
  }
  const presaDi = i => $(`#pl li[data-i="${i}"] .presa`);
  function sposta(i, passo) {
    const L = [...mia.brani], k = L.findIndex(b => b.i === i), j = k + passo;
    if (j < 0 || j >= L.length) return;
    [L[k], L[j]] = [L[j], L[k]]; mia.brani = L; salva(); disegna(); presaDi(i).focus();
  }
  function trascina(e, li) {
    if (e.button) return;
    const ol = $('#pl'), presa = e.currentTarget;
    presa.setPointerCapture(e.pointerId); li.classList.add('preso');
    // Si muovono i vicini e mai la riga presa: spostarla nel DOM farebbe perdere la cattura del puntatore.
    const muovi = ev => {
      const y = ev.clientY, meta = x => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; };
      // un gesto rapido può saltare più righe in un solo evento
      while (li.previousElementSibling && y < meta(li.previousElementSibling)) ol.insertBefore(li.previousElementSibling, li.nextSibling);
      while (li.nextElementSibling && y > meta(li.nextElementSibling)) ol.insertBefore(li.nextElementSibling, li);
      if (y < 130) scrollBy(0, -14); else if (y > innerHeight - 70) scrollBy(0, 14);
    };
    const lascia = () => {
      presa.removeEventListener('pointermove', muovi); li.classList.remove('preso');
      const P = new Map(mia.brani.map(b => [String(b.i), b]));
      mia.brani = [...ol.children].map(x => P.get(x.dataset.i)); salva(); disegna(); presaDi(li.dataset.i).focus({ preventScroll: true });
    };
    presa.addEventListener('pointermove', muovi);
    presa.addEventListener('lostpointercapture', lascia, { once: true });
  }

  /* ---------- ascolto ---------- */
  const indice = () => lista().findIndex(b => b.i === corrente);
  function suona(k) {
    const b = lista()[k]; if (!b) return ferma();
    if (corrente === b.i && audio.src) { if (audio.paused) audio.play().catch(bloccato); else audio.pause(); return; }
    corrente = b.i; audio.src = b.p; audio.play().catch(bloccato); piatto();
  }
  function bloccato(e) { if (e.name !== 'AbortError') avviso('Questa anteprima non parte. Prova il brano dopo.'); }
  function ferma() { audio.pause(); audio.removeAttribute('src'); corrente = null; piatto(); }
  audio.addEventListener('play', () => { zittisci(); piatto(); });
  audio.addEventListener('pause', piatto);
  audio.addEventListener('ended', () => { const k = indice() + 1; if (k < lista().length) suona(k); else ferma(); });
  audio.addEventListener('timeupdate', () => { $('#pl-tempo').style.width = audio.duration ? 100 * audio.currentTime / audio.duration + '%' : 0; });

  /* ---------- piatto: un solco per brano, il primo al bordo ---------- */
  const PERNO = [106, 8], ASTA = 60, DIST = Math.hypot(PERNO[0] - 50, 50 - PERNO[1]);
  const angolo = r => (Math.atan2(50 - PERNO[1], 50 - PERNO[0]) - Math.acos((ASTA ** 2 + DIST ** 2 - r ** 2) / (2 * ASTA * DIST))) * 180 / Math.PI;
  const solchi = new Map();
  const gira = s('g', { class: 'gira' }), copertina = s('image', { x: 35, y: 35, width: 30, height: 30, 'clip-path': 'url(#pl-tondo)' });
  const braccio = s('g', { class: 'braccio' }, s('rect', { x: -10, y: -2.6, width: 7, height: 5.2, rx: 1 }), s('rect', { x: 0, y: -.7, width: ASTA - 3, height: 1.4 }), s('rect', { x: ASTA - 8, y: -2, width: 9, height: 4, rx: .8 }));
  function incidi() {
    const L = lista(), tot = L.reduce((a, b) => a + b.ms, 0) || 1; let fatto = 0; solchi.clear();
    gira.replaceChildren(s('circle', { cx: 50, cy: 50, r: 49.5, fill: 'var(--vinyl)', stroke: 'var(--line)', 'stroke-width': .6 }));
    if (!L.length) for (let r = 20; r < 49; r += 1.6) gira.append(s('circle', { cx: 50, cy: 50, r, fill: 'none', stroke: 'var(--groove)', 'stroke-width': .35 }));
    L.forEach((b, k) => {
      const largo = b.ms / tot * 29, r = 48 - fatto - largo / 2, f = famiglia(b); fatto += largo;
      const c = s('circle', { cx: 50, cy: 50, r, fill: 'none', stroke: f ? `var(--v-${f})` : '#a5aba6', class: 'solco' });
      const tocco = s('circle', { cx: 50, cy: 50, r, fill: 'none', stroke: 'transparent', 'stroke-width': largo, class: 'tocco' });
      tip(tocco, () => [b.t, b.a]); tocco.addEventListener('click', () => suona(k));
      gira.append(c, tocco); solchi.set(b.i, { c, r, largo });
    });
    gira.append(s('circle', { cx: 50, cy: 50, r: 15, fill: 'var(--panel)' }), copertina, s('circle', { cx: 50, cy: 50, r: 1.6, fill: 'var(--bg)' }));
  }
  function piatto() {
    if (!avviata) return;
    const L = lista(), k = indice(), b = L[k], va = !audio.paused && !!b;
    for (const [i, x] of solchi) x.c.setAttribute('stroke-width', (i === corrente ? Math.max(1.1, x.largo * .85) : Math.max(.3, Math.min(1.3, x.largo * .4))).toFixed(2));
    $('#pl-piatto').classList.toggle('va', va);
    braccio.style.transform = `rotate(${angolo(b ? solchi.get(b.i).r : 55).toFixed(2)}deg)`;
    if (b?.img) copertina.setAttribute('href', b.img.replace('100x100', '300x300')); else copertina.removeAttribute('href');
    $('#pl-ora').replaceChildren(...(b
      ? [h('b', {}, b.t), h('span', {}, b.a), b.u && h('a', { href: b.u, target: '_blank', rel: 'noopener' }, 'Apri su Apple Music')].filter(Boolean)
      : [h('b', {}, L.length ? durata(L) : 'Nessun brano'), h('span', {}, L.length ? 'Qui si ascoltano anteprime di 30 secondi' : 'Il piatto aspetta la prima traccia')]));
    if (!b) $('#pl-tempo').style.width = 0;
    const p = $('#pl-play'); p.setAttribute('aria-label', va ? 'Pausa' : 'Ascolta'); p.replaceChildren(icona(va ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2.5 17 10 5 17.5z')); p.disabled = !L.length;
    $('#pl-prima').disabled = k < 1; $('#pl-dopo').disabled = !L.length || k >= L.length - 1;
    for (const li of $('#pl').children) if (li.dataset.i) { const io = +li.dataset.i === corrente; li.classList.toggle('ora', io); li.querySelector('.suona').setAttribute('aria-pressed', io && va); }
  }
  const icona = d => s('svg', { viewBox: '0 0 20 20', width: 18, height: 18, fill: 'currentColor', 'aria-hidden': 'true' }, s('path', { d }));
  const mmss = ms => `${Math.floor(ms / 6e4)}:${String(Math.floor(ms / 1e3) % 60).padStart(2, '0')}`;
  function durata(L) { const m = Math.round(L.reduce((a, b) => a + b.ms, 0) / 6e4); return `${L.length} ${L.length === 1 ? 'brano' : 'brani'}, ${m < 60 ? m + ' min' : `${Math.floor(m / 60)} h ${m % 60} min`}`; }

  /* ---------- pagina ---------- */
  function avviso(testo, annullabile) {
    $('#pl-avviso').replaceChildren(...(testo ? [h('span', {}, testo), annullabile && h('button', { type: 'button', class: 'testo', onclick: annulla }, 'Annulla')].filter(Boolean) : []));
  }
  function bottoneCrea() { const b = $('#pl-crea'); b.disabled = occupata; b.textContent = occupata ? 'Un momento…' : `Aggiungi ${quanti} brani`; }
  function disegna() {
    if (!avviata) return;
    const L = lista(), sola = !!condivisa;
    $('#pl').replaceChildren(...(L.length ? L.map((b, k) => {
      const li = h('li', { 'data-i': b.i, class: sola ? 'sola' : null });
      li.append(...[
        !sola && h('button', { type: 'button', class: 'presa', 'aria-label': `Sposta ${b.t}, posizione ${k + 1} di ${L.length}. Trascina o usa le frecce su e giù`, onpointerdown: e => trascina(e, li), onkeydown: e => { const v = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (v) { e.preventDefault(); sposta(b.i, v); } } }, icona('M4 6h12v1.6H4zM4 9.2h12v1.6H4zM4 12.4h12V14H4z')),
        h('button', { type: 'button', class: 'suona', 'aria-pressed': 'false', onclick: () => suona(lista().findIndex(x => x.i === b.i)) },
          h('img', { src: b.img, alt: '', width: 48, height: 48, loading: 'lazy' }), h('span', {}, h('b', {}, b.t), h('small', {}, b.a))),
        D[b.d] ? h('button', { type: 'button', class: 'album', title: 'Apri la scheda del disco', onclick: () => apri(b.d) }, h('i', { class: 'f-' + famiglia(b) }), h('span', {}, D[b.d].t)) : h('span', { class: 'album' }, b.al),
        h('span', { class: 'ms' }, mmss(b.ms)),
        !sola && h('button', { type: 'button', class: 'via', 'aria-label': `Togli ${b.t}`, onclick: () => togli(b.i) }, icona('M5.2 4 10 8.8 14.8 4 16 5.2 11.2 10l4.8 4.8-1.2 1.2L10 11.2 5.2 16 4 14.8 8.8 10 4 5.2z')),
        b.m && !sola && h('p', { class: 'perche' }, h('span', {}, b.m), h('button', { type: 'button', class: 'testo cambia', 'aria-label': `Sostituisci ${b.t}`, onclick: e => sostituisci(b.i, e.currentTarget) }, 'Sostituisci')),
      ].filter(Boolean));
      return li;
    }) : [h('li', { class: 'empty' }, 'Ancora nessun brano. Rispondi alle tre domande, parti da una selezione, oppure apri un disco e premi + accanto a un brano.')]));
    const c = Object.keys(COLORI).map(k => [k, L.filter(b => famiglia(b) === k).length]).filter(x => x[1]);
    $('#pl-barra').replaceChildren(...c.map(([k, n]) => h('span', { class: 'f-' + k, style: `flex:${n}` })));
    $('#pl-gruppi').replaceChildren(...c.map(([k, n]) => h('span', {}, h('i', { class: 'f-' + k }), `${COLORI[k]} ${n}`)));
    $('#pl-sotto').hidden = !L.length; $('#pl-form').hidden = $('#pl-guida').hidden = sola; $('#pl-svuota').hidden = sola;
    $('#pl-nome').value = (condivisa || mia).nome; $('#pl-nome').readOnly = sola;
    $('#pl-cond').hidden = !sola; $('#pl-lead').hidden = sola; $('#pl-titolo').textContent = sola ? 'Playlist condivisa' : 'La tua playlist';
    if (sola) $('#pl-cond').replaceChildren(h('p', {}, `“${condivisa.nome}” è una playlist condivisa con te.`), h('button', { type: 'button', class: 'pieno', onclick: tieni, disabled: !L.length }, 'Aggiungi alla mia'), h('button', { type: 'button', class: 'quiet', onclick: chiudiCondivisa }, 'Vai alla mia'));
    guida.disegna(); incidi(); piatto();
  }

  /* ---------- condivisione ---------- */
  function link() {
    const p = condivisa || mia, u = new URL(location.origin + location.pathname);
    u.searchParams.set('playlist', p.brani.map(b => b.i.toString(36)).join('.'));
    if (p.nome !== VUOTA) u.searchParams.set('nome', p.nome);
    u.hash = '#/playlist'; return u.href;
  }
  async function copia(testo, fatto) {
    try { await navigator.clipboard.writeText(testo); avviso(fatto); }
    catch { const t = h('textarea', { readonly: true, rows: 3, 'aria-label': 'Testo da copiare' }); t.value = testo; $('#pl-avviso').replaceChildren(h('span', {}, 'Copia da qui:'), t); t.select(); }
  }
  function csv() {
    const q = x => `"${String(x).replaceAll('"', '""')}"`, p = condivisa || mia;
    const testo = [['Track name', 'Artist name', 'Album'], ...p.brani.map(b => [b.t, b.a, b.al])].map(r => r.map(q).join(',')).join('\r\n');
    scarica(testo, 'text/csv;charset=utf-8', 'csv');
  }
  function json() {
    const p = condivisa || mia;
    scarica(JSON.stringify(inJson({ ...p, gusti: p.brani.some(b => b.m) ? p.gusti : null }, D), null, 2), 'application/json', 'json');
  }
  function scarica(testo, tipo, est) {
    const u = URL.createObjectURL(new Blob([testo], { type: tipo }));
    h('a', { href: u, download: (norm((condivisa || mia).nome).replace(/ /g, '-') || 'playlist') + '.' + est }).click(); setTimeout(() => URL.revokeObjectURL(u), 1e3);
  }
  function chiudiCondivisa() {
    ferma(); condivisa = null; const u = new URL(location); u.searchParams.delete('playlist'); u.searchParams.delete('nome'); history.replaceState(null, '', u); avviso(''); disegna();
  }
  function tieni() {
    const c = condivisa, nuovi = c.brani.filter(b => !ha(b.i)).slice(0, MAX - mia.brani.length);
    if (!mia.brani.length && mia.nome === VUOTA) mia.nome = c.nome;
    chiudiCondivisa(); cambia([...mia.brani, ...nuovi]);
    avviso(nuovi.length ? `${nuovi.length === 1 ? 'Aggiunto un brano' : `Aggiunti ${nuovi.length} brani`} alla tua playlist.` : 'Avevi già tutti questi brani.', nuovi.length > 0);
  }
  async function apriCondivisa() {
    const q = new URLSearchParams(location.search), ids = [...new Set((q.get('playlist') || '').split('.').filter(x => /^[0-9a-z]{3,10}$/.test(x)).map(x => parseInt(x, 36)))].slice(0, MAX);
    if (!ids.length) return;
    condivisa = { nome: (q.get('nome') || 'Playlist').slice(0, 60), brani: [] }; disegna(); avviso('Carico i brani…');
    try {
      const [R, B] = await Promise.all([daId(ids), idBrani().catch(() => ({}))]), inv = new Map(Object.entries(B).map(([d, i]) => [i, d]));
      if (!condivisa) return;
      condivisa.brani = ids.filter(i => R.has(i)).map(i => daApple(R.get(i), D[inv.get(i)] || discoDi(R.get(i))));
      const persi = ids.length - condivisa.brani.length;
      avviso(persi ? `${persi === 1 ? 'Un brano non è' : `${persi} brani non sono`} più su Apple Music.` : ''); disegna();
    } catch { avviso('Apple non risponde. Ricarica la pagina fra poco.'); }
  }

  /* ---------- avvio ---------- */
  function mostra() {
    avviata = true;
    $('#pl-piatto').append(s('svg', { viewBox: '-1 -4 120 105', 'aria-hidden': 'true' }, s('clipPath', { id: 'pl-tondo' }, s('circle', { cx: 50, cy: 50, r: 15 })), gira, s('g', { transform: `translate(${PERNO})` }, s('circle', { r: 6, class: 'perno' }), braccio)));
    $('#pl-quanti').append(...[10, 20, 30].map(n => h('button', { type: 'button', 'aria-pressed': n === quanti ? 'true' : 'false', onclick: e => { quanti = n; for (const b of $('#pl-quanti').children) b.setAttribute('aria-pressed', b === e.currentTarget); bottoneCrea(); } }, n)));
    $('#pl-form').addEventListener('submit', e => { e.preventDefault(); genera(); });
    $('#pl-play').addEventListener('click', () => suona(Math.max(0, indice())));
    $('#pl-prima').append(icona('M4 3h2.4v14H4zM17 3v14L7 10z')); $('#pl-prima').addEventListener('click', () => suona(indice() - 1));
    $('#pl-dopo').append(icona('M13.6 3H16v14h-2.4zM3 3l10 7-10 7z')); $('#pl-dopo').addEventListener('click', () => suona(indice() + 1));
    $('#pl-nome').addEventListener('input', e => { if (!condivisa) { mia.nome = e.target.value.trim() || VUOTA; salva(); } });
    $('#pl-link').addEventListener('click', () => copia(link(), 'Link copiato: chi lo apre vede questa playlist.'));
    $('#pl-elenco').addEventListener('click', () => copia(lista().map(b => `${b.a} - ${b.t}`).join('\n'), 'Elenco copiato.'));
    $('#pl-json').addEventListener('click', json);
    $('#pl-csv').addEventListener('click', csv);
    $('#pl-svuota').addEventListener('click', () => { ferma(); cambia([], { gusti: null, scartati: [] }); avviso('Playlist svuotata. I tuoi gusti restano salvati.', true); });
    bottoneCrea(); disegna(); apriCondivisa();
  }
  // Le voci del menu si riscrivono a ogni visita: il nome del mix segue i fader.
  function entra() {
    if (!avviata) mostra();
    const m = $('#pl-da'), v = m.value, doppia = MIX.findIndex(x => x[0] === nomeMix()); // il mix attuale non compare due volte
    m.replaceChildren(...Object.entries(SCELTE).filter(([k]) => k !== 'm' + doppia).map(([k, x]) => h('option', { value: k }, x[0]())));
    m.value = v && v !== 'm' + doppia ? v : 'mix';
  }
  conta();
  return { entra, ha, alterna, pausa: () => audio.pause(), daMix: () => { if (condivisa) chiudiCondivisa(); $('#pl-da').value = 'mix'; return genera('mix'); } };
}
