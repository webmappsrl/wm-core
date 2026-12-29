> Ticket: oc:9244 (comprende la parte sullo scorrimento di oc:9254)
> Stato: seguito senza divergenze

# Bandierina e codice catastale in `wm-core` — piano

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development o superpowers:executing-plans, task per task.

**Goal:** variante `.forestas` di `wm-track-properties` con bandierina, riga «Codice catastale» e titolo fermo nella webapp.

**Architecture:** un'opzione sola, `showRegistryCode`, spenta nella base e accesa dalla variante, come `showDiaries`. Il template resta uno. La bandierina è un componente a sé, che l'app riusa nel proprio titolo.

**Spec:** [overview.md](overview.md). Si esegue **per primo**; seguono i piani di `wm-webapp` e `webmapp-app`.

## Global Constraints
- Branch `feature/oc-9244-dalla-app-non-compare-da-nessuna-parte-il-numero-sentiero-o-il-codice-cammino`, da `develop`, in tutti e tre i repo.
- **Nessun commit, `git add` o push durante l'esecuzione**: i messaggi di commit qui sotto sono solo testo.
- Non modificare `overview.md`. Identificatori in inglese; commenti e descrizioni dei test in italiano.
- Colori `#C8102E`, `#fff`, `#1A1A1A`. `ref` e `registry_code` non si trasformano mai.
- Percorsi relativi a `projects/wm-core/src/`. Test, dalla radice del submodule: `nvm use 22 && npm ci` una volta, poi `CI=true npx ng test wm-core --configuration=ci`.
- Negli spec `TestBed.resetTestingModule()` in `beforeEach` e in `afterEach`; `wmtrans` si sostituisce con una pipe finta che restituisce la chiave.

## Review Focus
- Traccia senza `forestas` o con `forestas: {}`: nessuna riga e nessun errore → test nel Task 2.
- Traccia con `ref` nel build di default: nessuna bandierina → test nel Task 3.
- Passaggio da una traccia con codice a una senza: la bandierina sparisce → test nel Task 3.
- Nome oltre i 100 caratteri: la bandierina resta intera → prova nel browser, piano di `wm-webapp`.
- POI e disegno di una traccia: nessuna riga → test nel Task 2, valore di default dell'input.

### Task 1: componente della bandierina
Requisiti: [R2](overview.md#r2), [R4](overview.md#r4), [R9](overview.md#r9), [R11](overview.md#r11)

**Files:** Create `trail-flag/trail-flag.component.{ts,html,scss,spec.ts}`; Modify `wm-core.module.ts` (array `declarations`), `localization/i18n/{it,en,de,es,fr,pr,sq}.ts`

**Produces:** `WmTrailFlagComponent`, selettore `wm-trail-flag`, `@Input() code: string | null = null`; classe CSS `.wm-trail-flag`.

- [ ] Spec che fallisce:
  - `con un codice lo mostra intero`: `code = 'C-450A'` → `.wm-trail-flag-code` ha testo `C-450A`
  - `senza codice non rende nulla`: `null` e `''` → `.wm-trail-flag` assente
  - `il codice ha un'etichetta per screen reader`: `.wm-trail-flag-label` contiene `Numero del sentiero`
- [ ] Lancia i test: falliscono perché il componente non esiste.
- [ ] Implementa. `OnPush`, `ViewEncapsulation.None`, `standalone: false`. L'etichetta è nel DOM ma nascosta alla vista (tecnica `clip-path`, non `display: none`). Stile ripreso da `.wm-flag` di `wp-forestas`:
  ```scss
  background: linear-gradient(to right, #C8102E 0, #C8102E .55em, #fff .55em, #fff calc(100% - .55em), #C8102E calc(100% - .55em));
  padding: .55em 1.2em; line-height: 1; font-weight: 700; letter-spacing: .02em;
  color: #1A1A1A; border-radius: 2px; box-shadow: 0 0 0 1px rgba(0, 0, 0, .18);
  white-space: nowrap; flex: none;
  ```
- [ ] Traduzioni di `'Numero del sentiero'`: it uguale · en `Trail number` · de `Wegnummer` · es `Número del sendero` · fr `Numéro du sentier` · pr `Número do trilho` · sq `Numri i shtegut`.
- [ ] Test verdi. Commit: `feat(oc:9244): componente wm-trail-flag`

### Task 2: riga «Codice catastale»
Requisiti: [R3](overview.md#r3), [R4](overview.md#r4), [R5](overview.md#r5), [R7](overview.md#r7)

**Files:** Modify `tab-detail/tab-detail.component.{ts,html}`, i sette file di lingua; Create `tab-detail/tab-detail.component.spec.ts`

**Produces:** `WmTabDetailComponent` con `@Input() showRegistryCode = false`.

- [ ] Spec che fallisce, con `Store` finto (`select: () => of({})`):
  - `spento per default non mostra il codice`: `properties.forestas.registry_code = 'Z-SU-C-450'` → nessuna riga con etichetta `Codice catastale`
  - `acceso mostra il codice come prima riga`: primo figlio di `ion-list` è `wm-detail-row` con testo `Z-SU-C-450`
  - `acceso ma senza codice non mostra la riga`: `{}`, `{forestas: {}}`, `{forestas: {registry_code: null}}`
- [ ] Implementa come primo elemento di `ion-list`: `wm-detail-row`, `icon="icon-outline-flag"`, `label="Codice catastale"`.
- [ ] Traduzioni di `'Codice catastale'`: it uguale · en `Register code` (come il sito) · de `Katastercode` · es `Código catastral` · fr `Code cadastral` · pr `Código cadastral` · sq `Kodi kadastral`.
- [ ] Test verdi. Commit: `feat(oc:9244): codice catastale nei dettagli tecnici`

### Task 3: variante `.forestas` di `wm-track-properties`
Requisiti: [R1](overview.md#r1), [R3](overview.md#r3), [R5](overview.md#r5), [R6](overview.md#r6), [R8](overview.md#r8), [R10](overview.md#r10)

**Files:** Modify `track-properties/track-properties-base.component.ts`, `track-properties.component.html`, `track-properties-base.component.spec.ts`; Create `track-properties/track-properties.component.forestas.{ts,scss}`

**Consumes:** `wm-trail-flag [code]`; `wm-tab-detail [showRegistryCode]`.
**Produces:** nella base `readonly showRegistryCode: boolean = false`; variante `TrackPropertiesComponent` nel file `.forestas.ts`, che non importa mai `track-properties.component.ts`.

- [ ] Spec che fallisce:
  - `default e camminiditalia non mostrano il codice`: `showRegistryCode` è `false`
  - `la variante forestas lo mostra`: `true`; `showDiaries` è `false`; selettore `wm-track-properties`
  - reso con figli finti: con la variante e `ref: 'C-450'` c'è `wm-trail-flag`; passando a una traccia senza `ref` sparisce; con il default non c'è mai
- [ ] Template: `span.wm-track-details-header` e `wm-trail-flag` stanno in un nuovo `div.wm-track-details-title`, che nel default non ha stile. `showRegistryCode` passa a `wm-tab-detail`.
- [ ] Variante: stesso `templateUrl`, `styleUrls` di default più `.forestas.scss`. Il foglio contiene:
  - `.wm-track-details-title`: `display: flex; align-items: center; gap: 8px`; il titolo ha `flex: 0 1 auto; min-width: 0` e va a capo
  - `.details-container wm-track-properties > ion-header`: `position: sticky; top: 0; z-index: 10; background: var(--wm-color-light)`. `.details-container` esiste solo nella webapp.
- [ ] Tutti i test di `wm-core` verdi. Commit: `feat(oc:9244): variante forestas del dettaglio traccia`
