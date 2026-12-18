> Ticket: oc:9188
> Stato: seguito, con 1 divergenza annotata in notes.md

# Frecce della galleria foto — piano di implementazione

> **Per chi esegue:** sub-skill richiesta: superpowers:executing-plans (o subagent-driven-development). I passi usano le checkbox (`- [ ]`).
> **Nessun commit, `git add` o branch durante l'esecuzione:** i comandi di commit qui sotto sono istruzioni testuali per la chiusura. Il primo commit lo fa il dev. `overview.md` non si tocca: ogni cambiamento a un requisito va in `notes.md`.

**Obiettivo:** le due frecce di `wm-image-gallery` stanno ai due bordi dello swiper, centrate sulla foto, con la stessa posizione in ogni browser. Sono disabilitate quando non possono più scorrere e hanno un nome accessibile tradotto.

**Architettura:** l'host `wm-image-gallery` diventa `display: block`, così il riferimento delle frecce `position: absolute` è un blocco, uguale in ogni browser. La posizione verticale la decide una variabile CSS, `--wm-image-gallery-arrow-top`, che il componente calcola dal centro della prima foto: vale qualunque altezza imponga un tema. Lo stato ai bordi si legge da `isBeginning`/`isEnd` di Swiper, agli eventi che `swiper-container` emette e che risalgono fino all'host (`bubbles: true`, `node_modules/swiper/swiper-element.mjs:161`).

**Stack:** Angular 22 (`OnPush`, `ViewEncapsulation.None`), Ionic 9 `ion-button`, Swiper 14.5 (elemento `swiper-container`, prefisso degli eventi `swiper`).

**Spec:** [overview.md](overview.md)

## Vincoli globali

- Tutti i file stanno in wm-core, sotto `projects/wm-core/src/`. Niente bump del puntatore, né in wm-webapp né in webmapp-app.
- Nessun selettore o classe esistente cambia nome: `wm-image-gallery`, `.webmapp-pagepoi-info-body-photoslider`, `.webmapp-pagepoi-info-body-photo`, `ion-button.left`, `ion-button.right` restano tali ([R8](overview.md#r8)).
- Identificatori in inglese; commenti in italiano. Le nuove variabili CSS hanno il prefisso `wm-`.
- Chiavi i18n = testo italiano, ripetuto come valore in `it.ts`.
- Le frecce restano nascoste con una sola foto o con `confIsMobile` vero: la condizione `@if (!(isMobile$|async) && imageGallery.length > 1)` non cambia ([R4](overview.md#r4)).
- Il costruttore di `ImageGalleryComponent` mantiene i quattro parametri attuali nello stesso ordine. Quelli nuovi vanno in fondo, perché `image-detail-presentation.spec.ts` lo istanzia con `new` e quattro argomenti. Niente `inject()` in un field initializer: con `new` fuori dall'injection context lancerebbe NG0203.

## Punti da guardare in review

Nessun test automatico nuovo, per decisione del dev: questi casi si provano a mano nel Task 4.

- **Nome dell'immagine sotto la foto** (`confOPTIONSShowMediaName` attivo): le frecce restano a metà della foto, non a metà del blocco foto + nome.
- **Tema dell'app 75** (foto alte 141px nel POI): le frecce restano a metà della foto.
- **Trascinamento con il mouse o il trackpad** fino all'ultima foto: «avanti» diventa disabilitata anche se non si sono usate le frecce.
- **Tutte le foto visibili insieme** (due foto in un pannello largo): Swiper è sia all'inizio sia alla fine, quindi entrambe le frecce sono disabilitate. È il comportamento atteso, non un difetto.
- **Ridimensionamento della finestra** con la galleria aperta: posizione verticale e stato ai bordi si ricalcolano.

---

### Task 1: posizione delle frecce

> ⚠️ L'implementazione ha deviato da questo task: [notes.md](notes.md#task-1-posizione-delle-frecce)

Realizza [R1](overview.md#r1), [R2](overview.md#r2), [R4](overview.md#r4), [R8](overview.md#r8).

**File:**
- Modifica: `projects/wm-core/src/image-gallery/image-gallery.component.scss`
- Modifica: `projects/wm-core/src/image-gallery/image-gallery.component.ts`

**Interfacce:**
- Produce: `updateArrowTop(): void`, `onSwiperLayout(): void` (handler di `swiperafterinit` e `swiperresize`), il parametro di costruttore `private _elementRef: ElementRef<HTMLElement>` in fondo, la variabile CSS `--wm-image-gallery-arrow-top` impostata sull'host.

- [ ] **Passo 1: CSS dell'host e delle frecce**

In `wm-image-gallery`:
- aggiungi `display: block`, lasciando `position: relative`;
- in `ion-button` sostituisci `top: 50%` con `top: var(--wm-image-gallery-arrow-top, 85px)` e lascia `transform: translateY(-50%)`. 85px = `padding` 10px + metà della foto da 150px: è il valore di ripiego prima della prima misura;
- in `&.left` aggiungi `left: 0` accanto al `margin-left: 15px` esistente; `&.right` resta com'è.

Un commento in italiano sopra `display: block` spiega il perché: un host in linea con dentro un blocco dà a ogni browser un riferimento diverso per i figli assoluti (oc:9188).

- [ ] **Passo 2: `updateArrowTop(): void` in `image-gallery.component.ts`**

Cerca la prima `.webmapp-pagepoi-info-body-photo` dentro `this._elementRef.nativeElement`. Se non c'è, esci senza fare nulla. Altrimenti calcola `photoRect.top - hostRect.top + photoRect.height / 2` con `getBoundingClientRect()`, e scrivi il risultato sull'host con `style.setProperty('--wm-image-gallery-arrow-top', `${value}px`)`. Scrivere sullo stile non chiede change detection.

- [ ] **Passo 3: `onSwiperLayout(): void`**

Decorala con `@HostListener('swiperafterinit')` e `@HostListener('swiperresize')`: chiama `updateArrowTop()`. Il Task 2 le aggiunge una seconda chiamata.

- [ ] **Passo 4: verifica che compili e che lo spec esistente resti verde**

Da `src/app/shared/wm-core/`: `nvm use 22 && CI=true npx ng test wm-core --configuration=ci`
Atteso: build senza errori, e i due casi di `ImageGalleryComponent.showPhoto: il contenitore (oc:8406)` in PASS.

- [ ] **Passo 5: commit (testuale, lo fa il dev)**

```bash
git add projects/wm-core/src/image-gallery/image-gallery.component.scss projects/wm-core/src/image-gallery/image-gallery.component.ts
git commit -m "fix(oc:9188): frecce della galleria ai due bordi e centrate sulla foto"
```

### Task 2: frecce disabilitate ai bordi

Realizza [R3](overview.md#r3), [R5](overview.md#r5).

**File:**
- Modifica: `projects/wm-core/src/image-gallery/image-gallery.component.ts`
- Modifica: `projects/wm-core/src/image-gallery/image-gallery.component.html`

**Interfacce:**
- Consuma: `onSwiperLayout()` del Task 1.
- Produce: `isAtStart$: BehaviorSubject<boolean>` (iniziale `true`), `isAtEnd$: BehaviorSubject<boolean>` (iniziale `false`), `updateEdgeState(): void`, `onSwiperProgress(): void`.

- [ ] **Passo 1: stato ai bordi nel componente**

- `updateEdgeState()` legge `this.slider?.swiper`. Se c'è, fa `next()` su `isAtStart$` con `swiper.isBeginning` e su `isAtEnd$` con `swiper.isEnd`, solo se il valore cambia.
- `onSwiperProgress()`, decorata con `@HostListener('swiperprogress')`, chiama `updateEdgeState()`. L'evento `progress` di Swiper scatta a ogni spostamento: clic sulle frecce, trascinamento, ridimensionamento.
- `onSwiperLayout()` del Task 1 chiama anche `updateEdgeState()`, perché all'avvio e dopo un `init()` di `wm-swiper`, che distrugge e ricrea l'istanza, lo stato va riletto.

`prev()` e `next()` restano come sono.

- [ ] **Passo 2: template**

Sul `ion-button.left`: `[disabled]="isAtStart$ | async"`. Sul `ion-button.right`: `[disabled]="isAtEnd$ | async"`. Lo stile da disabilitato è quello di Ionic (opacità ridotta, nessun clic): non aggiungere CSS.

- [ ] **Passo 3: verifica**

Stesso comando del Task 1, passo 4. Atteso: build senza errori, spec in PASS.

- [ ] **Passo 4: commit (testuale)**

```bash
git add projects/wm-core/src/image-gallery/image-gallery.component.ts projects/wm-core/src/image-gallery/image-gallery.component.html
git commit -m "fix(oc:9188): frecce della galleria disabilitate a inizio e fine"
```

### Task 3: nome accessibile e focus

Realizza [R6](overview.md#r6), [R7](overview.md#r7).

**File:**
- Modifica: `projects/wm-core/src/image-gallery/image-gallery.component.html`
- Modifica: `projects/wm-core/src/image-gallery/image-gallery.component.scss`
- Modifica: `projects/wm-core/src/localization/i18n/{it,en,de,es,fr,pr,sq}.ts`

- [ ] **Passo 1: template**

- Su `ion-button.left`: `[attr.aria-label]="'Immagine precedente' | wmtrans"`.
- Su `ion-button.right`: `[attr.aria-label]="'Immagine successiva' | wmtrans"`.
- Sulle due `ion-icon`: `aria-hidden="true"`.

È lo stesso schema di `diary-form.component.html:5`. L'ordine nel DOM resta «indietro» → «avanti», ed è anche l'ordine di Tab.

- [ ] **Passo 2: chiavi i18n**

Aggiungi in fondo a ciascun file, prima della `};` finale, le due chiavi:

| File | `'Immagine precedente'` | `'Immagine successiva'` |
|---|---|---|
| `it.ts` | `'Immagine precedente'` | `'Immagine successiva'` |
| `en.ts` | `'Previous image'` | `'Next image'` |
| `de.ts` | `'Vorheriges Bild'` | `'Nächstes Bild'` |
| `es.ts` | `'Imagen anterior'` | `'Imagen siguiente'` |
| `fr.ts` | `'Image précédente'` | `'Image suivante'` |
| `pr.ts` | `'Imagem anterior'` | `'Próxima imagem'` |
| `sq.ts` | `'Imazhi i mëparshëm'` | `'Imazhi tjetër'` |

Prima di aggiungerle, verifica con `grep -n "Immagine precedente\|Immagine successiva" projects/wm-core/src/localization/i18n/*.ts` che non esistano già: due chiavi uguali nello stesso file non compilano.

- [ ] **Passo 3: focus visibile**

In `ion-button` dello `.scss` aggiungi `&.ion-focused { outline: 2px solid var(--ion-color-primary); outline-offset: 2px; }`. Ionic mette `ion-focused` solo con il focus da tastiera.

- [ ] **Passo 4: verifica**

Stesso comando del Task 1, passo 4. Atteso: build senza errori, spec in PASS.

- [ ] **Passo 5: commit (testuale)**

```bash
git add projects/wm-core/src/image-gallery/image-gallery.component.html projects/wm-core/src/image-gallery/image-gallery.component.scss projects/wm-core/src/localization/i18n/*.ts
git commit -m "fix(oc:9188): nome accessibile e focus visibile per le frecce della galleria"
```

### Task 4: prova a mano

Verifica [R1](overview.md#r1)–[R8](overview.md#r8). La fa il dev, e l'esito va nelle righe `Verifica` dell'overview alla chiusura.

- [ ] **Passo 1:** da wm-webapp, `npm start`. Il submodule si usa dal working tree, quindi le modifiche ci sono già senza bump.
- [ ] **Passo 2:** su Chrome, Firefox e Safari, apri un POI e una traccia con almeno tre foto:
  - una freccia per lato, a metà della foto, mai sopra il titolo «Galleria» ([R1](overview.md#r1), [R2](overview.md#r2));
  - entrambe scorrono ([R3](overview.md#r3));
  - all'avvio «indietro» è disabilitata; arrivando all'ultima foto, con le frecce e poi trascinando, «avanti» è disabilitata ([R5](overview.md#r5)).
- [ ] **Passo 3:** un POI con una sola foto non mostra frecce; con l'emulazione di un dispositivo iOS o Android in DevTools e la pagina ricaricata non compaiono ([R4](overview.md#r4)).
- [ ] **Passo 4:** con il tema dell'app 75 e con il nome delle immagini attivo, le frecce restano a metà della foto ([R2](overview.md#r2), [R8](overview.md#r8)).
- [ ] **Passo 5:** con Tab si raggiunge prima «indietro» e poi «avanti», il bordo del focus si vede, e uno screen reader (VoiceOver) legge «Immagine precedente» e «Immagine successiva», tradotte cambiando lingua ([R6](overview.md#r6), [R7](overview.md#r7)).
