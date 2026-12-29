// Il percorso in tre passi che raccoglie i gusti. I gusti restano nel browser, come la playlist.
import { GENERI, CRITICA, LUNGHEZZE, nuovi, ripulisci, vuoti, con, daGiudicare, riassunto } from './gusti.js';
const CHIAVE = 'gusti-2026', PASSI = 3;

/**
 * prepara(): Map id -> generi. crea(gusti): genera la playlist, vero se riesce.
 * fatta(): vero se nella playlist ci sono brani scelti dal percorso.
 */
export function creaGuida({ box, h, disco, norm, FAM, DISCHI, D, apri, prepara, crea, fatta, ricomincia }) {
  let gusti = leggi(), passo = 0, mostrati = 12, occupata = false; // passo 0: percorso chiuso
  function leggi() { try { return ripulisci(JSON.parse(localStorage.getItem(CHIAVE)), D); } catch { return nuovi(); } }
  function salva() { try { localStorage.setItem(CHIAVE, JSON.stringify(gusti)); } catch {} }
  const bottone = (testo, classe, fn, x = {}) => h('button', { type: 'button', class: classe, onclick: fn, ...x }, testo);

  /* ---------- sì e no ---------- */
  function giudizio(voci, k, nome) {
    const b = [[1, 'Sì', 'mi piace'], [-1, 'No', 'non mi piace']].map(([v, t, a]) => bottone(t, '', () => { if (voci[k] === v) delete voci[k]; else voci[k] = v; salva(); segna(); }, { 'aria-label': `${nome}: ${a}` }));
    const segna = () => b.forEach((x, i) => x.setAttribute('aria-pressed', voci[k] === (i ? -1 : 1)));
    segna(); return h('span', { class: 'sino' }, b);
  }
  const voceDisco = d => h('li', {}, h('button', { type: 'button', class: 'mini', title: 'Apri la scheda del disco', onclick: () => apri(d.id) }, disco(d), h('span', {}, h('b', {}, d.a), h('small', {}, d.t))), giudizio(gusti.dischi, d.id, `${d.a}, ${d.t}`));

  /* ---------- passi ---------- */
  const PAGINE = {
    1: () => ['Che musica ti piace?', 'Segna solo i generi che contano: quelli con il No restano fuori dalla playlist.',
      h('ul', { class: 'scelte' }, Object.entries(GENERI).map(([k, t]) => h('li', {}, h('span', {}, t), giudizio(gusti.generi, k, t))))],
    2: () => {
      const lista = h('ul', { class: 'scelte dischi' }, h('li', { class: 'note' }, 'Preparo i dischi…')), altri = bottone('Mostrane altri', 'quiet', () => { mostrati += 12; elenca(); });
      const cerca = h('input', { type: 'search', placeholder: 'Cerca un artista o un disco', autocomplete: 'off', 'aria-label': 'Cerca un artista o un disco', oninput: () => elenca() });
      let G = null, base = [];
      const elenca = () => {
        if (!G) return;
        const q = norm(cerca.value), dati = [...con(gusti.dischi, 1), ...con(gusti.dischi, -1)].map(id => D[id]);
        base = q ? DISCHI.filter(d => d.cerca.includes(q)).slice(0, 12) : [...new Set([...dati, ...daGiudicare({ gusti, dischi: DISCHI, generi: G, FAM, quanti: mostrati })])];
        altri.hidden = !!q || mostrati > 48;
        lista.replaceChildren(...(base.length ? base.map(voceDisco) : [h('li', { class: 'note' }, 'Nessun disco con questo nome fra quelli in classifica.')]));
      };
      prepara().then(g => { G = g; elenca(); });
      return ['Quali di questi dischi ti piacciono?', 'Bastano due o tre risposte. Se non li conosci, cercane altri o vai avanti.', h('div', { class: 'search' }, cerca), lista, altri];
    },
    3: () => {
      const gruppo = (nome, voci, ora, fn, classe) => { const g = h('div', { class: classe, role: 'group', 'aria-label': nome }, voci.map(([v, ...t]) => bottone(t.length > 1 ? [h('b', {}, t[0]), h('small', {}, t[1])] : t[0], '', e => { fn(v); salva(); for (const b of g.children) b.setAttribute('aria-pressed', b === e.currentTarget); }, { 'aria-pressed': String(v === ora) }))); return g; };
      return ['Quanto vuoi rischiare?', 'Decidi se seguire la critica o cercare dischi meno noti, e quanti brani vuoi.',
        gruppo('Quanto seguire la critica', CRITICA.map((c, i) => [i, ...c]), gusti.critica, v => (gusti.critica = v), 'rischio'),
        h('div', { class: 'quanti' }, h('span', {}, 'Quanti brani'), gruppo('Quanti brani', LUNGHEZZE.map(n => [n, n]), gusti.quanti, v => (gusti.quanti = v), 'cuts'))];
    },
  };
  function vai(n) {
    passo = n; disegna();
    const t = box.querySelector('h2'); t.focus({ preventScroll: true }); if (box.getBoundingClientRect().top < 56) box.scrollIntoView();
  }
  async function genera(rigenera) {
    if (occupata) return;
    occupata = true; const b = box.querySelector('.pieno'), prima = gusti.giro; b.disabled = true; b.textContent = 'Un momento…';
    gusti.giro = rigenera ? gusti.giro + 1 : 0;
    const ok = await crea(gusti);
    if (ok) { if (!rigenera) passo = 0; } else gusti.giro = prima;
    salva(); occupata = false; disegna(); if (ok && !rigenera) box.scrollIntoView();
    box.querySelector('h2').focus({ preventScroll: true });
  }

  /* ---------- pagina ---------- */
  function disegna() {
    const titolo = t => h('h2', { tabindex: -1 }, t), daCapo = () => bottone('Ricomincia da capo', 'quiet', ricomincia);
    if (passo) {
      const [t, sotto, ...corpo] = PAGINE[passo]();
      box.replaceChildren(h('div', { class: 'passo' }, h('p', { class: 'note' }, `Passo ${passo} di ${PASSI}`), bottone('Chiudi', 'quiet', () => vai(0))), titolo(t), h('p', { class: 'note' }, sotto), ...corpo,
        h('div', { class: 'avanti' }, passo > 1 && bottone('Indietro', 'quiet', () => vai(passo - 1)), passo < PASSI ? bottone('Avanti', 'pieno', () => vai(passo + 1)) : bottone('Crea la playlist', 'pieno', () => genera(false))));
    } else if (fatta()) box.replaceChildren(titolo('Su misura per te'), h('p', {}, riassunto(gusti, D)), h('div', { class: 'avanti' }, bottone('Rigenera', 'pieno', () => genera(true)), bottone('Cambia gusti', 'quiet', () => vai(1)), daCapo()));
    else if (!vuoti(gusti)) box.replaceChildren(titolo('Riprendi da dove eri'), h('p', {}, `I tuoi gusti sono salvati. ${riassunto(gusti, D)}`), h('div', { class: 'avanti' }, bottone('Continua', 'pieno', () => vai(1)), daCapo()));
    else box.replaceChildren(titolo('Una playlist su misura'), h('p', {}, 'Tre domande sui tuoi gusti, poi scelgo un brano per disco e ti dico perché. Alla fine puoi togliere, sostituire e riordinare.'), h('div', { class: 'avanti' }, bottone('Comincia', 'pieno', () => vai(1))));
  }
  return { disegna: () => { if (!passo && !occupata) disegna(); }, gusti: () => structuredClone(gusti), metti: g => { gusti = g ? structuredClone(g) : nuovi(); passo = 0; mostrati = 12; salva(); disegna(); } };
}
