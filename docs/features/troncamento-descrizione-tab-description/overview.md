> Stato: chiusa il 2026-12-09 (approvata il 2026-12-04)

# Troncamento della descrizione in `wm-tab-description`

## Cosa cambia

`wm-tab-description` mostra la descrizione HTML limitata a un numero di righe (5 di default) o a
un'altezza massima, sempre a righe intere e con i «…» sull'ultima riga visibile quando il testo
non si vede tutto. «mostra altro» apre il testo per intero con un'animazione, «mostra meno» lo
richiude con l'animazione inversa. Il comportamento è lo stesso in tutti i punti in cui il
componente è montato: dettaglio del layer in Home e dettaglio di EcTrack e POI nel pannello
`wm-map-details` della mappa.

## Perché

Sul pannello della mappa la descrizione viene tagliata a metà della quinta riga e senza «…»:
riprodotto su `https://1.camminiditalia.mobile.webmapp.it`, tappa 434 del layer 56, con Chrome a
viewport stretto (2026-12-04). In Home la stessa descrizione non viene mai troncata e il
«mostra altro» non compare. Il componente è in `wm-core`, quindi la correzione vale per l'app e
per la webapp.

## Punto di partenza

Codice in `projects/wm-core/src/tab-description/`.

- **Doppio limite in conflitto.** Lo SCSS tronca con `-webkit-line-clamp` e insieme con
  `max-height: calc(var(--wm-max-description-lines) * var(--wm-description-line-height))`; il
  `padding-top: 10px` sta dentro quel `max-height` (`box-sizing: border-box`), quindi il box
  finisce prima della quinta riga e nasconde i «…» del line-clamp. Misurato nel pannello della
  mappa: `line-height: 21px`, `max-height: 105px`, quinta riga che parte a 96px. Togliendo il solo
  `max-height`, Chrome mostra 5 righe intere con «ATTENZIONE…» anche con il testo diviso in più
  `<p>` e `<br>`.
- **`line-height: normal`.** Fuori da `ion-card-content` (Home) la `line-height` calcolata è
  `normal`: `ngAfterViewInit` non imposta `--wm-description-line-height` (resta il fallback
  `0.875rem`) e `_checkIfContentIsTruncated()` calcola `parseInt('normal') * MAX_LINES`, cioè
  `NaN`; `scrollHeight > NaN` è sempre falso, il bottone non compare e il contenitore resta
  `.expanded`.
- **Limite globale.** `MAX_LINES = 5` è scritto da ogni istanza come
  `--wm-max-description-lines` su `document.documentElement`: non si può cambiare per un singolo
  punto né per un'app.
- **L'input è HTML** (`<p style="text-align: …">`, `<br>`, `<strong>`, `<em>`), tradotto con
  `wmtrans` e iniettato con `[innerHTML]`; `_addTruncationClass` aggiunge `truncable` agli elementi
  con testo diretto. Nessun foglio usa `truncable`.
- **Tema 75 di geohub** (`assets/theme/geohub/75.css`) è l'unico foglio per app che tocca il
  componente. Sul testo, righe 335-351: `line-height: 26px` su contenitore e figli, `padding: 0` e
  `max-height: calc(var(--wm-max-description-lines) * 26px)`, tutto con `!important`. Sull'host
  e sul suo intorno: `padding-top: 12px` nel dettaglio traccia (righe 218-221), `position:
  relative` e un `::after` separatore (righe 274-293), `margin-top: 8px !important` dentro
  `wm-home-layer` nel pannello (righe 512-517), `padding-top: 16px` nel dettaglio POI (righe
  650-653).
- **Toggle.** «mostra altro» è un `<div (click)>`: non riceve il focus da tastiera e non dichiara
  lo stato aperto/chiuso.
- **Nessuno spec** per il componente. Il reset dello stato al cambio descrizione e la
  cancellazione del timer in `ngOnDestroy` vengono da oc:8406.

## Requisiti

- <a id="r1"></a>**R1** — Di default la descrizione mostra al massimo 5 righe; il numero si cambia per app o per punto di montaggio con la variabile CSS `--wm-description-max-lines`, senza toccare i template.
  - Verifica: [tab-description.component.spec.ts](../../../projects/wm-core/src/tab-description/tab-description.component.spec.ts) › `--wm-description-max-lines: 3 sull'host`; il default 5 in «testo lungo: 5 righe e bottone»
- <a id="r2"></a>**R2** — Con la variabile CSS `--wm-description-max-height` il limite diventa un'altezza: si vedono le righe intere che ci stanno in quell'altezza, mai una riga parziale.
  - Verifica: [tab-description.component.spec.ts](../../../projects/wm-core/src/tab-description/tab-description.component.spec.ts) › `--wm-description-max-height: 70px`
- <a id="r3"></a>**R3** — Quando il testo non si vede tutto, nessuna riga è tagliata in orizzontale e l'ultima riga visibile termina con «…», anche con un input HTML a più blocchi (`<p>`, `<br>`, `<strong>`, `<em>`, stili inline).
  - Verifica: [tab-description.component.spec.ts](../../../projects/wm-core/src/tab-description/tab-description.component.spec.ts) › `HTML a più blocchi`; i «…» visti anche in Chrome e in Safari (vedi [notes.md](notes.md#task-5-verifica-a-mano-su-camminiditalia))
- <a id="r4"></a>**R4** — «mostra altro» compare se e solo se il testo supera il limite, sia con una `line-height` numerica (pannello della mappa) sia con `line-height: normal` (Home), e non compare per una descrizione che sta nel limite. Il calcolo si rifà quando cambia il testo mostrato (cambio di lingua compreso) o la larghezza disponibile (rotazione, ridimensionamento, caricamento dei font).
  - Verifica: [tab-description.component.spec.ts](../../../projects/wm-core/src/tab-description/tab-description.component.spec.ts) › `line-height normal: bottone sul testo lungo`; il ricalcolo negli spec «ricalcola …» (lingua, testo, resize, font) e «immagine caricata dopo la prima misura»
- <a id="r5"></a>**R5** — «mostra altro» apre la descrizione per intero con un'animazione dell'altezza; «mostra meno» la richiude con l'animazione inversa fino al limite di [R1](#r1)/[R2](#r2), di nuovo con i «…».
  - Verifica: [tab-description.component.spec.ts](../../../projects/wm-core/src/tab-description/tab-description.component.spec.ts) › `chiude con animazione`; l'altezza nuova dopo una rotazione in «chiusura dopo un resize a descrizione aperta»
- <a id="r6"></a>**R6** — Al cambio di descrizione sulla stessa istanza (navigazione fra POI correlati) lo stato riparte da chiuso e il «mostra altro» si ricalcola sul testo nuovo, come garantito da oc:8406, anche se il cambio arriva durante un'animazione.
  - Verifica: [tab-description.component.spec.ts](../../../projects/wm-core/src/tab-description/tab-description.component.spec.ts) › `cambio descrizione ricalcola il bottone`; durante l'animazione in «cambio descrizione durante l'animazione»
- <a id="r7"></a>**R7** — L'app 75 di geohub mantiene l'aspetto attuale: 5 righe da 26px, con gli stessi spazi intorno al testo; il suo foglio usa le variabili nuove al posto di `max-height` e `--wm-max-description-lines`, e non contiene più regole `!important` che blocchino l'altezza della descrizione aperta.
  - Verifica: [75.css](../../../projects/wm-core/src/assets/theme/geohub/75.css) › `--wm-description-max-lines: 5`; l'aspetto sull'app vera lo verifica il dev (Out of scope)
- <a id="r8"></a>**R8** — [UX] Con `prefers-reduced-motion: reduce` l'apertura e la chiusura avvengono senza animazione.
  - Verifica: [tab-description.component.spec.ts](../../../projects/wm-core/src/tab-description/tab-description.component.spec.ts) › `reduced motion`
- <a id="r9"></a>**R9** — [UX] «mostra altro» / «mostra meno» si attiva anche da tastiera, ha il focus visibile e comunica lo stato aperto/chiuso alle tecnologie assistive (`aria-expanded`).
  - Verifica: [tab-description.component.spec.ts](../../../projects/wm-core/src/tab-description/tab-description.component.spec.ts) › `bottone raggiungibile da tastiera`; Tab, focus visibile e Invio provati in Chrome (vedi [notes.md](notes.md#task-5-verifica-a-mano-su-camminiditalia))

## Rischi

- Su WebKit (iOS) il line-clamp su più blocchi annidati può comportarsi in modo diverso da
  Chromium. Provato dal dev in Safari su Mac (WebKit, Modalità Design Reattivo) il 2026-12-09: si
  vede correttamente. Non provato su un iPhone o nel Simulator.
- [UX] Il pannello `wm-map-details` (nell'app, `core/src/app/pages/map/map-details/`) misura la
  propria altezza solo entrando in `open()`/`full()`, mai a un cambio del contenuto (oc:8427):
  aprendo la descrizione il pannello non cresce e il testo prosegue nello scroll interno del
  pannello. È il comportamento atteso, confermato dal dev il 2026-12-04: il pannello resta com'è.
- [UX] Richiudendo una descrizione lunga dopo averla scorsa, il «mostra meno» può finire fuori
  dalla vista e il contenuto sotto salta verso l'alto. Accettato dal dev il 2026-12-04: alla
  chiusura lo scroll resta dov'è.
- Il tema 75 è verificato a mano dal dev dopo l'implementazione, non durante.

## Out of scope

- La verifica del tema 75 sull'app vera, che il dev fa dopo l'implementazione ([R7](#r7) resta
  coperto dal confronto dei valori calcolati).
- Altri limiti di testo fuori da `wm-tab-description` (per esempio il titolo a 3 righe di
  `.wm-box`).

## Moduli toccati

Tutti in `wm-core`; nell'app solo l'aggiornamento del puntatore del submodule.

- `projects/wm-core/src/tab-description/tab-description.component.ts`
- `projects/wm-core/src/tab-description/tab-description.component.html`
- `projects/wm-core/src/tab-description/tab-description.component.scss`
- `projects/wm-core/src/tab-description/tab-description.component.spec.ts` (nuovo)
- `projects/wm-core/src/tab-description/description-clamp.utils.ts` (nuovo)
- `projects/wm-core/src/tab-description/description-clamp.utils.spec.ts` (nuovo)
- `projects/wm-core/src/assets/theme/geohub/75.css`

Nell'app, oltre al puntatore del submodule, `core/angular.json` e `core/tsconfig.spec.json`: la
cartella `tab-description` aggiunta ai due elenchi degli spec, senza i quali la suite non li
compila o non li esegue.
