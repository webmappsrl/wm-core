> Overview approvata il 2026-12-04 · impronta `07ded40ef89751a7a924da439067730da5ce38fc`

# Notes — Troncamento della descrizione in `wm-tab-description`

## Modifiche ai requisiti

Nessuna.

## Divergenze dal piano, task per task

### Task 1: Calcolo delle righe — `tab-description/description-clamp.utils.ts`

2026-12-04.
- Il test `conta le righe con i margini fra paragrafi` usa `maxHeight: 80`, non `70`: il piano
  aveva un errore di conto (con i fondi a 20, 40 e 75, un limite di 70 dà 2 righe, non 3).
- Gli spec sono 8, non 7: in più `computeClampLines senza altezza restituisce maxLines`.
- Il fondo di una riga non è il fondo del rettangolo di `Range.getClientRects()`, che è più basso
  della riga di circa 2px con `line-height` maggiore del font: si aggiunge metà dell'interlinea,
  `(lineHeight - rect.height) / 2`, che con `line-height: normal` vale 0.
- Le righe si riconoscono raggruppando i rettangoli per centro verticale, non deduplicando i fondi
  entro 1px (emerso nella review): con testo a font diversi nella stessa riga (`<strong>` più
  grande, `<em>`, `<sup>`) il dedup contava una riga due volte, e il primo correttivo per
  sovrapposizione fondeva righe vicine con `line-height` ≤ 1.1. Gli spec sono 12.
  *Scartato:* raggruppare per sovrapposizione verticale, perché il rettangolo di
  `getClientRects()` è l'area del font (~1.15em) e non il line box.

### Task 2: Troncamento e «mostra altro» nel componente

2026-12-04.
- La misura non è sincrona negli hook: `ngAfterViewInit` e `ngAfterViewChecked` la rimandano al
  frame successivo (`requestAnimationFrame`), perché cambiare `showExpandButton$` dentro quegli
  hook dà `NG0100`. Per un frame il clamp vale il default 5.
- In più del piano, emerso nella review: un ascolto di `document.fonts` (`loadingdone` e `ready`)
  rifà la misura, perché [R4](overview.md#r4) chiede il ricalcolo al caricamento dei font e né il
  `ResizeObserver` né il confronto dell'`innerHTML` lo coprono (il box chiuso non cambia
  dimensione). Aggiunti anche `_isAnimating` (usato dal Task 3) e `display: block` sul bottone,
  per tenerlo su una riga sua come il vecchio `div`. Gli spec sono 14.

### Task 3: Animazione di apertura e chiusura

2026-12-04.
- `overflow: hidden` e `box-sizing: border-box` si mettono inline sull'elemento per la durata
  dell'animazione e si tolgono alla fine o all'annullamento; i keyframe hanno solo `height`.
  Emerso nella review: sono proprietà ad animazione discreta, e non è garantito che WebKit le
  applichi dai keyframe.
- La descrizione è sempre un BFC (`display: flow-root`; da chiusa vale `-webkit-box` del clamp).
  Emerso nella review: con il BFC solo durante l'animazione, il margine dell'ultimo `<p>` smetteva
  di uscire dal box e a fine apertura il contenuto sotto saltava di circa 6px. Conseguenza
  visibile: da aperta, sotto l'ultimo paragrafo lo spazio è margine del `<p>` più `margin-bottom`
  del contenitore (con `<p>` a 16px, 26px invece di 16px). Da guardare nella verifica a mano.
- Un clic durante la chiusura riapre la descrizione (flag `_isCollapsing`), oltre all'annullamento
  previsto dal piano. Gli spec del componente sono 20.

### Task 4: Tema 75 di geohub

2026-12-04. Eseguito come da piano: tolto `max-height`, restano `line-height: 26px`, `padding: 0`
e `margin-bottom: 0`, aggiunta `--wm-description-max-lines: 5`; nessun riferimento a
`--wm-max-description-lines` resta nel repo. Il Passo 3 non è stato fatto, perché l'ambiente
dell'app 75 non era raggiungibile: la verifica resta al dev, come prevede l'overview. Il
2026-12-09 un commento sulla regola spiega perché le 5 righe sono esplicite anche se coincidono
col default.

### Task 5: Verifica a mano su camminiditalia

2026-12-04, Chrome desktop con `ion-app` ristretto a 390px (`resize_window` non cambia il
viewport), dev server `--configuration=camminiditalia` su `1.camminiditalia.localhost:8101`.
- Home, layer 56 (`line-height: normal`): 5 righe intere con «…» e «mostra altro»; il bottone
  compare restringendo la larghezza da 1870 a 369px. Apertura animata in 300ms `ease-out` fino
  a `scrollHeight`, chiusura in 250ms; lo stato passa a chiuso a fine animazione.
- Mappa, tappa 434 (`line-height: 21px`): 5 righe intere con «ATTENZIONE…», nessuna riga
  tagliata; aprendo, il pannello resta com'è e il testo prosegue nello scroll interno.
- Cambio lingua in inglese a descrizione chiusa: la misura si rifà, 5 righe con «…», «show more».
- Tastiera: il bottone riceve il focus con Tab, con l'outline arancione di 2px, e Invio lo attiva.
- Spazio sotto la descrizione aperta in Home: 26px fra l'ultimo `<p>` e il bottone (16px di
  margine del `<p>` più 10px del contenitore), contro i 10px da chiusa. Previsto dal Task 3;
  accettato dal dev (vedi Decisioni).
- iOS: il 2026-12-09 il dev ha provato in Safari su Mac (WebKit), Modalità Design Reattivo con
  un iPhone, su `localhost:4200`: la descrizione si vede correttamente. Non provato su un iPhone
  vero o nel Simulator.
- Rotazione: non provata a mano. La copre lo spec «ricalcola al resize», e per la chiusura dopo
  una rotazione a descrizione aperta «chiusura dopo un resize a descrizione aperta» (vedi sotto).

### Review finale

2026-12-09, dopo la review con `wm-review-ticket` (nessun bloccante). Corretto tutto ciò che la
review ha segnalato, su richiesta del dev:
- **Ricalcolo con un `MutationObserver`** al posto del confronto dell'`innerHTML` in
  `ngAfterViewChecked`, che serializzava l'HTML a ogni change detection. L'elemento arriva dal
  setter della `ViewChild`, che lo riceve anche quando il blocco `@if` lo ricrea; il setter
  dell'input programma comunque una misura, perché una descrizione con lo stesso testo non
  produce mutazioni.
- **Altezza da chiusa misurata al clic su «mostra meno»** (dalle righe del box aperto, vedi il bug
  iOS del 2026-12-09), invece di quella salvata all'ultima misura da chiusa: dopo una rotazione o un
  cambio di lingua a descrizione aperta l'animazione finiva su un'altezza vecchia e poi saltava.
- **Rimisura al `load` delle immagini** dentro la descrizione, ascoltato in cattura: un'immagine
  che carica in fondo alla quinta riga può mandare il testo a capo senza cambiare l'altezza del
  box chiuso.
- Pulizia: tolti `DomSanitizer` e `LangService` dal costruttore (non usati, già prima di questo
  lavoro) e il flag `_isAnimating` (diceva lo stesso di `_animation !== null`); `_animateHeight`
  passa da 6 a 4 parametri (durata ed easing dipendono dal verso); costanti con nome per la
  classe del clamp e per la tolleranza di 1px; JSDoc su tutti i campi; `getLineBottoms` divisa in
  `collectLineIntervals` e `groupLineBottoms`; il default 5 dichiarato legato fra
  `DEFAULT_MAX_LINES` e il fallback nello SCSS.
- **Test rafforzati.** [R3](overview.md#r3): «HTML a più blocchi» controlla che le righe visibili
  siano 5. [R6](overview.md#r6): nuovo «cambio descrizione ricalcola il bottone» (da 9 righe a 2 il
  bottone sparisce, e torna) e «stessa descrizione reimpostata dopo averla aperta». [R9](overview.md#r9):
  «toggle da tastiera» diventa «bottone raggiungibile da tastiera», perché un `KeyboardEvent`
  sintetico non genera il `click` di un `<button>` nativo: lo spec prova focus, `tabIndex` e
  `aria-expanded`, l'attivazione con Invio resta provata a mano. *Scartato:* controllare nello
  spec il `display: -webkit-box` dei «…», perché Chrome 158 riporta `flow-root` anche con il clamp
  attivo.
- Gli spec del componente sono 29 (24 al commit precedente, uno aggiunto per il bug iOS qui sotto), quelli delle utility 12; la suite
  dell'app è a 605, tutti verdi.

## Bug trovati

- **2026-12-04 — A fine chiusura il bottone veniva ricreato e perdeva il focus** (trovato nella
  verifica a mano, [R9](overview.md#r9)). Con `runCoalescing: true` (`core/src/main.ts`) la change
  detection dopo `_ngZone.run` è rimandata; la misura in `requestAnimationFrame` girava prima che
  tornasse la classe `wm-description-clamped`, vedeva il testo intero, nascondeva il bottone e un
  frame dopo lo ricreava: il focus da tastiera finiva su `<body>`. Corretto con `detectChanges()`
  dopo il passaggio a chiuso e con `_measure()` che esce se il clamp non è ancora applicato; due
  spec nuovi, che falliscono senza la correzione. Verificato in Chrome: stesso bottone, focus
  rimasto, `showExpandButton$` mai a `false`.

- **2026-12-09 — Su iOS, chiudendo la descrizione, lo scroll saltava verso l'alto prima
  dell'animazione** (trovato dal dev su iOS dopo la review finale; Android corretto,
  [R5](overview.md#r5)). L'altezza da chiusa si misurava applicando il clamp al box aperto e
  togliendolo nello stesso task. Chrome non sposta lo scroll per quel layout intermedio, verificato
  sul pannello della tappa 434: `scrollTop` 1500 prima e dopo. WebKit invece lo riporta subito
  entro i limiti: questo l'ho dedotto dal sintomo, non l'ho visto nel codice di WebKit. Corretto
  ricavando l'altezza dalle righe del box aperto (padding più fondo dell'ultima riga visibile),
  senza toccarlo. Lo spec «la chiusura misura senza applicare il clamp al box aperto» falliva prima
  della correzione. Il dev ha verificato su iOS la chiusura senza il salto. In Chrome l'altezza calcolata coincide con quella finale del box chiuso: 117px
  sulla tappa 434, 95px con `line-height: normal`.

## Decisioni

- **2026-12-04 — Lavoro senza ticket Orchestrator.** Deciso dal dev: analisi e correzione senza
  ticket; slug senza ID, nessun tag.
- **2026-12-04 — Trascrizioni delle call non lette.** La ricerca della cartella delle call su
  Drive per `parentId` è tornata vuota tre volte, quindi le call del giorno non sono state
  consultate. Da correggere nella configurazione dell'agente delle trascrizioni del plugin
  `wm-skills`, fuori da questo lavoro.
- **2026-12-04 — Limite configurabile con variabili CSS, non con input.** Deciso dal dev.
  *Scartato:* input `maxLines`/`maxHeight` sul componente, perché obbligherebbe a toccare i
  template condivisi per personalizzare uno shard, mentre i fogli per app sono già il canale usato.
- **2026-12-04 — Il pannello della mappa non cresce con la descrizione aperta.** Deciso dal dev:
  il testo aperto si legge nello scroll interno di `wm-map-details`. *Scartato:* far seguire al
  pannello il contenuto, che riaprirebbe la scelta di oc:8427.
- **2026-12-04 — Alla chiusura lo scroll resta dov'è.** Deciso dal dev. *Scartato:* riportare in
  vista il «mostra meno» con `scrollIntoView` quando esce dallo schermo.
- **2026-12-04 — Tempi dell'animazione 300ms in apertura e 250ms in chiusura.** Scelti
  dall'agente e approvati col piano; prima la transizione era di 400ms.
- **2026-12-09 — Lo spazio sotto la descrizione aperta resta di 26px.** Deciso dal dev, dopo la
  verifica in Home. *Scartato:* togliere il margine dell'ultimo figlio (`> :last-child`) per
  avere 10px sia da aperta sia da chiusa.

## Follow-up

- Provare il troncamento su un iPhone vero o nel Simulator: finora solo Safari su Mac.
- Verifica del tema 75 di geohub sull'app vera, a cura del dev ([R7](overview.md#r7)).
- «mostra altro» compare anche se dopo il limite ci sono solo blocchi vuoti (`<p></p>`,
  `<p><br></p>`), frequenti nei testi del CMS: aprendo si vede solo spazio. Non è una regressione.
  Si corregge confrontando con il fondo dell'ultima riga di testo invece che con `scrollHeight`.
- `--wm-description-max-height` accetta solo valori in `px` (con `rem`, `em` o `calc()` si torna
  in silenzio a `--wm-description-max-lines`) e si misura senza il `padding-top`; un foglio per
  app che cambia solo `--wm-description-max-lines` dopo la prima misura non fa ricalcolare. Da
  scrivere nella pagina di knowledge alla chiusura.
- Una tabella dentro la descrizione non viene troncata da `-webkit-line-clamp` (prima la tagliava
  il `max-height`, a metà riga): si vede intera anche da chiusa.
- Gli spec di chiusura e di clic ripetuti si sovrappongono in parte e dipendono dal layout reale
  del browser (font, `getClientRects`, frame): da accorpare con helper comuni se diventano fragili
  in CI.
