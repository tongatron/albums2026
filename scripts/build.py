#!/usr/bin/env python3
"""Unisce le liste di data/fonti.json in data/albums.json.

Uso: python3 scripts/build.py
Ogni lista resta com'e in fonti.json; qui si riconoscono solo le varianti
di scrittura dello stesso disco. I punteggi li calcola la pagina.
"""
import json, re, unicodedata, collections, pathlib
D = pathlib.Path(__file__).resolve().parent.parent / 'data'
S = json.loads((D / 'fonti.json').read_text())
META = json.loads((D / 'meta.json').read_text()) if (D / 'meta.json').exists() else {}
FIX = json.loads((D / 'correzioni.json').read_text()) if (D / 'correzioni.json').exists() else {}

def n(s):
    s = s.replace('$', 's').replace('ø', 'o').replace('Ø', 'O').replace('ł', 'l').replace('&', ' and ')
    s = unicodedata.normalize('NFKD', s.lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^\w]+', ' ', s).strip()

def nt(t):
    t = re.sub(r'\((?:original.*|deluxe.*|live.*|\d+)\)', '', t, flags=re.I)
    t = re.sub(r'\b(ep|lp)\b', '', n(t))
    t = re.sub(r'^(the|a|l|le|il|la) ', '', t.strip())
    return re.sub(r'\s+', '', t) or t

STOP = {'the', 'and', 'feat', 'featuring', 'with', 'meets', 'dj', 'trio', 'di', 'le', 'la', 'il', 'x', 'of'}
def toks(a):
    w = [x for x in n(a).split() if x not in STOP]
    return set(w) or {n(a) or a}

def same_artist(a, b):
    A, B = toks(a), toks(b)
    return bool(A & B) or ''.join(sorted(A)) == ''.join(sorted(B)) or n(a).replace(' ', '') == n(b).replace(' ', '')

alias = {tuple(k.split('|')): v for k, v in FIX.get('alias', {}).items()}
albums, by_title = [], collections.defaultdict(list)
for s in S:
    for r, a, t in s['items']:
        a2, t2 = alias.get((n(a), n(t)), [a, t])
        key = nt(t2)
        hit = next((x for x in by_title[key] if any(same_artist(a2, v[0]) for v in x['v'])), None)
        if not hit:
            hit = {'v': [], 'p': {}}
            by_title[key].append(hit); albums.append(hit)
        hit['v'].append((a2, t2, s['id']))
        hit['p'][s['id']] = min(r, hit['p'].get(s['id'], 999)) if s['ranked'] else 0

GREZZE = {'impatto', 'ita-impatto', 'kalporz', 'ita-ifb', 'ita-ondarock'}  # liste scritte in tutto maiuscolo o minuscolo
SIGLE = {'II', 'III', 'IV', 'V', 'EP', 'LP', 'DJ', 'MC', 'O)))'}
def titolo(v):
    if any(c.isupper() for c in v) and any(c.islower() for c in v): return v
    return ' '.join(w if w.upper() in SIGLE and w.isupper() else w[:1].upper() + w[1:].lower() for w in v.split())

def nice(vs):
    # vs: (testo, fonte). Vince la forma piu comune; le liste grezze solo se non c'e altro.
    good = [v for v, s in vs if s not in GREZZE] or [titolo(v) for v, s in vs]
    c = collections.Counter(good)
    def q(v): return (c[v], not (v.isupper() and len(v) > 4), any(ch.isupper() for ch in v), -len(v))
    return max(c, key=q).replace("'", '’')

# etichette MusicBrainz che non sono generi (classifiche, testate, citta, lingue)
NON_GENERI = re.compile(r'\.de\b|charts|wochen|rolling stone|^(english|spanish|uk|london|nashville|melbourne|barcelona|bots|concept album|piano|instrumental)$', re.I)

out = []
for x in albums:
    A, T = nice([(v[0], v[2]) for v in x['v']]), nice([(v[1], v[2]) for v in x['v']])
    k = nt(T) + '~' + ''.join(sorted(toks(A)))
    A, T = FIX.get('nomi', {}).get(k, [A, T])
    slug = re.sub(r'\s+', '-', n(A + ' ' + T))[:80] or 'x'
    o = {'id': slug, 'a': A, 't': T, 'p': x['p']}
    o.update({f: v for f, v in META.get(slug, {}).items() if v})
    if 'g' in o:
        o['g'] = [g for g in o['g'] if not NON_GENERI.search(g)]
        if not o['g']: del o['g']
    out.append(o)
ids = collections.Counter(o['id'] for o in out)
assert max(ids.values()) == 1, [i for i, c in ids.items() if c > 1]
(D / 'albums.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(out), 'dischi da', sum(len(s['items']) for s in S), 'segnalazioni in', len(S), 'liste')
