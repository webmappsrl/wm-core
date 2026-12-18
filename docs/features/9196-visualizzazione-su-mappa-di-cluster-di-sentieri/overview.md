> Ticket: oc:9196
> Stato: chiusa il 2026-12-18 · approvata il 2026-12-18

# Visualizzazione su mappa dei sentieri della ricerca: la mappa coincide con la lista

## Cosa cambia

Con una search o dei filtri attivi, `wm-geobox-map` mostra sulla mappa esattamente le tracce che la
lista dei risultati della home mostra a sinistra: le hit di Elastic, nessuna in più e nessuna in
meno. La mappa riceve gli id di quelle hit e il layer MVT delle tracce nasconde le altre (il filtro
per id sta in `map-core`, vedi la sua overview con lo stesso slug). Senza search né filtri la mappa
resta completa come prima del lavoro.

Vale per la webapp, per il sito di Sardegna Sentieri che la incorpora e per `webmapp-app`, che monta
lo stesso `wm-core`: un solo comportamento, senza interruttori per prodotto.

## Perché

Il cliente (Forestas, Alessio Saba) segnala su https://map.sardegnasentieri.it/?search=nuoro che la
mappa «non mi mostra su mappa tutti i sentieri ricercati, solo uno alla volta se li seleziono». La
lista mostra 310 tracce, la mappa quasi nessuna. La regola voluta dal dev: la mappa deve sempre
coincidere con quello che si vede a sinistra nella home.

## Punto di partenza

- La lista dei risultati è fatta dalle hit di Elastic: `queryApi$` (`store/features/ec/ec.effects.ts`)
  manda a Elastic `inputTyped`, `filterTracks` e `layer` insieme, e il conteggio è
  `countEcTracks` = `state.hits.length` (`store/features/ec/ec.selector.ts`). Su forestas, oggi,
  l'API restituisce 776 hit senza ricerca e 310 per `nuoro`; la risposta non ha `hits.total`.
- La mappa le hit non le guarda: `geobox-map.component.html` le passa solo la stringa
  (`[wmMapInputTyped]="apiSearchInputTyped$|async"`), e in `map-core` `styleFn` nasconde ogni traccia
  del tile il cui `name`/`searchable` non contiene la stringa come sottostringa. Elastic trova
  "nuoro" anche in altri campi: la prima hit, `'Untanas de Su Tassu - Su Tassu (G 111B)` (id 169),
  non lo ha nel nome.
- I filtri Home di camminiditalia arrivano già alla mappa come `routeFilteredLayerIds` dentro
  `mapFilters` (`store/user-activity/user-activity.selector.ts`, fix di oc:8414): filtrano per layer,
  non per traccia, e su forestas valgono sempre `null`.
- I POI non hanno il problema: lista (`filterFeaturesByInputTyped`, `store/features/ec/utils.ts`) e
  mappa (`pois.directive.ts` in `map-core`) usano la stessa regola per sottostringa.

## Requisiti

- <a id="r1"></a>**R1** — Con una search non vuota o almeno un filtro delle tracce attivo, la mappa mostra esattamente le tracce della lista dei risultati della home. Su forestas, con `nuoro`, la lista e la mappa mostrano le stesse 310 tracce.
  - Verifica: [ec.selector.spec.ts](../../../projects/wm-core/src/store/features/ec/ec.selector.spec.ts) › `con una search attiva restituisce gli id numerici delle hit`, `con soli filtri attivi restituisce gli id delle hit`; a mano — dev, 2026-12-18: webapp in locale su forestas con `nuoro`
- <a id="r2"></a>**R2** — Senza search e senza filtri delle tracce attivi, la mappa mostra tutte le tracce, come prima del lavoro.
  - Verifica: [ec.selector.spec.ts](../../../projects/wm-core/src/store/features/ec/ec.selector.spec.ts) › `senza search né filtri restituisce null`
- <a id="r3"></a>**R3** — Una ricerca senza risultati lascia la mappa senza tracce, con lo stato vuoto che c'è già.
  - Verifica: [ec.selector.spec.ts](../../../projects/wm-core/src/store/features/ec/ec.selector.spec.ts) › `con search attiva e nessuna hit restituisce [] (la mappa nasconde tutto)`
- <a id="r4"></a>**R4** — Con il dettaglio di una traccia aperto il filtro resta attivo: la traccia aperta più le altre tracce della ricerca. Layer aperto, disegno di una traccia, layer delle tracce spento dall'utente, POI e filtri Home di camminiditalia funzionano come prima.
  - Verifica: [geobox-map.component.html](../../../projects/wm-core/src/geobox-map/geobox-map.component.html) › `[track]="track$|async"` (la traccia aperta resta su `wmMapTrack`, invariato); dettaglio aperto e layer aperto restano da osservare nell'uso, vedi [notes.md](notes.md)
  - Verifica: [styles.spec.ts](../../../../map-core/src/utils/styles.spec.ts) › `styleFn: trackIds does not override routeFilteredLayerIds (oc:9196)`
- <a id="r5"></a>**R5** — [UX] Mentre arrivano le hit di una ricerca nuova la mappa non passa per uno stato completo o vuoto: tiene le tracce della ricerca precedente fino all'arrivo delle nuove.
  - Verifica: [ec.selector.spec.ts](../../../projects/wm-core/src/store/features/ec/ec.selector.spec.ts) › `prima della prima risposta (hit mai arrivate) restituisce null`
  - Verifica: [ec.reducer.spec.ts](../../../projects/wm-core/src/store/features/ec/ec.reducer.spec.ts) › `ecTracksFailure → flag acceso e hit precedenti conservate`
- <a id="r6"></a>**R6** — Il comportamento è lo stesso nella webapp e in `webmapp-app`, senza opzioni per prodotto.
  - Verifica: [geobox-map.component.html](../../../projects/wm-core/src/geobox-map/geobox-map.component.html) › `[wmMapLayerTrackIds]="mapTrackIds$|async"`, nel componente condiviso montato da entrambi i prodotti; la prova nell'app è fra i Rischi
- <a id="r7"></a>**R7** — Se l'ultima query a Elastic è fallita, per esempio nell'app senza rete, la mappa torna al comportamento di prima del lavoro finché una query non riesce.
  - Verifica: [ec.selector.spec.ts](../../../projects/wm-core/src/store/features/ec/ec.selector.spec.ts) › `con la query fallita restituisce null anche se la search è attiva`
  - Verifica: [ec.reducer.spec.ts](../../../projects/wm-core/src/store/features/ec/ec.reducer.spec.ts) › `ecTracksSuccess dopo un fallimento → flag spento`

## Rischi

- **L'app cambia insieme alla webapp** ([R6](#r6)): la prova a mano nell'app (`nuoro` e ricerca
  offline) si fa dopo il bump dei submodule in `webmapp-app`; resta aperto, annotato nel ticket
  oc:9196.
- **Un tetto sul numero di hit lato backend.** osm2cai restituisce esattamente 10000 hit senza
  ricerca (verificato il 2026-12-18): con una search o un filtro da più di 10000 risultati lista e
  mappa sarebbero troncate allo stesso modo. Resta aperto, annotato nel ticket oc:9196.
- Superato: lo sfarfallio fra una battuta e l'altra ([R5](#r5)), insieme a quello dopo la X della
  ricerca (`notes.md`, Bug trovati).

## Out of scope

- Lo zoom automatico della mappa sulle tracce dei risultati.
- I POI, che lista e mappa filtrano già con la stessa regola.
- I filtri Home di camminiditalia (`routeFilteredLayerIds`), che restano come sono.

## Moduli toccati

In `wm-core`: `projects/wm-core/src/store/features/ec/ec.selector.ts`, `ec.reducer.ts`, `utils.ts` e i
loro spec; `projects/wm-core/src/geobox-map/geobox-map.component.ts` e `.html`. In `map-core` il
filtro per id (overview con lo stesso slug). In `wm-webapp` solo i puntatori dei submodule.
