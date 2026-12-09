# Troncamento della descrizione in `wm-tab-description` — piano di implementazione

> Stato: eseguito il 2026-12-09, con le divergenze registrate in [notes.md](notes.md) sui task 1, 2, 3 e 5 e le correzioni della review finale.

> ⚠️ Dopo l'esecuzione la review finale ha cambiato parte del codice dei task 1-3: [notes.md](notes.md#review-finale)

> **Per chi esegue:** sotto-skill richiesta: superpowers:subagent-driven-development oppure
> superpowers:executing-plans, task per task. I passi usano le checkbox (`- [ ]`).
> **Nessun commit durante l'esecuzione**: i passi «Commit» sono istruzioni testuali per il dev.

**Obiettivo:** la descrizione HTML si tronca a righe intere con i «…», il «mostra altro» compare
solo quando serve e si ricalcola, l'apertura e la chiusura sono animate.

**Architettura:** il taglio lo fa solo `-webkit-line-clamp`, senza `max-height`. Il numero di righe
lo decide il componente in JS: da `--wm-description-max-lines` (default 5) oppure dalle righe vere
del testo che stanno in `--wm-description-max-height`. Il troncamento è `scrollHeight >
clientHeight`, ricalcolato da un `ResizeObserver` e a ogni cambio dell'HTML renderizzato.
L'animazione usa la Web Animations API sull'altezza misurata.

**Stack:** Angular 22 (NgModule, `standalone: false`, OnPush, `ViewEncapsulation.None`), RxJS,
Karma + Jasmine 6 lanciati dall'app.

**Spec:** [overview.md](overview.md)

Percorsi relativi a `wm-core/projects/wm-core/src/` salvo dove indicato. L'app è
`webmapp-app/core/`.

## Vincoli globali

- Identificatori in inglese; commenti, JSDoc e descrizioni dei test in italiano.
- Classi CSS nuove con prefisso `wm-`; la classe esistente `webmapp-pageroute-tabdescription-description` resta (i temi la usano), nessuna nuova `webmapp-`.
- Variabili CSS pubbliche: `--wm-description-max-lines` (default 5), `--wm-description-max-height`. La vecchia `--wm-max-description-lines` e la scrittura su `document.documentElement` spariscono.
- Variabile interna, scritta dal componente sull'elemento della descrizione: `--wm-description-clamp-lines`.
- Il componente resta in `wm-core.module.ts`, selettore `wm-tab-description`, input `description` invariato (stringa o oggetto per lingua, tradotto da `wmtrans`).
- Spec: `TestBed.resetTestingModule()` in `beforeEach` e `afterEach`; pipe `wmtrans` finta come in `layer-features-counter-badge.component.camminiditalia.spec.ts`; la fixture va spostata dentro un elemento `wm-tab-description` attaccato a `document.body`, perché gli stili sono annidati sotto il selettore.
- Test: `cd core && npm run test` dall'app, con Node 22.

## Punti da sorvegliare nella review

1. Testo che cambia lunghezza senza cambiare altezza del box (da 9 a 6 righe, sempre oltre il limite): il bottone deve restare; da 9 a 5 righe esatte deve sparire — copre il ricalcolo su HTML, non solo su resize (Task 2, test `ricalcola dopo il cambio di testo con box della stessa altezza`).
2. `<p>` con margini fra blocchi dentro `--wm-description-max-height`: nessuna riga parziale (Task 1, test `conta le righe con i margini fra paragrafi`).
3. Clic ripetuti sul toggle durante l'animazione: lo stato finale è quello dell'ultimo clic, nessuna altezza inline residua (Task 3, test `doppio clic durante l'animazione`).
4. Componente distrutto con animazione in corso: nessun errore e nessun observer vivo (Task 3, test `ngOnDestroy annulla l'animazione`).
5. Descrizione vuota o `null`: nessun bottone, nessun errore dall'observer (Task 2, test `descrizione assente`).

---

### Task 1: Calcolo delle righe — `tab-description/description-clamp.utils.ts`

> ⚠️ L'implementazione ha deviato da questo task: [notes.md](notes.md#task-1-calcolo-delle-righe--tab-descriptiondescription-clamputilsts)

Copre [R1](overview.md#r1), [R2](overview.md#r2), [R3](overview.md#r3).

**File:**
- Crea: `tab-description/description-clamp.utils.ts`
- Test: `tab-description/description-clamp.utils.spec.ts`
- Modifica (app): `core/tsconfig.spec.json` (`include`) e `core/angular.json` (`architect.test.options.include`): aggiungere `src/app/shared/wm-core/projects/wm-core/src/tab-description` nella forma usata dalle righe vicine

**Interfacce prodotte:**
- `export const DEFAULT_MAX_LINES = 5;`
- `export interface DescriptionClampConfig { maxLines: number; maxHeight: number | null; }`
- `export function readClampConfig(element: HTMLElement): DescriptionClampConfig` — legge le due variabili con `getComputedStyle(element).getPropertyValue`; `maxLines` intero ≥ 1 altrimenti `DEFAULT_MAX_LINES`; `maxHeight` in px se è una lunghezza in px > 0, altrimenti `null`.
- `export function getLineBottoms(element: HTMLElement): number[]` — fondi delle righe di testo, in px dall'inizio del content box (sotto il `padding-top`), ordinati e senza duplicati entro 1px, ricavati da `Range.getClientRects()` sui nodi di testo.
- `export function computeClampLines(element: HTMLElement, config: DescriptionClampConfig): number` — con `maxHeight === null` restituisce `maxLines`; altrimenti il numero di valori di `getLineBottoms` ≤ `maxHeight`, minimo 1.

- [ ] **Passo 1: scrivere i test** (`describe('description-clamp.utils')`), su un `div` attaccato a `document.body` con `width: 200px; font: 16px/20px Arial; padding-top: 10px`:
  - `readClampConfig senza variabili` → `{maxLines: 5, maxHeight: null}`;
  - `readClampConfig con variabili` (`--wm-description-max-lines: 3`, `--wm-description-max-height: 70px`) → `{maxLines: 3, maxHeight: 70}`;
  - `readClampConfig con valori non validi` (`abc`, `-2`) → default;
  - `getLineBottoms su 3 righe` → `[20, 40, 60]` (tolleranza 1px);
  - `computeClampLines per altezza` con `maxHeight: 70` → `3`;
  - `conta le righe con i margini fra paragrafi`: `<p style="margin:0 0 15px">` di 2 righe + `<p>` di 3 righe, `maxHeight: 70` → `3` (fondi 20, 40, 75…);
  - `line-height normal`: `font: 16px Arial`, `maxHeight` pari a 2 righe misurate → `2`.
- [ ] **Passo 2:** aggiungere la cartella ai due elenchi dell'app, lanciare `npm run test` e vedere fallire i test per import mancante.
- [ ] **Passo 3:** implementare le tre funzioni con le firme sopra, JSDoc in italiano.
- [ ] **Passo 4:** `npm run test`: verdi, e il totale della suite cresce di 7.
- [ ] **Passo 5 (commit, del dev):** `fix(troncamento-descrizione-tab-description): calcolo delle righe intere della descrizione`.

### Task 2: Troncamento e «mostra altro» nel componente

> ⚠️ L'implementazione ha deviato da questo task: [notes.md](notes.md#task-2-troncamento-e-mostra-altro-nel-componente)

Copre [R1](overview.md#r1), [R2](overview.md#r2), [R3](overview.md#r3), [R4](overview.md#r4), [R6](overview.md#r6), [R9](overview.md#r9).

**File:**
- Modifica: `tab-description/tab-description.component.ts`, `.html`, `.scss`
- Test: `tab-description/tab-description.component.spec.ts` (nuovo)

**Interfacce:**
- Consuma: `readClampConfig`, `computeClampLines` (Task 1).
- Produce per il Task 3: `isExpanded$: BehaviorSubject<boolean>`, `showExpandButton$: BehaviorSubject<boolean>`, `toggleExpand(): void`, `private _measure(): void`, `@ViewChild('descriptionElement') descriptionElement: ElementRef<HTMLElement>`.

Comportamento:
- Template: il `div` della descrizione ha `[class.wm-description-clamped]="!(isExpanded$ | async)"` (niente più `|| !showExpandButton`: parte chiuso, nessun lampo del testo intero). Il toggle diventa `<button type="button" class="wm-expand-button" [attr.aria-expanded]="isExpanded$ | async" (click)="toggleExpand()">` con le stesse etichette tradotte.
- SCSS: `.wm-description-clamped { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--wm-description-clamp-lines, 5); overflow: hidden; }`. Spariscono `max-height`, `transition`, `--wm-description-line-height` e la regola `.expanded`. `.wm-expand-button` azzera lo stile del bottone (`background: none; border: 0; padding: 0; font: inherit`) e tiene colore, sottolineato, grassetto e `margin-top: 8px`; `:focus-visible` con `outline: 2px solid var(--ion-color-primary)`.
- `_measure()`: se espanso o in animazione non fa nulla; altrimenti `computeClampLines(el, readClampConfig(el))`, scrive `--wm-description-clamp-lines` sull'elemento, poi `showExpandButton$` = `el.scrollHeight > el.clientHeight + 1`, emesso dentro `NgZone.run` solo se cambia.
- Trigger: `ngAfterViewInit` misura e crea un `ResizeObserver` sull'elemento (fuori da Angular con `NgZone.runOutsideAngular`, misura in `requestAnimationFrame`); `ngAfterViewChecked` confronta `el.innerHTML` con l'ultimo misurato e, se diverso, misura (copre cambio lingua e cambio descrizione).
- Setter `description`: tiene `_cleanTranslationObject`, toglie `_addTruncationClass` e la classe `truncable`; azzera `isExpanded$` e `showExpandButton$` (il resto lo fa `ngAfterViewChecked`).
- Spariscono `MAX_LINES`, `setInterval`, `_checkIfContentIsTruncated`, `_clearTruncationCheck`, la scrittura su `document.documentElement`.
- `ngOnDestroy`: `disconnect()` dell'observer e `cancelAnimationFrame` del frame in attesa.

- [ ] **Passo 1: scrivere i test** (`describe('WmTabDescriptionComponent')`), host `wm-tab-description` largo 200px con `font: 16px/20px Arial`, `LangService` mockato, pipe `wmtrans` finta impura che legge un dizionario modificabile dal test:
  - `testo lungo: 5 righe e bottone` → `getComputedStyle(el).webkitLineClamp === '5'`, bottone presente, `el.clientHeight === 10 + 100` (padding + 5 righe);
  - `testo corto: niente bottone` (2 righe);
  - `line-height normal: bottone sul testo lungo` ([R4](overview.md#r4), il caso della Home);
  - `--wm-description-max-lines: 3 sull'host` → clamp `3`;
  - `--wm-description-max-height: 70px` → clamp `3`, nessuna riga parziale: `el.clientHeight - 10` uguale al fondo della terza riga;
  - `HTML a più blocchi` (`<p><strong>A</strong>: b<br>c</p><p>…</p>` lungo) → bottone presente e `clientHeight` a righe intere;
  - `ricalcola dopo il cambio di lingua`: dizionario da testo corto a lungo, `detectChanges` → bottone presente;
  - `ricalcola dopo il cambio di testo con box della stessa altezza`: 9 → 6 righe bottone resta, 9 → 5 righe bottone sparisce;
  - `ricalcola al resize`: host da 200px a 2000px, attesa di due frame → bottone sparisce;
  - `cambio descrizione resetta lo stato`: aperta, nuova `description` → `aria-expanded="false"`;
  - `toggle da tastiera`: il toggle è un `button` con `type="button"` e `aria-expanded` che passa da `false` a `true` al clic (animazione finita con `getAnimations().forEach(a => a.finish())`);
  - `descrizione assente`: `null` → nessun bottone, nessun errore;
  - `ngOnDestroy disconnette l'observer`: spia su `ResizeObserver.prototype.disconnect`.
- [ ] **Passo 2:** `npm run test`: i test nuovi falliscono.
- [ ] **Passo 3:** implementare template, SCSS e componente come descritto; nel Task 2 `toggleExpand()` cambia solo lo stato (l'animazione arriva nel Task 3).
- [ ] **Passo 4:** `npm run test`: verdi, totale cresciuto di 13.
- [ ] **Passo 5 (commit, del dev):** `fix(troncamento-descrizione-tab-description): line-clamp a righe intere e ricalcolo del mostra altro`.

### Task 3: Animazione di apertura e chiusura

> ⚠️ L'implementazione ha deviato da questo task: [notes.md](notes.md#task-3-animazione-di-apertura-e-chiusura)

Copre [R5](overview.md#r5), [R6](overview.md#r6), [R8](overview.md#r8).

**File:** `tab-description/tab-description.component.ts`, spec del Task 2.

**Interfacce:** consuma quanto prodotto dal Task 2; aggiunge `private _animation: Animation | null`.

Comportamento di `toggleExpand()`:
- Con `window.matchMedia('(prefers-reduced-motion: reduce)').matches` cambia solo lo stato, senza animazione.
- **Apertura:** misura `from = el.clientHeight`, imposta `isExpanded$` a `true`, `ChangeDetectorRef.detectChanges()`, misura `to = el.scrollHeight`, `el.animate([{height: from + 'px'}, {height: to + 'px'}], {duration: 300, easing: 'ease-out'})` con `overflow: hidden` durante l'animazione.
- **Chiusura:** misura `from = el.clientHeight` e l'altezza chiusa `to` (ultima misura del Task 2, salvata da `_measure()` come `private _closedHeight: number`), anima `from → to` con `duration: 250, easing: 'ease-in'`; a `finished` imposta `isExpanded$` a `false`, così il clamp e i «…» tornano alla fine.
- Un clic durante un'animazione la annulla (`cancel()`) e parte dallo stato visibile in quel momento.
- Il setter `description` e `ngOnDestroy` annullano `_animation`; il `finished` di un'animazione annullata non cambia lo stato (catch del rifiuto).

- [ ] **Passo 1: aggiungere i test:**
  - `apre con animazione`: dopo il clic `el.getAnimations().length === 1`; dopo `finish()` `el.clientHeight === el.scrollHeight`;
  - `chiude con animazione`: a metà chiusura `aria-expanded` è ancora `true`; dopo `finish()` è `false` e il clamp è `5`;
  - `reduced motion`: `spyOn(window, 'matchMedia').and.returnValue({matches: true} as MediaQueryList)` → nessuna animazione, stato cambiato subito;
  - `doppio clic durante l'animazione`: apertura, secondo clic subito → stato finale chiuso, nessuno stile `height` inline residuo;
  - `cambio descrizione durante l'animazione`: animazione annullata, `aria-expanded="false"`;
  - `ngOnDestroy annulla l'animazione`: nessun errore dopo `fixture.destroy()` con animazione in corso.
- [ ] **Passo 2:** `npm run test`: falliscono.
- [ ] **Passo 3:** implementare.
- [ ] **Passo 4:** `npm run test`: verdi, totale cresciuto di 6.
- [ ] **Passo 5 (commit, del dev):** `fix(troncamento-descrizione-tab-description): animazione di mostra altro e mostra meno`.

### Task 4: Tema 75 di geohub

> ⚠️ L'implementazione ha deviato da questo task: [notes.md](notes.md#task-4-tema-75-di-geohub)

Copre [R7](overview.md#r7).

**File:** `assets/theme/geohub/75.css:335-345`.

- [ ] **Passo 1:** prima della modifica, nell'app con lo shard geohub e app 75, annotare dal browser per la descrizione di una traccia: `line-height`, `font-size`, `padding-top`, altezza del box chiuso, `margin-top` del bottone.
- [ ] **Passo 2:** sulla regola `wm-tab-description .webmapp-pageroute-tabdescription-description` togliere `max-height`; tenere `font-size`, `line-height: 26px`, `padding: 0`, `margin-bottom: 0` (nessuno blocca l'altezza aperta). Aggiungere `wm-tab-description { --wm-description-max-lines: 5; }`. Nessun riferimento a `--wm-max-description-lines` deve restare nel repo (`grep -rn "wm-max-description-lines"` vuoto).
- [ ] **Passo 3:** se l'ambiente di 75 è raggiungibile, rifare le misure del Passo 1: box chiuso alto `5 × 26 = 130px`, stessi spazi; aprire e chiudere la descrizione. Altrimenti lasciarlo alla verifica del dev, come previsto dall'overview.
- [ ] **Passo 4 (commit, del dev):** `fix(troncamento-descrizione-tab-description): tema 75 sulle variabili nuove della descrizione`.

### Task 5: Verifica a mano su camminiditalia

> ⚠️ L'implementazione ha deviato da questo task: [notes.md](notes.md#task-5-verifica-a-mano-su-camminiditalia)

Copre [R3](overview.md#r3), [R4](overview.md#r4), [R5](overview.md#r5), [R9](overview.md#r9) sul prodotto vero.

- [ ] **Passo 1:** `cd core && npm start` con lo shard camminiditalia; Chrome con viewport mobile (390×844).
- [ ] **Passo 2:** `/home?layer=56`: la descrizione del layer mostra 5 righe con «…» e il «mostra altro»; apertura e chiusura animate.
- [ ] **Passo 3:** mappa, tappa 434 del layer 56: quinta riga «ATTENZIONE…» intera, nessuna riga tagliata; il pannello resta della sua altezza e il testo aperto si legge scorrendo.
- [ ] **Passo 4:** cambio lingua in inglese a descrizione chiusa: il bottone si ricalcola. Rotazione del viewport (844×390): idem.
- [ ] **Passo 5:** tastiera: Tab arriva al bottone con il focus visibile, Invio apre e chiude.
- [ ] **Passo 6:** riportare l'esito in `notes.md` e segnare a parte che iOS/WebKit resta da provare se non disponibile.
