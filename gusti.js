// La playlist su misura: dai gusti ai dischi, con il motivo di ogni scelta.
// Qui non c'è niente della pagina: solo calcoli sui dati, da provare anche senza browser.

/* ---------- generi ---------- */
export const GENERI = {
  pop: 'Pop', alt: 'Alternative e indie', rock: 'Rock e punk', ele: 'Elettronica e club', amb: 'Ambient e sperimentale', hip: 'Hip hop',
  soul: 'R&B, soul e funk', jazz: 'Jazz', folk: 'Folk, country e cantautori', metal: 'Metal e hardcore', mondo: 'Suoni dal mondo', ita: 'Dischi italiani',
};
// Etichette di MusicBrainz e di Apple Music: per ognuna vale la prima regola che la riconosce.
const REGOLE = [
  ['ele', /digital hardcore/], ['hip', /hip[ -]?hop|\brap\b|\btrap\b|grime|drill/], ['metal', /metal|hardcore|mathcore|sludge|doom/], ['jazz', /jazz/],
  ['mondo', /desert blues|tishoumaren|worldwide|mondo|latin|reggae|afro|africa|brasil/], ['soul', /r&b|soul|funk|gospel/],
  ['folk', /country|bluegrass|americana|folk|singer|cantautor|\btrad|\bacoustic|blues/], ['pop', /alternative pop/],
  ['alt', /indie(?!tronica)|alternativ|shoegaze|dream pop|jangle|slacker|lo-fi|neo-psychedelia|dark wave/], ['rock', /rock|punk|grunge/],
  ['amb', /ambient|drone|experimental|sperimental|avant|improvis|electroacoustic|tape music|minimalism|classica|classical|strumental|hauntology/],
  ['pop', /pop|disco/], ['ele', /electro|elettro|tronica|techno|house|dance|\bidm\b|\bebm\b|\bedm\b|dubstep|\bdub\b|downtempo|industrial|jungle|bass/],
];
// Alcune liste sono già di genere: esserci dentro è un'informazione.
const LISTE_DI_GENERE = { 'p4k-electronic': 'ele', bandcamp: 'ele', ra: 'ele', acl: 'amb', treble: 'amb' };

export function generiDi(d, apple) {
  const out = new Set();
  for (const x of [...(d.g || []), apple].filter(Boolean)) { const r = REGOLE.find(([, re]) => re.test(x.toLowerCase())); if (r) out.add(r[0]); }
  for (const id in d.p) if (LISTE_DI_GENERE[id]) out.add(LISTE_DI_GENERE[id]);
  if (d.cnt.ita) out.add('ita');
  return out;
}

/* ---------- gusti ---------- */
export const CRITICA = [
  ['Vai sul sicuro', 'I dischi più votati dalle testate.'],
  ['Un po’ e un po’', 'Titoli condivisi e scoperte, mescolati.'],
  ['Fuori dai radar', 'Dischi che poche liste citano, ma in alto.'],
];
export const LUNGHEZZE = [10, 20, 30, 50];
export const nuovi = () => ({ generi: {}, dischi: {}, critica: 1, quanti: 20, giro: 0 });

// Quello che si rilegge dal browser può essere vecchio o rovinato: si tiene solo ciò che ha senso.
export function ripulisci(x, D) {
  const g = nuovi(); if (!x || typeof x !== 'object') return g;
  for (const [k, da] of [['generi', GENERI], ['dischi', D]]) for (const [id, v] of Object.entries(x[k] || {})) if (Object.hasOwn(da, id) && (v === 1 || v === -1)) g[k][id] = v;
  if (CRITICA[x.critica]) g.critica = x.critica;
  if (LUNGHEZZE.includes(x.quanti)) g.quanti = x.quanti;
  if (Number.isInteger(x.giro) && x.giro > 0) g.giro = x.giro;
  return g;
}
export const con = (voci, segno) => Object.keys(voci).filter(k => voci[k] === segno);
export const vuoti = g => !Object.keys(g.generi).length && !Object.keys(g.dischi).length;

/* ---------- somiglianza: due dischi si somigliano se piacciono alle stesse liste ---------- */
// Una lista corta dice di più di una lunga: 10 dischi scelti pesano più di 100.
const peso = p => p.pt / 100 * Math.log(800 / p.f.items.length) + .15;
const vettore = d => (d.vet ??= new Map(d.pos.map(p => [p.f, peso(p)])));
const lungo = v => Math.sqrt([...v.values()].reduce((a, x) => a + x * x, 0));
export function vicini(a, b) {
  const A = vettore(a), B = vettore(b), liste = []; let x = 0;
  for (const [f, v] of A) if (B.has(f)) { x += v * B.get(f); liste.push([f, v * B.get(f)]); }
  return { v: x && x / (lungo(A) * lungo(B)), liste: liste.sort((p, q) => q[1] - p[1]).map(l => l[0]) };
}

/* ---------- motivi ---------- */
const nomeLista = f => f.family === 'ita' ? `${f.name} (dischi italiani)` : f.name;
const elenco = v => v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} e ${v.at(-1)}`;
export function critica(d) {
  const pos = d.liste ? d.pos.filter(p => p.f.family !== 'ita') : d.pos, n = pos.length, tipo = d.liste ? '' : ' di dischi italiani';
  const top = pos.filter(p => p.f.ranked).sort((a, b) => a.r - b.r || b.f.items.length - a.f.items.length)[0];
  const dove = top ? `${top.r === 1 ? 'primo' : `n. ${top.r}`} per ${top.f.name}` : `scelto da ${elenco(pos.slice(0, 2).map(p => p.f.name))}`;
  return n === 1 ? `In una sola lista${tipo}: ${dove}` : `In ${n} liste${tipo}: ${dove}`;
}

/* ---------- scelta ---------- */
// Numero fra 0 e 1 che dipende solo dal testo: stesso giro, stessa playlist.
export function caso(x) {
  let n = 2166136261;
  for (const c of x) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  n = Math.imul(n ^ n >>> 15, 2246822507); n = Math.imul(n ^ n >>> 13, 3266489909);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
}
const percentili = (v, val) => new Map([...v].sort((a, b) => val(a) - val(b)).map((d, i, t) => [d.id, t.length > 1 ? i / (t.length - 1) : 1]));

/**
 * candidati: dischi di cui si conosce un brano. generi: Map id -> Set di chiavi di GENERI.
 * fuori: dischi da non proporre. prima: dischi della playlist precedente, da cambiare se si può.
 * Restituisce [{ d, motivo }] nell'ordine di ascolto.
 */
export function scegli({ gusti, D, candidati, generi, quanti = gusti.quanti, fuori = new Set(), prima = new Set(), soloNuovi = false }) {
  const si = new Set(con(gusti.generi, 1)), no = new Set(con(gusti.generi, -1));
  const amati = con(gusti.dischi, 1).map(id => D[id]).filter(Boolean), odiati = con(gusti.dischi, -1).map(id => D[id]).filter(Boolean);
  const artistiNo = new Set(odiati.map(d => d.a)), artistiSi = new Map(amati.map(d => [d.a, d]));
  const G = d => generi.get(d.id) || new Set();
  // Dai dischi amati si ricavano i generi, ma contano meno di quelli scelti a mano.
  const indiretti = new Map(); for (const d of amati) for (const k of G(d)) if (!si.has(k) && !no.has(k) && !indiretti.has(k)) indiretti.set(k, d);

  const liberi = candidati.filter(d => !fuori.has(d.id));
  const miei = soloNuovi ? [] : liberi.filter(d => gusti.dischi[d.id] === 1).slice(0, quanti);
  const altri = liberi.filter(d => !gusti.dischi[d.id] && !artistiNo.has(d.a) && ![...G(d)].some(k => no.has(k)));
  const noti = percentili(altri.filter(d => d.liste), d => d.base), itaNoti = percentili(altri.filter(d => !d.liste), d => d.fam.ita);

  const voci = altri.map(d => {
    const gen = [...G(d)].find(k => si.has(k)), ind = [...G(d)].find(k => indiretti.has(k));
    const sim = amati.map(x => ({ x, ...vicini(d, x) })).sort((a, b) => b.v - a.v), contro = Math.max(0, ...odiati.map(x => vicini(d, x).v));
    const consenso = noti.get(d.id) ?? .65 * (itaNoti.get(d.id) ?? 0), n = d.liste || d.cnt.ita;
    const scoperta = Math.max(...d.pos.map(p => p.pt)) / 100 * Math.max(0, 1 - (n - 1) / 6);
    const daGenere = gen ? 1.5 : ind ? .45 : 0, daVicini = sim.length ? .9 * (.65 * sim[0].v + .35 * sim.reduce((a, s) => a + s.v, 0) / sim.length) : 0, stesso = artistiSi.get(d.a);
    let punti = daGenere + daVicini + (stesso ? .8 : 0) - .7 * contro + .9 * [consenso, (consenso + scoperta) / 2, scoperta][gusti.critica];
    if (gusti.giro) punti += .6 * caso(d.id + '/' + gusti.giro) - (prima.has(d.id) ? .5 : 0);
    const perche = stesso ? `Stesso artista di ${stesso.t}, che ti piace`
      : gen && daVicini < .3 ? `${GENERI[gen]}, come hai chiesto`
      : sim[0]?.v > .2 ? `${gen ? `${GENERI[gen]}, e p` : 'P'}iace a ${elenco(sim[0].liste.slice(0, 2).map(nomeLista))}, come ${sim[0].x.a}`
      : gen ? `${GENERI[gen]}, come hai chiesto`
      : ind ? `${GENERI[ind]}, come ${indiretti.get(ind).a}`
      : '';
    return { d, punti, tipo: gen || ind || [...G(d)][0] || '', centro: !!gen, motivo: [perche, critica(d)].filter(Boolean).join('. ') + '.' };
  });

  // Un disco alla volta: chi ripete il genere appena sentito, o uno già molto presente, scende un po'.
  const scelti = [], artisti = new Set(miei.map(d => d.a)), conta = {}, posti = quanti - miei.length;
  while (scelti.length < posti) {
    let top = null, max = -Infinity;
    for (const v of voci) {
      if (v.preso || artisti.has(v.d.a)) continue;
      const p = v.punti - (v.tipo && v.tipo === scelti.at(-1)?.tipo ? .15 : 0) - .8 * (conta[v.tipo] || 0) / posti;
      if (p > max) { max = p; top = v; }
    }
    if (!top) break;
    top.preso = true; artisti.add(top.d.a); conta[top.tipo] = (conta[top.tipo] || 0) + 1; scelti.push(top);
  }
  // I dischi amati si distribuiscono lungo la scaletta, il primo in apertura.
  const tot = miei.length + scelti.length, posto = new Set(miei.map((_, i) => Math.floor(i * tot / miei.length))), out = [];
  let a = 0, b = 0;
  for (let i = 0; i < tot; i++) out.push(posto.has(i) ? { d: miei[a], motivo: `L’hai scelto tu. ${critica(miei[a++])}.` } : { d: scelti[b].d, motivo: scelti[b].motivo, centro: scelti[b++].centro });
  return out;
}

/* ---------- dischi da giudicare ---------- */
// Prima i più noti dei generi scelti, poi i più amati di ogni gruppo di testate: così si parte da nomi che si possono conoscere.
export function daGiudicare({ gusti, dischi, generi, FAM, quanti }) {
  const si = con(gusti.generi, 1), no = new Set(con(gusti.generi, -1)), G = d => generi.get(d.id) || new Set();
  const buoni = dischi.filter(d => ![...G(d)].some(k => no.has(k))), file = [];
  for (const k of si) file.push(buoni.filter(d => G(d).has(k)).sort((a, b) => b.base - a.base || b.fam.ita - a.fam.ita));
  if (si.length < 3) for (const k of FAM) file.push(buoni.filter(d => d.fam[k]).sort((a, b) => b.fam[k] - a.fam[k]));
  const out = new Set();
  for (let i = 0; out.size < quanti && file.some(f => i < f.length); i++) for (const f of file) if (f[i] && out.size < quanti) out.add(f[i]);
  return [...out];
}

/* ---------- a parole ---------- */
export function riassunto(g, D) {
  const frase = (t, v, uno = t) => v.length ? `${v.length > 1 ? t : uno} ${elenco(v)}.` : '', nomi = (s, max) => { const v = con(g.dischi, s).map(id => D[id].a); return v.length > max ? [...v.slice(0, max), `altri ${v.length - max}`] : v; };
  return [frase('Ti piacciono', [...con(g.generi, 1).map(k => GENERI[k]), ...nomi(1, 4)], 'Ti piace'), frase('Lasci fuori', [...con(g.generi, -1).map(k => GENERI[k]), ...nomi(-1, 3)]), `${CRITICA[g.critica][0]}, ${g.quanti} brani.`].filter(Boolean).join(' ');
}

/* ---------- esportazione ---------- */
export function inJson(p, D, ora = new Date()) {
  const g = p.gusti, disco = id => ({ disco: id, artista: D[id].a, titolo: D[id].t });
  return {
    formato: 'dischi-2026/playlist', versione: 1,
    nome: p.nome, creata: p.creata || null, modificata: p.modificata || null, esportata: ora.toISOString(),
    preferenze: g ? {
      generi_preferiti: con(g.generi, 1).map(k => GENERI[k]), generi_esclusi: con(g.generi, -1).map(k => GENERI[k]),
      dischi_piaciuti: con(g.dischi, 1).filter(id => D[id]).map(disco), dischi_non_piaciuti: con(g.dischi, -1).filter(id => D[id]).map(disco),
      critica: CRITICA[g.critica][0], brani_richiesti: g.quanti,
    } : null,
    brani: p.brani.map((b, i) => {
      const d = D[b.d], mb = d?.g?.length;
      return {
        posizione: i + 1, artista: b.a, titolo: b.t, disco: d?.t ?? b.al ?? null,
        uscita_disco: d?.d ?? null, uscita_brano: b.rd ?? null,
        generi: mb ? d.g : b.g ? [b.g] : [], fonte_generi: mb ? 'MusicBrainz' : b.g ? 'Apple Music' : null,
        durata_secondi: Math.round(b.ms / 1000),
        origine: b.m ? 'playlist su misura' : b.o ? `selezione: ${b.o}` : 'aggiunto a mano', motivo: b.m ?? null,
        identificativi: { disco: b.d ?? null, musicbrainz_release_group: d?.mb ?? null, apple_music_brano: b.i },
        link: b.u ?? null,
      };
    }),
  };
}
