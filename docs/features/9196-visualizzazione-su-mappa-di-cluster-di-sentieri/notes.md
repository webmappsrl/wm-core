> Ticket: oc:9196
> Overview approvata il 2026-12-18 · impronta `c71cac59a61660175e43c25b3333586deac7629c`

# Notes — Visualizzazione su mappa dei sentieri della ricerca

## Modifiche ai requisiti

Nessuna.

## Divergenze dal piano, task per task

### Task 2: selettore `mapTrackIds`

2026-12-18. Il piano faceva restituire a `mapTrackIds` gli id delle hit appena search o filtri sono
attivi. La review del task ha trovato un caso che il piano non copriva: con search o filtri
ripristinati all'avvio (`?search=nuoro`, l'URL del cliente) le `hits` partono da `[]` nello stato
iniziale del reducer, quindi la mappa resta vuota finché non arriva la prima risposta, contro
[R5](overview.md#r5). Si aggiunge un flag `ecTracksLoaded` (false all'inizio, true su
`ecTracksSuccess`), e `mapTrackIds` restituisce `null` finché le hit non sono mai arrivate: in
quella finestra la mappa ha il comportamento di prima del lavoro.

- **Scartato:** `hits: null` nello stato iniziale, che toccava ogni lettore di `hits` dello store.

## Bug trovati

- 2026-12-18 — **Le tracce spariscono per un attimo dopo la X della ricerca** (precedente al lavoro,
  segnalato dal dev durante la prova a mano). Verificato a runtime con un log temporaneo in
  `ngOnChanges` di `WmMapLayerDirective`: la X dispatcha `inputTyped('')`, e il layer si ricarica;
  circa 1,8 secondi dopo `UrlHandlerService` rilegge l'URL senza `search` e dispatcha
  `inputTyped(undefined)`. `''` → `undefined` è un cambio di input, quindi `_updateMap()` fa un
  secondo `getSource().refresh()`, che butta i tile già disegnati e li riscarica. Corretto in
  `wm-geobox-map`: il testo passato alla mappa è normalizzato (`normalizeInputTyped`, vuoto, spazi,
  `null` e `undefined` diventano `null`) e filtrato con `distinctUntilChanged()`. Il valore
  comune è `null` e non `''` perché `wmMapPois` mostra tutti i POI solo con un testo diverso da `''`
  (`_updatePois`), e lo stato iniziale dello store è `null`: con `''` i POI sparivano all'avvio. Lo
  ha trovato la review della correzione.
  - **Scartato:** togliere `refresh()` da `_updateMap()` in `map-core`, che è la causa del ricaricamento
    a ogni cambio di input: oc:8414 l'ha introdotto perché `changed()` da solo lasciava i tile con lo
    stile vecchio, e cambiarlo tocca ogni filtro.

## Prova a mano

2026-12-18, webapp in locale sullo shard forestas:

- il filtro della mappa segue la lista con la ricerca (confermato dal dev);
- dopo la X la mappa si ricarica una volta sola e le tracce non spariscono più (verificato con un log
  temporaneo, poi confermato dal dev), e i POI si vedono come prima (confermato dal dev);
- con `nuoro` attivo un click vicino a una traccia nascosta non apre nulla, e a zoom basso le tracce
  della ricerca si vedono (confermato dal dev);
- non provati uno per uno: filtro taxonomy, ricerca senza risultati, dettaglio aperto, layer aperto,
  routing, rete spenta.

## Decisioni

- 2026-12-18 — Il fallimento della query iniziale delle aggregazioni (`initLayerAggregations$`)
  emette anch'esso `ecTracksFailure` e accende `ecTracksFailed`: si accetta, perché vuol dire che
  il backend Elastic non risponde, e il ripiego è il comportamento di prima ([R7](overview.md#r7)).
  Il flag si spegne alla prima `ecTracksSuccess`. La review finale ha notato una corsa: se la
  query delle tracce riesce e quella delle aggregazioni fallisce dopo, il ripiego resta acceso
  finché una ricerca nuova non riesce. Si accetta, perché il risultato è il comportamento di prima.
  - **Scartato:** un'azione di errore dedicata alle aggregazioni, che cambiava un effect non toccato
    dal ticket per un caso che produce lo stesso risultato visibile.
- 2026-12-18 — La build della libreria `map-core` non è verificabile nel submodule (`ng-packagr` non
  installato): la compilazione si verifica con la build di `wm-webapp`, che compila anche i suoi
  sorgenti.

## Follow-up

- Con l'opzione `showFeaturesInViewport` accesa, le tracce nel viewport (`_featuresInViewport`,
  `getFeaturesInExtent`) comprendono anche quelle nascoste da un filtro: comportamento precedente
  al lavoro, un altro caso in cui lista e mappa possono differire.
