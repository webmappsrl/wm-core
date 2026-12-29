> Ticket: oc:9244
> Overview approvata il 2026-12-29 · impronta `262b8727551c4e9a0d90979c1e72b1a9ef4dcc3c`

# Notes — Numero del sentiero e codice catastale per Forestas

## Modifiche ai requisiti

## Divergenze dal piano, task per task

## Bug trovati

### 2026-12-29 — Le frecce della galleria sopra il titolo fermo
Hanno `z-index: 99`, il titolo fermo 10: scorrendo, nella webapp la freccia destra copriva il pulsante di chiusura. Risolto con `isolation: isolate` su `wm-image-gallery`, solo nel foglio della variante.
- **Scartato:** alzare lo `z-index` del titolo, che dipenderebbe dal valore più alto usato altrove.

## Decisioni

### 2026-12-29 — I `related_url` allineati alle altre righe di «Link utili»
Chiesto dal dev durante la prova, non era nei requisiti. «Scheda completa» aveva icona e margine più stretti e il testo a 600; nell'app anche un altro font. Corretto nel foglio della variante forestas, solo nel dettaglio traccia.
- **Decide:** dev
- **Scartato:** cambiare `wm-related-urls`, condiviso con i POI e con tutti i clienti.

## Follow-up

- `npm ci` in `wm-core` fallisce: `package-lock.json` non corrisponde a `package.json`. Gli spec girano lo stesso con le dipendenze di `wm-webapp`, risolte dalla cartella superiore.
- `WmDiaryEditorComponent`, «il contenuto incollato tiene solo la formattazione ammessa»: fallito una volta su quattro esecuzioni, con più suite in parallelo (`Cannot read properties of null (reading 'commands')`). Non tocca questo lavoro.
