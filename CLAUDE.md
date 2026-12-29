# wm-core — CLAUDE.md

## Cos'è questo repo

Libreria Angular condivisa (`wm-core`, v2.0.0), montata come **submodule Git** da due prodotti
diversi: `wm-webapp` (sotto `src/app/shared/wm-core`) e `webmapp-app` (sotto
`core/src/app/shared/wm-core`). Distribuisce componenti, servizi e store NgRx usati da entrambi.

Stack: Angular 22, Ionic 9, NgRx 22, OpenLayers 10, ngx-translate 18. Accanto vivono altri due
submodule condivisi dagli stessi consumer, `map-core` (mappa e direttive OpenLayers) e
`wm-types` (tipi condivisi).

Qui vive il **dominio**: come funziona un meccanismo e quali vincoli valgono per chiunque lo
monti. Ciò che vale per un prodotto solo — pagine, temi di shard, configurazioni di build — resta
nel repo di quel prodotto.

## Regole del repo

- **I test E2E non vivono qui.** Cypress sta nei prodotti che montano questa libreria — in
  `wm-webapp` sotto `cypress/`, nell'app sotto `core/cypress/` — e lì vivono anche le regole su
  come si scrivono. Qui resta la procedura, perché il dominio che quei test esercitano è questo:
  [docs/howto/test-e2e-cypress.md](docs/howto/test-e2e-cypress.md).
- **`wm-core` dipende da `map-core`, mai il contrario.** Gli import `@map-core/…` in questa
  direzione sono normali — li usano nove file, da `slope-chart` a `geobox-map` — mentre un import
  di `wm-core` dentro `map-core` rompe l'invariante che quella libreria dichiara di garantire. La
  regola, vista dall'altro lato, sta nel suo `CLAUDE.md`.
- **Una modifica qui arriva a entrambi i prodotti.** Prima di cambiare un componente condiviso,
  considera che i consumer hanno temi e varianti propri che questo repo non vede.
- **Nei file `localization/i18n/*.ts` la chiave è il testo italiano**, ripetuto come valore anche in
  `it.ts` (`'Richiedi certificazione': 'Demander la certification'`), mai una chiave strutturata
  come `passport.cta.title`. Prima di aggiungerne una, cerca se lo stesso testo esiste già: due
  chiavi uguali nello stesso file non compilano.
- **Distanza, tempi, velocità e dislivello di una traccia UGC si calcolano solo in
  `utils/ugc-track-stats.ts`**, letti tramite `UgcTrackStatsService`: è la traduzione della
  specifica di wm-package e i suoi casi di test sono condivisi. Una regola che cambia si cambia in
  entrambi i repo, insieme alle fixture.
- **La CI di questo repo controlla i temi, non i test.** `.github/workflows/test.yml` confronta
  l'elenco dei nove temi per istanza con quello atteso, per nome. **I test unitari qui non girano**:
  questo repo da solo non compila, perché `tsconfig.json` risolve `@wm-types/*` e `@map-core/*` in
  cartelle che esistono solo dentro un prodotto. Restano coperti dalla CI dei due consumer, dove
  l'ambiente c'è già.
- **L'elenco dei clienti vive in quattro posti**: la cartella `assets/theme/`, l'elenco nel
  workflow, e il `theme-manifest.json` di ciascuno dei due prodotti. Aggiungere o dismettere un
  cliente li tocca tutti e quattro. **Il workflow ne controlla due**: cartella ed elenco che
  divergono fanno diventare rossa la PR qui. **I due manifest vivono in altri repo e nessuno li
  segnala**: te ne accorgi quando la build di quel prodotto si ferma (oc:8613).

## Comandi

| Cosa | Comando |
|---|---|
| Test unitari | `npm run test` |
| Test in watch | `npm run test:watch` |
| Test single-run (CI) | `npm run test:single` |
| Documentazione (Compodoc) | `npm run compodoc` |
| Test E2E | **non si lanciano da qui**: Cypress vive nel consumer, in `wm-webapp` con `npm run e2e` (o `cy:open` per la GUI) |

## Convenzioni

- **Gli ID dei ticket hanno la forma `oc:<numero>`** e vengono da Orchestrator.
- **Ogni documento sotto `docs/features/` inizia con `> Ticket: oc:<ID>`**, e lo slug della
  cartella è `<ID>-<titolo-in-kebab-case>`.
- **Lo scope dei commit porta il ticket**: `feat(oc:<ID>): …`, `fix(oc:<ID>): …`,
  `refactor(oc:<ID>): …`.
- **`docs/` ha tre destinazioni, e rispondono a domande diverse**: `features/` è il cantiere di un
  lavoro (com'è andato, immutabile), `knowledge/` la conoscenza per argomento (perché funziona
  così, per chi deve cambiarlo), `howto/` le procedure (come si fa). Le trappole non stanno in
  nessuna delle tre: stanno in `.claude/rules/`.
- **Gli import di Ionic per moduli e servizi vengono da `@ionic/angular/lazy`** (`IonicModule`,
  `ModalController`, `IonNav`…): da Ionic 9 `@ionic/angular` esporta i componenti standalone,
  che dentro un NgModule non funzionano (oc:9073).
- **Gli identificatori sono in inglese**, anche quando il testo che mostrano è in italiano:
  `hasContacts$`, non `hasInformazioni$`. Vale per classi CSS, variabili CSS, membri e variabili
  TypeScript; la prosa — commenti, documentazione, descrizioni dei test — resta in italiano.
- **I nuovi selettori e le nuove classi CSS usano il prefisso `wm-`**, non `webmapp-`:
  `wm-poi-properties`, `.wm-poi-properties-title`. Sui selettori la transizione è quasi finita —
  restano `webmapp-title` e `webmapp-meta` — mentre un quarto delle classi nei template è ancora
  `webmapp-`, concentrato in famiglie vecchie come `webmapp-pageroute-tabdetail-*`. Non vanno
  reintrodotte, nemmeno toccando un file che le usa ancora.
- **Documentazione, commenti e messaggi di commit sono in italiano.** I termini tecnici restano in
  inglese: commit, branch, merge, build, deploy, review.

## Conoscenza

Il dettaglio di ogni lavoro sta nel proprio cantiere sotto `docs/features/<slug>/`. Qui c'è solo l'indice per argomento.

| Argomento | Cosa copre | Ticket | Pagina |
|---|---|---|---|
| Aggiornamenti dell'app | Controllo versione al ritorno in foreground, listener Capacitor nel service | oc:8174 | [docs/knowledge/aggiornamenti-app.md](docs/knowledge/aggiornamenti-app.md) |
| Ambiente e hostname | Riconoscimento dello shard dall'hostname, domini di anteprima a N parti | oc:8031 | [docs/knowledge/ambiente-e-hostname.md](docs/knowledge/ambiente-e-hostname.md) |
| Box informativi configurabili | Accordion custom `wm-config-detail`, apertura multipla, meccanismo di assestamento rimosso | oc:8181, oc:8458, oc:8427 | [docs/knowledge/config-detail.md](docs/knowledge/config-detail.md) |
| Cache delle API e log in produzione | Header condizionale in `handleApiCache`, triage dei `console.*` | oc:8374, oc:8369 | [docs/knowledge/cache-e-log.md](docs/knowledge/cache-e-log.md) |
| Dati tecnici e pulizia GPS delle tracce UGC | `stats` del server o calcolo locale con la regola del backend, pulizia incrementale in registrazione, casi di test condivisi con wm-package | oc:8743 | [docs/knowledge/8743-app-dettagli-tecnici-e-mappa-delle-tracce-ugc-dai-dati-del-server-calcolo-al-volo-con-la-stessa-pulizia-gps-se-non-sincronizzate.md](docs/knowledge/8743-app-dettagli-tecnici-e-mappa-delle-tracce-ugc-dai-dati-del-server-calcolo-al-volo-con-la-stessa-pulizia-gps-se-non-sincronizzate.md) |
| Deep link | Perché il percorso nativo è stato scartato, ordine in `initialize()`, navigazione Home→Map | oc:8470, oc:7980 | [docs/knowledge/deep-link.md](docs/knowledge/deep-link.md) |
| Descrizione troncata | `wm-tab-description` a righe intere con «…» e animazione, le variabili CSS `--wm-description-max-lines`/`--wm-description-max-height` (solo `px`), quando si ricalcola | troncamento-descrizione-tab-description | [docs/knowledge/descrizione-troncata.md](docs/knowledge/descrizione-troncata.md) |
| Dettaglio di un POI | Cosa rende `wm-poi-properties` e cosa resta ai contenitori, da dove vengono indirizzo, telefoni e località | oc:8406 | [docs/knowledge/dettaglio-poi.md](docs/knowledge/dettaglio-poi.md) |
| Diario del camminatore (ex esperienze) | Dove è montato il blocco (varianti camminiditalia con `showDiaries`, Passaporto anche a cammino iniziato), stato in `DiaryService` e `off` solo per il 404, pulsante solo vicino al cammino (posizioni salvate, confronto all'apertura), bozza e coda offline, consenso, form in modale o `nav.push`, valutazioni animate, scheda «Il tuo percorso», avviso di cammino completato, editor del racconto con Tiptap e testo in HTML, date di percorrenza con il calendario a intervallo | oc:8169 | [docs/knowledge/8169-esperienze-utente-cammino-foto-descrizione.md](docs/knowledge/8169-esperienze-utente-cammino-foto-descrizione.md) |
| Filtro dei POI | Due stage tassonomia + layer ID, pannello con una track aperta, `search` azzerato all'apertura e ripristinato dalla X, binding multi-direttiva | oc:8147, oc:7646, oc:8684 | [docs/knowledge/filtri-poi.md](docs/knowledge/filtri-poi.md) |
| Home: tab, conteggi, etichette e stato vuoto | Scelta del tab risultati (anche con soli filtri POI), badge non filtrato, chiavi i18n condivise badge/segment, messaggio con filtri Home senza cammini | oc:7643, oc:8221, oc:8765, oc:8933 | [docs/knowledge/home-ricerca-e-tab.md](docs/knowledge/home-ricerca-e-tab.md) |
| Immagini: galleria e dettaglio | Un solo `wm-image-detail` in due contenitori, `isAppMobile` vs `isMobile`, `object-fit` nei box e nel dettaglio, frecce della galleria (host `display: block`, posizione misurata, disabilitate ai bordi) | oc:8406, oc:9188 | [docs/knowledge/immagini-e-galleria.md](docs/knowledge/immagini-e-galleria.md) |
| Isolamento del TestBed | Reset fra spec file, campi `static`, config Karma del progetto | oc:7989 | [docs/knowledge/testbed-isolamento.md](docs/knowledge/testbed-isolamento.md) |
| `layer-box` e `home-layer` | Overlay su CSS Grid, logo dentro `wm-img`, cuoricino preferiti | oc:8305, oc:8176, oc:8164 | [docs/knowledge/layer-box-e-home-layer.md](docs/knowledge/layer-box-e-home-layer.md) |
| Passaporto del camminatore | Badge, anello e dettaglio in camminiditalia, passaporto a timbri e traguardo, attivazione per cammino, tappe validate dal backend con stream condiviso, modale con `ion-nav`, date di percorrenza nel form con il calendario a intervallo | oc:8166, oc:8671, oc:8676, oc:8701, oc:8703, oc:8763, oc:8761 | [docs/knowledge/8166-passaporto-camminatore-validazione-credenziale-cartacea.md](docs/knowledge/8166-passaporto-camminatore-validazione-credenziale-cartacea.md) |
| Condivisione della tappa e del cammino del passaporto | Anteprima prima di condividere, pulsanti per nativo e browser, evento `contentShared` | oc:8702, oc:8703 | [docs/knowledge/condivisione-tappa-passaporto.md](docs/knowledge/condivisione-tappa-passaporto.md) |
| PostHog | `PosthogContextService`, contesto degli eventi, `user_id` e `userMoved` | oc:8115, oc:8127, oc:8159 | [docs/knowledge/posthog.md](docs/knowledge/posthog.md) |
| Profilo altimetrico e distanza | Badge live distance, proiezione GPS→traccia, etichetta dislivello sugli anelli | oc:8177, oc:8493, oc:8284 | [docs/knowledge/profilo-altimetrico-e-distanza.md](docs/knowledge/profilo-altimetrico-e-distanza.md) |
| Profilo utente | Modale di editing, avatar e fallback a iniziali, compressione parametrizzata | oc:8163 | [docs/knowledge/profilo-utente.md](docs/knowledge/profilo-utente.md) |
| Stato del GPS: attesa, segnale debole, permesso negato | Stati e isteresi in una funzione pura, comportamento del watcher per piattaforma (posizione approssimativa su Android, iOS che ferma il watcher), watcher web sempre ad alta precisione | oc:8766 | [docs/knowledge/8766-mappa-indicazione-di-segnale-gps-scarso-posizione-non-disponibile-o-poco-affidabile.md](docs/knowledge/8766-mappa-indicazione-di-segnale-gps-scarso-posizione-non-disponibile-o-poco-affidabile.md) |
| UGC | Pre-selezione del layer da GPS, foto condivise fra POI e track, condivisione social | oc:7639, oc:5125, oc:8183, oc:8166, oc:8764 | [docs/knowledge/ugc.md](docs/knowledge/ugc.md) |
| UGC sincronizzate | Il telefono rispecchia l'index del server: riconciliazione per id, immagini non più usate, chiusura del pannello della UGC tolta | oc:8741 | [docs/knowledge/8741-app-le-ugc-cancellate-sul-server-restano-visibili-sul-telefono-fino-al-logout.md](docs/knowledge/8741-app-le-ugc-cancellate-sul-server-restano-visibili-sul-telefono-fino-al-logout.md) |
| Varianti per shard | `fileReplacements`, quando estrarre una classe base, filtri della searchbar camminiditalia, numero del sentiero e codice catastale per forestas, il CSS per app caricato a runtime | oc:8391, oc:8414, oc:8166, oc:8701, oc:8406, oc:8613, oc:8764, oc:8169, oc:9244 | [docs/knowledge/varianti-per-shard.md](docs/knowledge/varianti-per-shard.md) |
| Lingua del filtro dei cammini | Opzioni ricalcolate su cambio lingua e lingua di ripiego, `getCurrentLang()` vuoto al primo avvio | oc:8958 | [docs/knowledge/8958-nomenclatura-regioni-su-filtri.md](docs/knowledge/8958-nomenclatura-regioni-su-filtri.md) |

## Trappole

Le trappole — ciò che non si deduce leggendo il codice e che si scopre solo sbagliando — stanno
in `.claude/rules/`, un file per soggetto, con il frontmatter `paths:` che le carica quando si
toccano i file corrispondenti: `box-e-immagini`, `spec-e-testbed`, `form-e-cva`,
`varianti-e-classi-base`, `posthog-e-log`, `template-wm-map`, `modali-e-ion-nav`, `condivisione`,
`css-per-istanza`, `lingua`. Ogni rule rimanda alla pagina di conoscenza per il perché.

## Lavori senza una pagina dedicata

Temi toccati una volta sola, il cui dettaglio vive solo nel cantiere.

| Lavoro | Ticket | In breve |
|---|---|---|
| Padding della mappa nel modale UGC | oc:4783 | Binding `[wmMapPadding]` su `<wm-map>`; il fix che lo rende visibile è nel submodule `map-core`. `docs/features/4783-controllare-il-padding-della-mappa/overview.md` |
| Immagine di un layer: formati e zona sicura | oc:8502 | Guida illustrata per il cliente su come preparare l'immagine perché loghi e testo non vengano tagliati, basata sui thumbnail realmente generati su S3. In wm-core `size="225x100"` non cambia l'URL (arriva il 400×200), il secondo ritaglio è solo CSS `cover`. `docs/features/8502-come-impostare-correttamente-limmagine-di-un-layer/` |
| Immagine "i miei percorsi" su native e web | oc:7480 | Su native usa sempre il path locale ignorando l'URL S3: gulp ha già scaricato l'immagine durante il build. `docs/features/7480-inserire-foto/notes.md` |
| Etichetta del travel mode tradotta | oc:8689 | L'etichetta di `wm-travel-mode` era hardcoded, ora passa da `wmtrans`; la chiave è la frase italiana, con l'accento, nei 7 file di `i18n/`. `docs/features/8689-tradurre-letichetta-modalita-di-percorrenza-nella-scheda-percorso-travel-mode/` |
| `ref` delle tracce tradotto | oc:9044 | `wm-geobox-map` ridisegna i layer solo a un cambio reale di lingua (`refreshLayer$`: `startWith(getCurrentLang())` → `distinctUntilChanged()` → `skip(1)`, senza filtro sui null perché alla prima visita `getCurrentLang()` è `null`). Le traduzioni dei `ref` sono dati nel tab Translations della Resource App, non nei file `i18n/`. `docs/features/9044-app-in-inglese-etichette-tappa-n-sulla-mappa-non-traducibili/` |
| Link «Apri PDF» della traccia | oc:9094 | Vive in `wm-feature-useful-urls`, acceso con `[printable]="true"` solo da `wm-track-properties`: le tracce UGC che passano dallo stesso componente non hanno PDF. L'URL lo decide `utils/track-pdf-url.ts`. Il fallback su `print_track_enable` dà un 404 sugli shard con un wm-package precedente a oc:8982: rischio accettato. Dettaglio in wm-webapp, `docs/features/9094-link-apri-pdf-della-traccia-api-dello-shard-e-colore-primary/` |
