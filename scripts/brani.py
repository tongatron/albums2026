#!/usr/bin/env python3
"""Sceglie un brano per disco su Apple Music e lo scrive in data/brani.json.

Uso: python3 scripts/brani.py        (dopo build.py; riprende da dove era rimasto)
Il valore 0 vuol dire cercato e non trovato. Apple accetta circa 20 ricerche
al minuto: per questo si fa qui, una volta, e non nel browser di chi visita.
I codici Apple degli artisti si prendono da Wikidata, dove ci sono: cosi la
maggior parte dei dischi si trova senza passare dalla ricerca.
"""
import json, math, pathlib, re, time, unicodedata, urllib.error, urllib.parse, urllib.request
D = pathlib.Path(__file__).resolve().parent.parent / 'data'
A = json.loads((D / 'albums.json').read_text())
F = {f['id']: f for f in json.loads((D / 'fonti.json').read_text())}
OUT = D / 'brani.json'
fatti = json.loads(OUT.read_text()) if OUT.exists() else {}
PROFONDITA = 100  # la playlist non supera i 100 brani
PAUSA = 3.3

def n(s):
    s = s.lower().replace('$', 's').replace('ø', 'o').replace('ł', 'l')
    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c))
    return ' '.join(re.sub(r'[^\w]+', ' ', s).split())
def k(s): return n(s).replace(' ', '')

# stesso punteggio della pagina, per cercare prima i dischi piu in alto
punti = lambda r: max(0, 100 * (1 - math.log(r) / math.log(101)))
for f in F.values():
    f['media'] = sum(punti(i + 1) for i in range(len(f['items']))) / len(f['items'])
quante = {}
for f in F.values(): quante[f['family']] = quante.get(f['family'], 0) + 1
for a in A:
    a['v'] = dict.fromkeys(quante, 0)
    for i, r in a['p'].items():
        a['v'][F[i]['family']] += (punti(r) if F[i]['ranked'] else F[i]['media']) / quante[F[i]['family']]
GRUPPI = [('main', 'alt', 'ricerca', 'italia'), ('ricerca',), ('alt', 'ricerca'), ('main',), ('alt',), ('italia',), ('ita',)]
posto = {}
for g in GRUPPI:
    v = lambda a: sum(a['v'][x] for x in g)
    for i, a in enumerate(sorted((a for a in A if v(a) > 0), key=v, reverse=True)):
        posto[a['id']] = min(i, posto.get(a['id'], 10 ** 6))
coda = [a for a in sorted(A, key=lambda a: posto[a['id']]) if posto[a['id']] < PROFONDITA and a['id'] not in fatti]

def wikidata(nomi):
    out = {}
    for i in range(0, len(nomi), 130):
        val = ' '.join(f'{json.dumps(x, ensure_ascii=False)}@{l}' for x in nomi[i:i + 130] for l in ('en', 'mul', 'it'))
        q = 'SELECT DISTINCT ?l ?id WHERE { VALUES ?l { ' + val + ' } ?x rdfs:label ?l ; wdt:P2850 ?id }'
        r = urllib.request.Request('https://query.wikidata.org/sparql', urllib.parse.urlencode({'query': q}).encode(), {'Accept': 'application/sparql-results+json', 'User-Agent': 'python-script/1.0'})
        try: righe = json.load(urllib.request.urlopen(r, timeout=50))['results']['bindings']
        except (OSError, ValueError) as e: print('Wikidata non risponde:', e, flush=True); continue
        for b in righe: out.setdefault(b['l']['value'], set()).add(b['id']['value'])
    return out

ultima = 0
def api(u, cerca=False):
    global ultima
    for giro in range(8):
        if cerca:
            time.sleep(max(0, ultima + PAUSA - time.time())); ultima = time.time()
        try:
            return json.load(urllib.request.urlopen('https://itunes.apple.com/' + u, timeout=12))['results']
        except urllib.error.HTTPError as e:
            if e.code not in (403, 429): return []
            time.sleep(65)  # limite superato: si aspetta che la finestra di un minuto si svuoti
        except (OSError, ValueError):
            time.sleep(3)
    raise SystemExit('Apple non risponde: rilancia piu tardi, si riprende da qui.')

def trova(a):
    titolo = a['t'].split(' / ')[0].replace('’', "'"); t = k(titolo); art = n(a['a'])
    if not t: return 0
    parola = next((w for w in art.split() if len(w) > 2 and w != 'the'), art)
    def suo(r):
        c = re.sub(r'\s*-\s*(EP|Single)$|\s*[\(\[].*?[\)\]]', '', r.get('collectionName', ''))
        ok = k(c) == t if len(t) < 5 else k(r.get('collectionName', '')).startswith(t)
        return ok and parola in n(r.get('artistName', '')) and int(r.get('releaseDate', '0')[:4]) >= 2025
    def scegli(rs):
        b = [r for r in rs if r.get('trackId') and r.get('previewUrl') and suo(r)]
        return next((r['trackId'] for r in b if r['trackTimeMillis'] >= 90000), b[0]['trackId'] if b else 0)
    for chi in sorted(ARTISTI.get(a['a'].replace('’', "'"), ()))[:3]:
        if not chi.isdigit(): continue
        time.sleep(.4)
        if b := scegli(api(f'lookup?id={chi}&entity=song&country=IT&limit=200')): return b  # i brani piu ascoltati dell'artista
        al = next((r for r in api(f'lookup?id={chi}&entity=album&country=IT&sort=recent&limit=40') if r.get('collectionId') and suo(r)), None)
        if al and (b := scegli(api(f"lookup?id={al['collectionId']}&entity=song&country=IT"))): return b
    if SOLO_WIKIDATA: return None
    rs = api('search?entity=song&country=IT&limit=40&term=' + urllib.parse.quote(a['a'].replace('’', "'") + ' ' + titolo), True)
    if b := scegli(rs): return b
    # la ricerca salta alcuni dischi: si passa dal catalogo recente dell'artista
    chi = next((r['artistId'] for r in rs if k(r.get('artistName', '')) == k(a['a']) and r.get('artistId')), None)
    if not chi:
        chi = next((r['artistId'] for r in api('search?entity=musicArtist&country=IT&limit=4&term=' + urllib.parse.quote(a['a'].replace('’', "'")), True) if k(r['artistName']) == k(a['a'])), None)
    if not chi: return 0
    al = next((r for r in api(f'lookup?id={chi}&entity=album&country=IT&sort=recent&limit=40') if r.get('collectionId') and suo(r)), None)
    return scegli(api(f"lookup?id={al['collectionId']}&entity=song&country=IT")) if al else 0

print(len(coda), 'dischi da cercare,', len(fatti), 'gia fatti', flush=True)
ARTISTI = wikidata(sorted({a['a'].replace('’', "'") for a in coda}))
print(len(ARTISTI), 'artisti con codice Apple su Wikidata', flush=True)
t0 = time.time()
# due giri: prima chi ha il codice, poi il resto con la ricerca, che e lenta
giri = [(True, a) for a in coda if a['a'].replace('’', "'") in ARTISTI] + [(False, a) for a in coda]
for i, (SOLO_WIKIDATA, a) in enumerate(giri, 1):
    if a['id'] in fatti: continue
    b = trova(a)
    if b is None: continue
    fatti[a['id']] = b
    OUT.write_text(json.dumps(fatti, ensure_ascii=False, separators=(',', ':')))
    if i % 50 == 0: print(i, 'cercati,', sum(map(bool, fatti.values())), 'trovati,', int(time.time() - t0), 's', flush=True)
print('Fine:', sum(map(bool, fatti.values())), 'trovati su', len(fatti))
