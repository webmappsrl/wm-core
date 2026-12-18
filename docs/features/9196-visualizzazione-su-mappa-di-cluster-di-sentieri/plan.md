> Ticket: oc:9196
> Stato: seguito, con 1 divergenza annotata in notes.md · approvato il 2026-12-18

# La mappa coincide con la lista — piano di implementazione (wm-core)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `wm-geobox-map` passa alla mappa gli id delle hit di Elastic quando search o filtri delle tracce sono attivi, e `null` negli altri casi o dopo una query fallita.

**Architecture:** un flag `ecTracksFailed` nello store `ec`, un selettore `mapTrackIds` che decide fra `null` e gli id delle hit, e un binding `[wmMapLayerTrackIds]` su `<wm-map>` con un confronto per contenuto. Il filtro sulla mappa è in `map-core`: il piano con lo stesso slug in quel repo va eseguito **prima** di questo, perché il binding richiede l'input `wmMapLayerTrackIds`.

**Tech Stack:** Angular 22, NgRx 22, Karma + Jasmine.

**Spec:** [overview.md](overview.md); per la parte della mappa, l'overview con lo stesso slug in `map-core`.

## Global Constraints

- Nessun commit durante l'esecuzione: i comandi `git commit` qui sotto sono istruzioni per il dev, non azioni da eseguire. Il primo commit lo fa il dev.
- Identificatori in inglese; commenti, descrizioni dei test e documentazione in italiano.
- I test girano con `nvm use 22 && CI=true npx ng test wm-core --configuration=ci` dalla cartella `src/app/shared/wm-core/` (la configuration `ci` di `wm-core` non ha un `include`: girano tutti gli spec).
- Nessun testo nuovo per l'utente: niente chiavi in `localization/i18n/`.
- In `wm-webapp` cambiano solo i puntatori dei submodule, in un commit a sé ma nella stessa PR del ticket.

## Review Focus

- Una search di soli spazi (`'   '`) non è una search attiva: `null`, come la query, che fa `trim()`. Test nel Task 2.
- Una hit con `id` `null` o non numerico non entra nell'elenco e non rompe il selettore. Test nel Task 2.
- Le stesse hit riemesse con un array nuovo non devono cambiare il binding: confronto per contenuto. Test nel Task 3.
- Mentre una query è in corso `hits` restano quelle precedenti (il reducer le sostituisce solo su `ecTracksSuccess`), quindi la mappa non passa per uno stato vuoto o completo ([R5](overview.md#r5)). Test nel Task 2.
- Una query fallita dopo una riuscita riporta la mappa al comportamento di prima ([R7](overview.md#r7)); la prossima riuscita la riporta sugli id. Test nei Task 1 e 2.

---

### Task 1: flag `ecTracksFailed` nello store `ec`

Requisito: [R7](overview.md#r7).

**Files:**
- Modify: `projects/wm-core/src/store/features/ec/ec.reducer.ts` (interfaccia `Ec`, stato iniziale, `on(ecTracksSuccess)`, `on(ecTracksFailure)`)
- Modify: `projects/wm-core/src/store/features/ec/ec.selector.ts`
- Test: `projects/wm-core/src/store/features/ec/ec.reducer.spec.ts`

**Interfaces:**
- Produces: `Ec.ecTracksFailed: boolean`, `false` nello stato iniziale, `true` su `ecTracksFailure`, `false` su `ecTracksSuccess`. Selettore `ecTracksFailed = createSelector(ec, (state: Ec) => state.ecTracksFailed ?? false)`.

- [ ] **Step 1: scrivi i test che falliscono**, in un `describe('ecReducer — ecTracksFailed (oc:9196)')`:
  - stato iniziale → `ecTracksFailed` è `false`;
  - `ecTracksFailure()` → `true`, e `hits` restano quelle di prima;
  - `ecTracksFailure()` poi `ecTracksSuccess({response: {hits: [], aggregations: null} as any})` → `false`.
- [ ] **Step 2: lancia i test e verifica che falliscano** — comando dei Global Constraints. Atteso: `ecTracksFailed` è `undefined`.
- [ ] **Step 3: implementa** campo, stato iniziale, i due `on(...)` e il selettore.
- [ ] **Step 4: lancia i test e verifica che passino.**
- [ ] **Step 5: commit** (istruzione per il dev) — `git commit -m "fix(oc:9196): flag di errore dell'ultima query delle tracce"`

### Task 2: selettore `mapTrackIds`

> ⚠️ L'implementazione ha deviato da questo task: [notes.md](notes.md#task-2-selettore-maptrackids)

Requisiti: [R1](overview.md#r1), [R2](overview.md#r2), [R3](overview.md#r3), [R4](overview.md#r4), [R5](overview.md#r5), [R7](overview.md#r7).

**Files:**
- Modify: `projects/wm-core/src/store/features/ec/ec.selector.ts`
- Test: `projects/wm-core/src/store/features/ec/ec.selector.spec.ts`

**Interfaces:**
- Consumes: `inputTyped`, `filterTracks` (già importati da `user-activity.selector`), `ecTracks`, `ecTracksFailed` (Task 1).
- Produces: `export const mapTrackIds = createSelector(inputTyped, filterTracks, ecTracks, ecTracksFailed, (input, filters, hits, failed): number[] | null => …)`. Search attiva = `(input ?? '').trim() !== ''`; filtri attivi = `(filters?.length ?? 0) > 0`. Se nessuno dei due è attivo, o `failed`, restituisce `null`; altrimenti `hits.map(h => Number(h?.id)).filter(Number.isFinite)`. Docblock in italiano: le hit contengono già search, filtri e layer (`queryApi$`), e la mappa le usa per coincidere con la lista.

- [ ] **Step 1: scrivi i test che falliscono**, con `mapTrackIds.projector(...)` in un `describe('mapTrackIds (oc:9196)')`:
  - `('', [], [{id: 1}], false)` → `null`;
  - `('   ', [], [{id: 1}], false)` → `null`;
  - `('nuoro', [], [{id: 169}, {id: '170'}], false)` → `[169, 170]`;
  - `('', [{taxonomy: 'taxonomyActivities', identifier: 'hiking'}], [{id: 3}], false)` → `[3]`;
  - `('nuoro', [], [], false)` → `[]`;
  - `('nuoro', [], [{id: 169}], true)` → `null`;
  - `('nuoro', [], [{id: null}, {id: 'abc'}, {id: 5}], false)` → `[5]`.
- [ ] **Step 2: lancia i test e verifica che falliscano** — atteso: `mapTrackIds` non esiste.
- [ ] **Step 3: implementa** il selettore come in Interfaces.
- [ ] **Step 4: lancia i test e verifica che passino.**
- [ ] **Step 5: commit** (istruzione per il dev) — `git commit -m "fix(oc:9196): selettore degli id delle tracce da mostrare sulla mappa"`

### Task 3: binding `wmMapLayerTrackIds` in `wm-geobox-map`

Requisiti: [R1](overview.md#r1), [R6](overview.md#r6).

**Files:**
- Modify: `projects/wm-core/src/store/features/ec/utils.ts` (`sameTrackIds`)
- Test: `projects/wm-core/src/store/features/ec/utils.spec.ts`
- Modify: `projects/wm-core/src/geobox-map/geobox-map.component.ts`
- Modify: `projects/wm-core/src/geobox-map/geobox-map.component.html`

**Interfaces:**
- Consumes: `mapTrackIds` (Task 2); l'input `wmMapLayerTrackIds` di `map-core` (Task 3 del piano di `map-core`).
- Produces: `export const sameTrackIds = (a: number[] | null, b: number[] | null): boolean` in `utils.ts`, vero se entrambi `null` o se hanno la stessa lunghezza e gli stessi id nello stesso ordine. In `GeoboxMapComponent`: `mapTrackIds$: Observable<number[] | null> = this._store.select(mapTrackIds).pipe(distinctUntilChanged(sameTrackIds))`. Nel template `[wmMapLayerTrackIds]="mapTrackIds$|async"` nel gruppo degli input dedicati a `wmMapLayer`, subito dopo `[wmMapLayerZoomFeaturesInViewport]` (`.claude/rules/template-wm-map.md`).

- [ ] **Step 1: scrivi i test che falliscono** per `sameTrackIds`: `(null, null)` → `true`; `(null, [])` → `false`; `([1, 2], [1, 2])` → `true`; `([1, 2], [1, 3])` → `false`; `([1], [1, 2])` → `false`.
- [ ] **Step 2: lancia i test e verifica che falliscano.**
- [ ] **Step 3: implementa** `sameTrackIds`, `mapTrackIds$` e il binding.
- [ ] **Step 4: lancia i test e verifica che passino**, poi verifica la build da `wm-webapp`: `npm run build` dalla root del repo. Atteso: build senza errori, con `map-core` già al commit del suo piano.
- [ ] **Step 5: commit** (istruzione per il dev) — `git commit -m "fix(oc:9196): la mappa riceve gli id delle hit della ricerca"`

### Task 4: puntatori dei submodule in `wm-webapp`

Requisito: [R6](overview.md#r6).

**Files:**
- Modify: i puntatori `src/app/shared/map-core` e `src/app/shared/wm-core` in `wm-webapp`

- [ ] **Step 1: aggiorna** i due puntatori ai commit dei submodule. `src/environments/environment.ts` (`shardName: 'forestas'`) **non** entra nel commit.
- [ ] **Step 2: commit** (istruzione per il dev, nella stessa PR del ticket) — `git add src/app/shared/map-core src/app/shared/wm-core && git commit -m "chore(oc:9196): bump map-core e wm-core"`

### Task 5: prova a mano su forestas

Requisiti: [R1](overview.md#r1)–[R7](overview.md#r7); `map-core` [R4](overview.md#r4) e routing.

- [ ] **Step 1: avvia** `npm start` da `wm-webapp`, con `shardName: 'forestas'` in locale.
- [ ] **Step 2: verifica, annotando l'esito in `notes.md`**:
  - senza search né filtri: mappa completa, identica a prima;
  - `nuoro`: lista 310, sulla mappa le stesse tracce, compresa `'Untanas de Su Tassu - Su Tassu (G 111B)`;
  - un filtro taxonomy, poi lo stesso filtro con `nuoro`: mappa uguale alla lista;
  - una ricerca senza risultati: nessuna traccia e lo stato vuoto;
  - dettaglio di una traccia aperto con `nuoro`: traccia aperta più le altre della ricerca;
  - layer aperto, con e senza `nuoro`; routing fra tappe con una search attiva;
  - click vicino a una traccia nascosta con `nuoro`, con un layer aperto e con un filtro taxonomy: non si apre nulla;
  - rete disattivata dai DevTools, poi una ricerca: la mappa torna alla sottostringa ([R7](overview.md#r7));
  - battitura veloce di `nuoro`: la mappa non passa per uno stato vuoto o completo ([R5](overview.md#r5)).
- [ ] **Step 3: verifica nell'app** (`webmapp-app`, con gli stessi commit dei submodule) almeno `nuoro` e la ricerca offline.
