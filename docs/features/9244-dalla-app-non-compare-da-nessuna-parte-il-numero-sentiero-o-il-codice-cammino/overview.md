> Ticket: oc:9244 (comprende la parte sullo scorrimento di oc:9254)
> Stato: chiusa il 2026-12-29 · approvata il 2026-12-29

# Numero del sentiero e codice catastale nel dettaglio della traccia (variante `.forestas`)

## Cosa cambia
Nel dettaglio di una traccia Forestas compaiono due dati nuovi: accanto al titolo
la bandierina con il codice breve del sentiero (`C-450`), con la grafica del sito WordPress; fra i
«Dettagli tecnici» la riga «Codice catastale» con il codice completo (`Z-SU-C-450`). Solo i build
con la variante `.forestas` li mostrano. Nome e bandierina restano fermi in alto mentre il resto
del dettaglio scorre, nella webapp e nell'app.

## Perché
Il cliente segnala che nell'app non compare da nessuna parte il numero del sentiero, e chiede la
visualizzazione del sito più il codice completo fra i dati tecnici. Allo scrum del 29/12/2026 si è
deciso di fare un componente custom riprendendo la bandierina di `wp-forestas`; il dev ha scelto lo
stesso processo già usato per `camminiditalia`.

Con oc:9254 il cliente segnala che, nella mappa interattiva, scorrendo le informazioni a sinistra il
nome del sentiero scompare. Tocca lo stesso titolo, quindi si fa qui; il resto di oc:9254 no.

## Punto di partenza
- `track-properties/track-properties.component.html` mostra oggi solo `name` nella `ion-toolbar`;
  `tab-detail/tab-detail.component.html` rende i «Dettagli tecnici» e non legge nessun codice.
- `TrackPropertiesBaseComponent` è già la base condivisa fra il default e la variante
  `.camminiditalia`, che usa lo stesso template e accende solo `showDiaries`.
- I dati arrivano già dal backend Forestas: `properties.ref` e `properties.forestas.registry_code`.
  In produzione, il 29/12/2026, 618 tracce su 777 li hanno entrambi; 159 non ne hanno nessuno.
- Nella webapp scorre tutto `.details-container` (`src/app/pages/map/map.page.scss`), titolo compreso. L'app invece nasconde questa `ion-toolbar` e rende il titolo in `map.page.html`: vedi l'overview di `webmapp-app`.
- Sul sito la bandierina è `span.wm-flag` (`wp-forestas`, `assets/css/dettaglio.css`).

## Requisiti
- <a id="r1"></a>**R1** — Con la variante `.forestas`, se la traccia ha `ref`, accanto al titolo di `wm-track-properties` compare la bandierina con `ref` intero e non trasformato (`C-450`, `C-450A`).
  - Verifica: [track-properties-base.component.spec.ts](../../../projects/wm-core/src/track-properties/track-properties-base.component.spec.ts) › `con la variante la bandierina ha il ref intero e il codice arriva ai dettagli tecnici`
- <a id="r2"></a>**R2** — La bandierina ha la grafica del sito: fondo bianco, due bande verticali rosse `#C8102E` ai lati, testo `#1A1A1A` in grassetto.
  - Verifica: [trail-flag.component.scss](../../../projects/wm-core/src/trail-flag/trail-flag.component.scss) › `#c8102e`
- <a id="r3"></a>**R3** — Con la variante `.forestas`, se la traccia ha `forestas.registry_code`, la prima riga dei «Dettagli tecnici» è «Codice catastale» con il codice completo come arriva dal backend (`Z-SU-C-450`).
  - Verifica: [tab-detail.component.spec.ts](../../../projects/wm-core/src/tab-detail/tab-detail.component.spec.ts) › `acceso mostra il codice come prima riga`
- <a id="r4"></a>**R4** — Se uno dei due dati manca, il suo elemento non compare: nessuna bandierina vuota, nessuna riga senza valore.
  - Verifica: [trail-flag.component.spec.ts](../../../projects/wm-core/src/trail-flag/trail-flag.component.spec.ts) › `senza codice non rende nulla`
  - Verifica: [tab-detail.component.spec.ts](../../../projects/wm-core/src/tab-detail/tab-detail.component.spec.ts) › `acceso ma senza codice non mostra la riga`
- <a id="r5"></a>**R5** — Il default e la variante `.camminiditalia` restano come sono, anche quando la traccia ha `ref` e `registry_code`: bandierina e riga sono spente finché la variante non le accende. Vale anche per gli altri usi di `wm-tab-detail`, il dettaglio POI e il disegno di una traccia.
  - Verifica: [track-properties-base.component.spec.ts](../../../projects/wm-core/src/track-properties/track-properties-base.component.spec.ts) › `il default non mostra la bandierina anche se la traccia ha ref`
  - Verifica: [tab-detail.component.spec.ts](../../../projects/wm-core/src/tab-detail/tab-detail.component.spec.ts) › `spento per default non mostra il codice`
- <a id="r6"></a>**R6** — Default e variante `.forestas` usano lo stesso template: nessuna copia da tenere pari a mano.
  - Verifica: [track-properties.component.forestas.ts](../../../projects/wm-core/src/track-properties/track-properties.component.forestas.ts) › `./track-properties.component.html`
- <a id="r7"></a>**R7** — L'etichetta «Codice catastale» è tradotta in tutte le lingue presenti: it, en, de, es, fr, pr, sq.
  - Verifica: a mano — agente, 2026-12-29: chiave «Codice catastale» presente nei sette file di `localization/i18n`
- <a id="r8"></a>**R8** — [UX] Con un titolo lungo su telefono il titolo va a capo, mentre la bandierina resta intera su una riga e non copre il pulsante di chiusura.
  - Verifica: a mano — agente, 2026-12-29: tracce 319, 318 e 306, webapp anche con finestra alta 600px
- <a id="r9"></a>**R9** — [UX] Uno screen reader legge titolo e codice come due informazioni separate, con un'etichetta che dice cos'è il codice.
  - Verifica: [trail-flag.component.spec.ts](../../../projects/wm-core/src/trail-flag/trail-flag.component.spec.ts) › `il codice ha un'etichetta per screen reader`
- <a id="r10"></a>**R10** — Nella webapp, con la variante `.forestas`, titolo, bandierina e pulsante di chiusura restano visibili in alto mentre il resto del dettaglio scorre, e il contenuto non si vede attraverso.
  - Verifica: a mano — agente, 2026-12-29: traccia 90 su `map.sardegnasentieri.it` da computer, pannello fatto scorrere di 600px
- <a id="r11"></a>**R11** — La bandierina è un componente a sé di `wm-core`, usato sia da `wm-track-properties` sia dal titolo dell'app: la grafica sta in un posto solo.
  - Verifica: [wm-core.module.ts](../../../projects/wm-core/src/wm-core.module.ts) › `WmTrailFlagComponent`
- <a id="r12"></a>**R12** — Con la variante `.forestas`, nel dettaglio traccia i link di `related_url` hanno icona, inizio del testo, font, dimensione e peso delle altre righe di «Link utili». Nel dettaglio POI e per gli altri clienti restano come sono.
  - Verifica: [track-properties.component.forestas.scss](../../../projects/wm-core/src/track-properties/track-properties.component.forestas.scss) › `wm-related-urls`

## Rischi
Superati quelli legati al lavoro. Restano aperti, scritti in `docs/knowledge/varianti-per-shard.md`:
- **I fogli CSS per app riordinano le sezioni del dettaglio con `order`.** Un nuovo figlio diretto di `wm-track-properties` risale in cima.
- **Nessun test e nessun controllo sulle PR costruisce la variante `.forestas`**: se si rinominano i suoi file, lo si scopre solo al deploy.

## Out of scope
- Bandierina nei risultati di ricerca, nelle card e sulle etichette in mappa.
- Link alla scheda del sito e titolo cliccabile con «Visualizza la scheda completa» (oc:9240 e resto di oc:9254).
- Titolo fermo per gli altri clienti, per scelta del dev: lo ha chiesto Forestas.
- Codici per le 159 tracce che non ne hanno.

## Moduli toccati
In `projects/wm-core/src/`:
- `trail-flag/` (nuovo): `wm-trail-flag`, con spec; dichiarato in `wm-core.module.ts`
- `track-properties/`: base, template, spec, nuova variante `track-properties.component.forestas.ts` con il suo stile
- `tab-detail/`: riga «Codice catastale», spec
- `localization/i18n/`: sette file di lingua

Documentazione: `docs/knowledge/varianti-per-shard.md`, `.claude/rules/varianti-e-classi-base.md`, `CLAUDE.md`.
