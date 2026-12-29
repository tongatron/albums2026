# I dischi del 2026

Le liste di fine anno di 39 testate, incrociate in una classifica che si ricalcola spostando quattro fader: main, alternativa, ricerca, stampa italiana. In più una classifica dei soli dischi italiani, da 8 liste dedicate, e le uscite in arrivo.

**Sito:** https://tongatron.org/albums2026/

Pagina statica, senza dipendenze da installare. Copertine e anteprime arrivano da Apple quando si apre la scheda di un disco.

## Aggiungere un'uscita in arrivo

In `data/uscite.json` si copia un blocco e si cambiano i campi:

```json
{
  "data": "2027-01-08",
  "artista": "Hot Chip",
  "titolo": "A Long Way From Kansas",
  "etichetta": "Domino",
  "genere": "indietronica, synthpop",
  "stato": "confermato",
  "fonti": ["Drowned in Sound", "Rockambula"]
}
```

`data` accetta anche `2027-03` o `2027`. `stato` è `confermato`, `annunciato` o `voce`. La pagina ordina e raggruppa da sola.

## Aggiungere o correggere una lista

1. Si modifica `data/fonti.json`: ogni lista ha gruppo, indirizzo e i dischi come `[posizione, artista, titolo]`.
2. Si esegue `python3 scripts/build.py`, che unisce le liste in `data/albums.json`.
3. Se lo stesso disco compare due volte con grafie diverse, si aggiunge un alias in `data/correzioni.json`.

## Playlist

La sezione Playlist fa tre domande sui gusti e sceglie i dischi con un motivo per ognuno (i calcoli sono in `gusti.js`, il percorso in `guida.js`). Gusti e playlist restano nel browser e si esportano in JSON o CSV. In alternativa crea una scaletta dal mix dei fader o da una selezione, con un brano per disco preso da `data/brani.json`. Dopo aver cambiato le liste si aggiorna con:

```bash
python3 scripts/brani.py
```

Apple accetta circa 20 ricerche al minuto: partendo da zero servono almeno 20 minuti, poi cerca solo i dischi nuovi. Se si interrompe, riprende da dove era rimasto.

## Vederla in locale

```bash
python3 -m http.server 4826
```

Poi si apre http://localhost:4826.

## Fonti

Ogni lista rimanda alla pagina da cui è stata letta, nella sezione Metodo del sito. Le classifiche appartengono alle rispettive testate. Date e generi vengono da MusicBrainz.
