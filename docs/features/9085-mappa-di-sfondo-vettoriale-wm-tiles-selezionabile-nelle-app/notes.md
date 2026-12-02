> Ticket: oc:9085

# Notes — Mappa di sfondo vettoriale (wm-tiles) selezionabile nelle app — wm-core

## Modifiche ai requisiti

## Divergenze dal piano, task per task

## Bug trovati

## Decisioni

### 2026-12-01 — Tipo `ICONTROLSBUTTON`

Il tipo `ICONTROLSBUTTON` ha ora `source_type?: 'raster' | 'vector'` e `style_url?: string` (contratto del backend, R4); la voce vive in `map-core`, qui va solo tenuta allineata. Scartato: un tipo separato per le voci vettoriali, perché `url` resta il template raster di ripiego della stessa voce.

### 2026-12-01 — `removeEcTrack` toglie anche l'area vettoriale

`removeEcTrack` (`utils/localForage.ts`) chiama `removeVectorArea(trackId)` di `map-core` prima di togliere la copia della traccia: l'areaId vettoriale di una traccia è il suo id. Così ogni chiamante (home, lista dei download dell'app) non lascia aree orfane. Per una traccia raster non c'è nessuna area e la chiamata non fa nulla; un errore di storage si registra e non blocca la cancellazione. Scartato: lasciare la chiamata a ogni app, perché `home-result` di questo submodule cancellava solo con `removeEcTrack`.

## Follow-up
