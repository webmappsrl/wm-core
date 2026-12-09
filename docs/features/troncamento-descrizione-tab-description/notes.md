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
- iOS non provato: resta fra i follow-up.

## Bug trovati

- **2026-12-04 — A fine chiusura il bottone veniva ricreato e perdeva il focus** (trovato nella
  verifica a mano, [R9](overview.md#r9)). Con `runCoalescing: true` (`core/src/main.ts`) la change
  detection dopo `_ngZone.run` è rimandata; la misura in `requestAnimationFrame` girava prima che
  tornasse la classe `wm-description-clamped`, vedeva il testo intero, nascondeva il bottone e un
  frame dopo lo ricreava: il focus da tastiera finiva su `<body>`. Corretto con `detectChanges()`
  dopo il passaggio a chiuso e con `_measure()` che esce se il clamp non è ancora applicato; due
  spec nuovi, che falliscono senza la correzione. Verificato in Chrome: stesso bottone, focus
  rimasto, `showExpandButton$` mai a `false`.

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

- Provare il troncamento su iOS/WebKit (rischio dell'overview).
- Verifica del tema 75 di geohub sull'app vera, a cura del dev ([R7](overview.md#r7)).
- «mostra altro» compare anche se dopo il limite ci sono solo blocchi vuoti (`<p></p>`,
  `<p><br></p>`), frequenti nei testi del CMS: aprendo si vede solo spazio. Non è una regressione.
  Si corregge confrontando con il fondo dell'ultima riga di testo invece che con `scrollHeight`.
- `--wm-description-max-height` accetta solo valori in `px` (con `rem`, `em` o `calc()` si torna
  in silenzio a `--wm-description-max-lines`) e si misura senza il `padding-top`; un foglio per
  app che cambia solo `--wm-description-max-lines` dopo la prima misura non fa ricalcolare. Da
  scrivere nella pagina di knowledge alla chiusura.
- `ngAfterViewChecked` serializza l'`innerHTML` a ogni change detection: un `MutationObserver`
  eviterebbe il lavoro.
