> Ticket: oc:9244
> Overview approvata il 2026-12-29 · impronta `262b8727551c4e9a0d90979c1e72b1a9ef4dcc3c`

# Notes — Numero del sentiero e codice catastale per Forestas

## Modifiche ai requisiti

### 2026-12-29 — I `related_url` allineati alle altre righe di «Link utili»
- **Requisito:** [R12](overview.md#r12)
- **Effetto:** aggiunto
- **Decide:** dev
- **Perché:** «Scheda completa» aveva icona e margine più stretti e il testo a 600; nell'app anche un altro font, perché Ionic lo prende da `--ion-font-family`.
- **Scartato:** cambiare `wm-related-urls`, condiviso con i POI e con tutti i clienti.
- **Testo nuovo:**
  > Con la variante `.forestas`, nel dettaglio traccia i link di `related_url` hanno icona, inizio del testo, font, dimensione e peso delle altre righe di «Link utili». Nel dettaglio POI e per gli altri clienti restano come sono.

## Divergenze dal piano, task per task

## Bug trovati

### 2026-12-29 — Le frecce della galleria sopra il titolo fermo
Hanno `z-index: 99`, il titolo fermo 10: scorrendo, nella webapp la freccia destra copriva il pulsante di chiusura. Risolto con `isolation: isolate` su `wm-image-gallery`, solo nel foglio della variante.
- **Scartato:** alzare lo `z-index` del titolo, che dipenderebbe dal valore più alto usato altrove.

## Decisioni

## Follow-up

- `npm ci` in `wm-core` fallisce: `package-lock.json` non corrisponde a `package.json`. Gli spec girano lo stesso con le dipendenze di `wm-webapp`, risolte dalla cartella superiore.
- `WmDiaryEditorComponent`, «il contenuto incollato tiene solo la formattazione ammessa»: fallito una volta su quattro esecuzioni, con più suite in parallelo (`Cannot read properties of null (reading 'commands')`). Non tocca questo lavoro.
