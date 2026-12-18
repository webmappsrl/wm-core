> Ticket: oc:9188
> Stato: chiusa il 2026-12-18 · approvata il 2026-12-18

# Webapp: frecce della galleria foto sovrapposte

## Cosa cambia

Nel dettaglio di POI e tracce della webapp da desktop, le due frecce di `wm-image-gallery`
tornano ai due bordi dello swiper, una per lato, centrate in verticale sulla foto, con la stessa
posizione in ogni browser. In più diventano accessibili: hanno un nome tradotto, e la freccia che
non può più scorrere, sulla prima o sull'ultima foto, è disabilitata.

## Perché

Il cliente le vede una sopra l'altra a sinistra. Su Chrome 159 coprono anche il titolo
«Galleria», e la freccia «indietro» resta nascosta sotto la freccia «avanti». Succede anche in
produzione (esempio: `73.app.geohub.webmapp.it/?poi=41853`), su Firefox 158 e WebKit da prima, su
Chrome dalla 159.

La causa è nel CSS di wm-core, non nel browser. Le frecce sono `position: absolute` dentro
`wm-image-gallery`, che ha `position: relative` ma nessun `display`, quindi è un elemento in linea
con dentro un blocco (`wm-swiper`, `display: block`). Il riferimento per le frecce è quell'elemento
in linea spezzato dal blocco, che CSS 2.1 non definiva e che ogni browser misura a modo suo. Il
codice funzionava solo finché Chrome lo misurava a nostro favore.

## Punto di partenza

Codice di wm-core `f13215c`.

- `projects/wm-core/src/image-gallery/image-gallery.component.scss`: l'host `wm-image-gallery` ha
  `position: relative` e nessun `display`. I due `ion-button` sono `position: absolute`,
  `top: 50%`, `translateY(-50%)`, 45×45px, `z-index: 99`. `.left` ha solo `margin-left: 15px`,
  senza `left`. `.right` ha `right: 0` e `margin-right: 15px`. Aggiunti da `566d5d8a` (oc:4652);
  `position: relative` da `6dbcf2db`, lo stesso giorno, senza ticket.
- `image-gallery.component.html:18-24`: le frecce compaiono con `!(isMobile$|async)` e almeno due
  foto. Contengono solo un'`ion-icon`, senza `aria-label`.
- `image-gallery.component.ts:65-77`: `prev()` e `next()` chiamano `slidePrev()` e `slideNext()`
  di Swiper. Non c'è né `loop` né `rewind`, e i pulsanti non si disabilitano mai: sui bordi il clic
  non fa nulla.
- Sotto ogni foto (`wm-img`, alta 150px) può esserci il nome dell'immagine (`ion-text`, con
  `confOPTIONSShowMediaName`): l'altezza dello swiper è foto + nome + `padding: 10px 0`, quindi
  `top: 50%` dell'host non cade a metà della foto.
- `confIsMobile` è `isAndroid || isIos` (`services/device.service.ts:63-65`): dipende dallo user
  agent, non dalla larghezza dello schermo.
- `wm-tab-image-gallery` monta il titolo «Galleria» (`ion-label`) e sotto `wm-image-gallery`. Lo
  usano `wm-poi-properties` e `wm-track-properties`.
- Il tema `assets/theme/geohub/75.css` è l'unico che tocca la galleria: dimensioni delle foto
  (141px di altezza nel POI), larghezza delle `swiper-slide` (230px), font del nome. Non tocca né
  le frecce né l'host.
- Non ci sono spec su `prev()`/`next()` né test Cypress sulla galleria.

## Requisiti

- <a id="r1"></a>**R1** — Su desktop, con almeno due foto, la freccia «indietro» sta al bordo sinistro dello swiper e la freccia «avanti» al bordo destro, sovrapposte alle foto. Non sono mai una sopra l'altra e non coprono il titolo «Galleria», in Chrome, Firefox e Safari.
  - Verifica: a mano — Claude, 2026-12-18: misurato con `getBoundingClientRect()` su `localhost:4200/?poi=16` (forestas, 6 foto), Chrome 159: freccia «indietro» a 15px dal bordo sinistro dell'host, «avanti» a 15px dal destro, entrambe sotto il titolo «Galleria»; visto anche dal dev in locale. Firefox e Safari non verificati a mano
- <a id="r2"></a>**R2** — Le frecce sono centrate in verticale sulla foto, anche quando sotto la foto c'è il nome dell'immagine e anche con le dimensioni del tema dell'app 75.
  - Verifica: a mano — Claude, 2026-12-18: misurato con `getBoundingClientRect()` su `localhost:4200/?poi=16` (forestas, 6 foto), Chrome 159: centro della foto e delle frecce a y 376,8. Nome dell'immagine sotto la foto e tema dell'app 75 non verificati a mano
- <a id="r3"></a>**R3** — Entrambe le frecce scorrono le immagini.
  - Verifica: [image-gallery.component.ts](../../../projects/wm-core/src/image-gallery/image-gallery.component.ts) › `slideNext`: `prev()` e `next()` non sono cambiati; nessuna prova manuale
- <a id="r4"></a>**R4** — Con una sola foto, o con `confIsMobile` vero, le frecce non compaiono, come oggi.
  - Verifica: [image-gallery.component.html](../../../projects/wm-core/src/image-gallery/image-gallery.component.html) › `!(isMobile$|async) && imageGallery.length > 1`, condizione non modificata; nessuna prova manuale
- <a id="r5"></a>**R5** — [UX] Quando lo swiper è all'inizio la freccia «indietro» è disabilitata, quando è alla fine lo è la freccia «avanti». Tornano attive appena si può scorrere di nuovo, anche se lo spostamento è avvenuto trascinando le foto e non con le frecce.
  - Verifica: a mano — Claude, 2026-12-18: misurato con `getBoundingClientRect()` su `localhost:4200/?poi=16` (forestas, 6 foto), Chrome 159: «indietro» disabilitata all'avvio, «avanti» attiva. Fine della galleria e trascinamento non verificati a mano
- <a id="r6"></a>**R6** — [UX] Ogni freccia ha un nome accessibile tradotto, «Immagine precedente» e «Immagine successiva», in tutte e sette le lingue di `localization/i18n/`.
  - Verifica: a mano — Claude, 2026-12-18: misurato con `getBoundingClientRect()` su `localhost:4200/?poi=16` (forestas, 6 foto), Chrome 159: `aria-label` «Immagine precedente» / «Immagine successiva» sul pulsante interno dell'`ion-button`; chiavi nei sette file di [localization/i18n](../../../projects/wm-core/src/localization/i18n/it.ts) › `Immagine precedente`. Le altre lingue non verificate a mano
- <a id="r7"></a>**R7** — [UX] Le frecce si raggiungono con Tab, nell'ordine «indietro» → «avanti», con il focus visibile e non coperto.
  - Verifica: [image-gallery.component.scss](../../../projects/wm-core/src/image-gallery/image-gallery.component.scss) › `ion-focused`; Tab, focus e VoiceOver senza prova manuale
- <a id="r8"></a>**R8** — Nessun selettore o classe esistente della galleria cambia nome: le regole del tema `geohub/75.css` continuano ad applicarsi.
  - Verifica: [image-gallery.component.scss](../../../projects/wm-core/src/image-gallery/image-gallery.component.scss) › `.webmapp-pagepoi-info-body-photo`: nessun selettore rinominato, `git diff` del ticket senza righe tolte dai selettori

## Rischi

Superati: l'altezza delle foto del tema 75 (la posizione si misura sulla foto vera) e lo stato
disabilitato che deve seguire il trascinamento (si aggiorna all'evento `swiperprogress`).

Ancora aperti, spostati in `notes.md` › «Follow-up»:

- **La verifica è solo a mano**, e Firefox, Safari, tema 75 e screen reader non sono stati provati.
- **[UX] Le frecce coprono parte della prima e dell'ultima foto visibile**, come già previsto da
  oc:4652: un clic sul bordo della foto va alla freccia e non apre il dettaglio.
- **La correzione arriva ai prodotti solo con il bump del puntatore**, che il dev farà a parte, in
  wm-webapp e in webmapp-app. Fino ad allora gli esempi del ticket restano rotti.

## Out of scope

- Test automatici della galleria: spec Karma e test Cypress. Per ora la verifica è a mano.
- Il bump del puntatore di wm-core in wm-webapp e in webmapp-app: lo fa il dev.
- Il comportamento su mobile: le frecce restano nascoste con `confIsMobile` vero.
- Lo stile delle frecce: dimensione, colore e icone restano quelli di oc:4652.

## Moduli toccati

Toccati davvero, tutti in wm-core:

- `projects/wm-core/src/image-gallery/image-gallery.component.scss`
- `projects/wm-core/src/image-gallery/image-gallery.component.html`
- `projects/wm-core/src/image-gallery/image-gallery.component.ts`
- `projects/wm-core/src/localization/i18n/{it,en,de,es,fr,pr,sq}.ts`
- `docs/features/9188-webapp-frecce-della-galleria-foto-sovrapposte/`
- `docs/knowledge/immagini-e-galleria.md`, `CLAUDE.md` (indice della conoscenza), `.claude/rules/box-e-immagini.md`
