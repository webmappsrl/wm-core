# Descrizione troncata (`wm-tab-description`)

Cantiere: [docs/features/troncamento-descrizione-tab-description/](../features/troncamento-descrizione-tab-description/overview.md).

## Come funziona oggi

`wm-tab-description` mostra la descrizione HTML (`<p>`, `<br>`, `<strong>`, stili inline,
tradotta con `wmtrans` e iniettata con `[innerHTML]`) troncata a righe intere, con i «…»
sull'ultima riga visibile. «mostra altro» la apre con un'animazione dell'altezza (300ms
`ease-out`), «mostra meno» la richiude (250ms `ease-in`). È montato nel dettaglio del layer in
Home e nel dettaglio di EcTrack e POI del pannello della mappa.

**Il troncamento è solo `-webkit-line-clamp`, senza `max-height`.** Prima i due limiti
convivevano, e il `max-height` (con il `padding-top` dentro) tagliava il box a metà della quinta
riga e nascondeva i «…». Il numero di righe lo scrive il componente in
`--wm-description-clamp-lines`; il fallback 5 nello SCSS vale solo fino alla prima misura.

## Come si personalizza

Con due variabili CSS, da impostare nel foglio per app (`assets/theme/<shard>/<appId>.css`) sul
selettore `wm-tab-description` o su un suo antenato — non servono input né modifiche ai template:

| Variabile | Effetto | Default |
|---|---|---|
| `--wm-description-max-lines` | Numero di righe da chiusa, intero ≥ 1 | 5 (`DEFAULT_MAX_LINES`) |
| `--wm-description-max-height` | Limite in altezza: si vedono le righe intere che ci stanno, almeno una. Se c'è, prevale sulle righe | nessuno |

**Limiti da conoscere:**
- `--wm-description-max-height` accetta **solo valori in `px`**. Con `rem`, `em` o `calc()` il
  componente la ignora in silenzio e torna a `--wm-description-max-lines`.
- L'altezza si misura dall'inizio del testo, **senza il `padding-top`** del contenitore.
- Una tabella dentro la descrizione non viene troncata dal line-clamp: si vede intera anche da
  chiusa.
- Il componente rilegge le variabili solo quando misura (testo, larghezza, font o immagini
  cambiati): un foglio che le cambia dopo la prima misura non basta a farla ripartire.

Il tema 75 di geohub è l'esempio in uso: `line-height: 26px` e `--wm-description-max-lines: 5`,
scritto anche se coincide col default perché l'aspetto dell'app deve restare 5 righe da 26px.

## Quando si ricalcola

Le righe e la presenza del bottone si rimisurano, in un `requestAnimationFrame` fuori da Angular:
- al cambio di testo renderizzato, nuova descrizione o cambio di lingua (`MutationObserver`; per
  una descrizione nuova ma identica lo fa il setter dell'input);
- al cambio di dimensioni del box (`ResizeObserver`: rotazione, resize);
- al caricamento dei font (`document.fonts`) e delle immagini dentro la descrizione (`load` in
  cattura): cambiano le righe senza cambiare né l'HTML né il box chiuso.

A descrizione aperta non si misura. L'altezza verso cui anima «mostra meno» si misura al clic,
così una rotazione o un cambio di lingua a descrizione aperta non lasciano un'altezza vecchia, e
si ricava dalle righe del box aperto (padding più fondo dell'ultima riga visibile) **senza
applicargli il clamp**: accorciare il box anche solo per leggerne l'altezza fa saltare lo scroll
del contenitore su iOS, perché WebKit lo riporta entro i limiti a ogni layout forzato. Chromium
rimanda quel controllo, quindi in Chrome e su Android il salto non si vede.

## Perché è fatto così

- **Misura rimandata al frame successivo:** una misura sincrona negli hook o nei setter emette
  `showExpandButton$` durante la change detection (`NG0100`).
- **`detectChanges()` subito dopo il passaggio a chiuso:** con `runCoalescing: true` (`main.ts`
  dell'app) la change detection è rimandata; la misura vedeva il testo ancora senza clamp,
  toglieva il bottone e lo ricreava, e il focus da tastiera finiva su `<body>`.
- **Contenitore sempre `display: flow-root`:** il margine dell'ultimo `<p>` resta dentro il box
  anche da aperta, altrimenti a fine animazione (dove `overflow: hidden` crea comunque un BFC) il
  contenuto sotto saltava. Conseguenza accettata: da aperta, sotto il testo lo spazio è margine
  del `<p>` più quello del contenitore (26px invece di 10px).
- **`overflow` e `box-sizing` inline durante l'animazione, non nei keyframe:** sono proprietà
  discrete, e WebKit non garantisce di applicarle per tutta la durata.
- **Le righe si contano raggruppando i rettangoli di `Range.getClientRects()` per centro
  verticale**, non per sovrapposizione né deduplicando i fondi: con `line-height` stretta le righe
  si sovrappongono, con font misti nella stessa riga i fondi sono diversi.

## Verificato dove

Chrome (spec e a mano su camminiditalia, Home e mappa) e Safari su Mac in modalità iPhone. Non
ancora su un iPhone vero né nel Simulator.
