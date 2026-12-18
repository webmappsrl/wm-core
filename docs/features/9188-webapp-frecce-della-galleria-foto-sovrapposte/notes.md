> Ticket: oc:9188
> Overview approvata il 2026-12-18 · impronta `6de4be5712599b90f450a295f1cd0ea6244bf380`

# Notes — Webapp: frecce della galleria foto sovrapposte

## Modifiche ai requisiti

Nessuna.

## Divergenze dal piano, task per task

### Task 1: posizione delle frecce

Il parametro nuovo del costruttore è opzionale, `private _elementRef?: ElementRef<HTMLElement>`,
e non obbligatorio come scriveva il piano. Messo in fondo ma obbligatorio, lo spec
`image-detail-presentation.spec.ts`, che chiama `new ImageGalleryComponent(...)` con quattro
argomenti, non compilerebbe più: TypeScript chiede anche il quinto. Per Angular non cambia nulla,
perché `ElementRef` si inietta sempre. `updateArrowTop()` esce senza fare nulla se manca.

Oltre allo spec (`CI=true npx ng test wm-core --configuration=ci`: 1287 test, tutti in SUCCESS) ho
lanciato `npx ng build` in wm-webapp, che compila il template della galleria: lo spec non lo fa.
Esito: build completata, nessun errore.

- **Scartato:** aggiornare lo spec passando un quinto argomento, che avrebbe toccato un test
  estraneo al ticket.

## Bug trovati

### 2026-12-18 — Frecce 3,5px sotto il centro della foto
Misurando in locale il POI 16 di forestas, su Chrome 159, il centro delle frecce era a y 380,5 e
quello della foto a y 377. La causa è il margine verticale di default di `ion-button`, 4px, che con
`translateY(-50%)` sposta il pulsante. Corretto con `margin-top: 0; margin-bottom: 0` sulle frecce,
su richiesta del dev: dopo la correzione frecce e foto hanno il centro alla stessa altezza.

## Decisioni

### 2026-12-18 — Challenge saltata
- **Decide:** dev
- **Perché:** scelta del dev dopo l'approvazione dell'overview; la revisione adversariale avviata è stata fermata senza usarne l'esito.

### 2026-12-18 — Nessun bump del puntatore di wm-core
- **Decide:** dev
- **Perché:** il bump in wm-webapp e in webmapp-app lo fa il dev a parte. Nell'app nativa le frecce non compaiono comunque (`confIsMobile` vero su Android e iOS).

### 2026-12-18 — Verifica solo a mano
- **Decide:** dev
- **Perché:** per ora nessuno spec né test Cypress nuovo; la prova è il Task 4 del piano.
- **Scartato:** spec Karma sullo stato disabilitato e test Cypress sulla posizione, proposti come protezione dalla regressione.

### 2026-12-18 — Posizione verticale calcolata dal componente
- **Decide:** dev, approvando il piano
- **Perché:** il tema dell'app 75 porta la foto a 141px e il nome dell'immagine allunga lo swiper: solo la misura della foto vera la centra in tutti i casi.
- **Scartato:** `top` fisso a 85px in CSS, che con il tema 75 sbaglia di 4,5px; una variabile aggiunta al tema 75, che toccherebbe il CSS di un cliente.

### 2026-12-18 — Tag di contenuto saltati
- **Decide:** dev

## Follow-up

- Spec Karma sullo stato disabilitato delle frecce e test Cypress sulla loro posizione.
- Prova a mano non ancora fatta: Firefox e Safari, nome dell'immagine sotto la foto, tema
  dell'app 75, fine della galleria e trascinamento, una sola foto ed emulazione mobile, altre
  lingue, Tab e VoiceOver. Viene dai rischi dell'overview, insieme ai due che seguono.
- Le frecce coprono il bordo della prima e dell'ultima foto visibile: un clic lì va alla freccia.
- La correzione arriva a wm-webapp e webmapp-app solo con il bump del puntatore, che fa il dev.
- Ricerca nelle call fallita per tutta la sessione: sotto Google Meet nessuna cartella con `scr-umwe-bmapp` nel titolo. Va controllato se la serie dello scrum ha cambiato nome.
