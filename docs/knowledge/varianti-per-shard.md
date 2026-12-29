# Varianti per shard: `fileReplacements`, classi base e CSS per app

## Come funziona oggi

Una variante di shard è un file `.ts` **gemello** del componente di default, instradato dai `fileReplacements` dichiarati nell'`angular.json` del consumer che fa il build. Il vincolo di schema Angular riguarda solo il `.ts`: la variante può puntare allo stesso `templateUrl` del default quando la struttura DOM non cambia, e avere `styleUrls` propri. Gli `styleUrls` di componenti diversi possono condividere liberamente partial SCSS — `home-layer-shared.scss` esiste per questo.

Otto varianti `.camminiditalia` oggi, tutte con una classe base condivisa: `wm-home-layer` (oc:8391, `WmHomeLayerBaseComponent`), `wm-searchbar` (oc:8414, `SearchBarBaseComponent`), `wm-layer-box` e `wm-search-box` (oc:8701, `LayerBoxBaseComponent`, `SearchBoxBaseComponent`), `wm-ugc-box` (oc:8764, `UgcBoxBaseComponent`), `wm-track-properties` e `wm-ugc-track-properties` (oc:8169, `TrackPropertiesBaseComponent`, `UgcTrackPropertiesBaseComponent`). Le prime quattro hanno un template proprio; i template di `wm-home-layer`, `wm-layer-box` e `wm-search-box` sono copie di quelli di default più lo stato del passaporto (oc:8166, oc:8701): le correzioni al template di default vanno riportate anche lì, e nessuno strumento lo segnala. Per `wm-layer-box` e `wm-search-box` copia e template di default hanno in testa un commento che rimanda all'altro file. `wm-ugc-box` invece usa il template di default: la variante sovrascrive solo `showUgcUploaderButton$ = of(false)` e toglie così il bottone di import da file. Anche `wm-track-properties` e `wm-ugc-track-properties` usano il template di default: la variante accende soltanto `showExperiences = true`, che monta il blocco delle esperienze ([8169-esperienze-utente-cammino-foto-descrizione.md](8169-esperienze-utente-cammino-foto-descrizione.md)). Lo stesso fa `wm-layer-features-counter-badge` (oc:8918, `LayerFeaturesCounterBadgeBaseComponent`): la variante sovrascrive solo `stageCount$`, che legge `attributes.stage_count` del layer da `confMAPLayers`; quando è maggiore di zero il template lo mostra al posto del conteggio delle tracce di Elastic, altrimenti resta il conteggio di prima, che è anche il comportamento del default (`stageCount$` vale `null`).

**La variante `.forestas` è una sola** (oc:9244): `wm-track-properties`, sulla stessa base e con lo stesso template del default. Accende `showRegistryCode`, che mostra accanto al titolo la bandierina `wm-trail-flag` con `properties.ref` e, come prima riga di `wm-tab-detail`, il «Codice catastale» da `properties.forestas.registry_code`. Il suo foglio tiene fermo il titolo mentre `.details-container` scorre — quindi solo nella webapp: nell'app il titolo è della pagina mappa — e allinea i link di `related_url` alle altre righe di «Link utili».

Ogni prodotto che monta wm-core registra le varianti nel proprio `angular.json`: una variante non registrata in un prodotto lì semplicemente non esiste, e nessuno lo segnala.

Le basi di `wm-layer-box` e `wm-search-box` sono `@Directive()` astratte, non `@Injectable()`: estendono `BaseBoxComponent`, che è già una `@Directive`, e `wm-layer-box` dichiara degli `@Input`.

## Il CSS per app, caricato a runtime

Accanto alle varianti compilate esiste un secondo meccanismo, indipendente e molto più usato:
un **foglio di stile per app**, iniettato a runtime dal `MetaComponent`
(`meta/meta.component.ts:44-54`).

Nel costruttore, se `EnvironmentService` espone sia `shardName` sia `appId`, viene creato un
`<link rel="stylesheet" id="client-theme">` con `href` costruito così:

```
theme/<shardName>/<appId>.css
```

e aggiunto in coda al `<head>`. Non c'è nessuna verifica che il file esista: se manca, il
browser riceve un 404 e semplicemente non applica nulla — senza errori in console e senza che
niente lo segnali.

**Il file sta qui**, in [`projects/wm-core/src/assets/theme/`](../../projects/wm-core/src/assets/theme/README.md),
un file per app: `<shardName>/<appId>.css`. Entrambi i prodotti lo pubblicano con una voce di
`assets` in `angular.json` che punta a quella cartella con `output: "theme"`, così l'URL costruito
qui sopra risolve su tutti e due.

Fino a oc:8613 non era così: ogni prodotto teneva i propri in `core/src/theme/` (webmapp-app) e
`src/theme/` (wm-webapp), due insiemi **disgiunti**. Una stessa app poteva avere il suo CSS da una
parte e non dall'altra — è esattamente così che i due prodotti sono arrivati a rendere lo stesso
dettaglio in modo diverso (oc:8406): il tema dell'app 75 esisteva solo sulla mobile, e sulla webapp
quell'URL rispondeva 404. Le cartelle `core/src/theme/` e `src/theme/` esistono ancora, ma oggi
contengono **solo** gli SCSS di shard usati a compile-time da `stylePreprocessorOptions`: sono
un'altra cosa, non confonderle con i fogli per app.

### Perché a runtime e non compilati dentro

Il bundle della webapp è **uno solo e multi-tenant**: `app.geohub.webmapp.it` serve tutti gli shard
senza una variante, con lo shard deciso a runtime dall'hostname. Una personalizzazione per app non può
quindi essere compilata nel bundle. L'unica alternativa sarebbe un bundle per cliente, che è ciò che
si fa solo per `camminiditalia` e `forestas`, e solo perché lì servono i `fileReplacements`.

### Quali sono, oggi

Nove file per **sei** app: i tre shard di Forestas e i due di Cammini d'Italia portano lo
stesso `appId` su domini diversi. Le regole `order` sono la parte che fa più danno quando si
scollega un selettore, quindi il conteggio sta in tabella:

| App | Shard | File | `order` | Cosa tocca |
|---|---|---|---|---|
| Federazione Italiana Escursionismo (29) | `geohub` | `geohub/29.css` | 11 | dettaglio traccia |
| Sentieri CAI Parma (33) | `geohub` | `geohub/33.css` | 9 | dettaglio traccia |
| Sardegna Sentieri (32) | `geohub` | `geohub/32.css` | — | filtri, ricerca, box della home |
| Forestas (1) | `forestas`, `forestasdev`, `forestasuat` | `forestas/1.css` e i due gemelli | — | come sopra |
| Ville e Giardini Medicei (75) | `geohub` | `geohub/75.css` | 25 | dettaglio POI e traccia, home, filtri |
| Cammini d'Italia (1) | `camminiditalia`, `camminiditaliadev` | `camminiditalia/1.css` e il gemello | — | home, e il filtro di stato nel pannello |

Attenzione a contarle: `grep -c "order:"` conta anche `border:`, serve `grep -cE '(^|[^-a-z])order *:'`.

**Sei file, due contenuti**: i quattro di Forestas e Sardegna hanno lo stesso md5, e così i due di
Cammini d'Italia. Finché stavano in due repo separati la duplicazione era invisibile; ora è a vista,
e una modifica va scritta quattro volte.


**Perchè riguarda chi lavora qui.** Quei fogli prendono di mira i componenti di wm-core **per
nome** — selettore di elemento o classe — e in più di un caso li riordinano con `order:` dentro
i contenitori flex del dettaglio. Rinominare un componente, una classe o una variabile CSS
**scollega quelle regole in silenzio**: un selettore che non corrisponde a nulla non è un errore
per build, test o lint, e in flexbox un figlio senza `order` vale 0, quindi risale sopra tutti
gli altri invece di restare dov'era. È successo con oc:8406 e corretto sotto oc:8613.

La stessa cautela vale per le **variabili**: un tema può azzerarne una (`--wm-feature-details-margin:
0px !important` nel tema dell'app 75) perchè la spaziatura la governa per conto proprio. Spostare
uno spazio dal `padding` di un componente a quel margine è neutro ovunque, tranne dove il margine
è azzerato: lì lo spazio sparisce e basta.

**Regola pratica**: dopo un refactor che rinomina o rispazia elementi resi da questa libreria, i
temi dei due consumer vanno controllati a mano. I selettori orfani si elencano confrontando i
`selector:` dichiarati nel codice con i tag usati nei fogli di tema.

### Una regola che deve valere su entrambi i prodotti si scrive additiva

Un tema nato per un prodotto è spesso scopato al suo contenitore, che nell'altro non esiste. Per
estenderlo si **affianca** un selettore, non si sostituisce:

```css
wm-map-details wm-home-layer wm-img,      /* contenitore dell'app */
.details-container wm-home-layer wm-img { /* contenitore della webapp */ }
```

Così il ramo che già funzionava resta identico e la sua resa non cambia **per costruzione**, senza
doverlo dimostrare; l'altro prodotto entra dal ramo nuovo, e ciascuno resta inerte dove il proprio
contenitore non c'è. Sostituire il selettore invece di affiancarlo significa doversi chiedere ogni
volta se la resa del primo prodotto è ancora quella, ed è un dubbio che non vale la pena comprare.

**I due rami non sono equivalenti fra loro**, ed è la parte che si dimentica. «Additiva» garantisce
che il prodotto che già funzionava non cambi — quel ramo è identico al byte — ma non che i due si
comportino allo stesso modo, perché i contenitori hanno **specificità diverse**: `wm-map-details` è
un elemento, `.details-container` è una classe. Ogni ramo webapp ha quindi una classe in più del
corrispondente ramo mobile, e vince confronti che l'altro perde.

Il caso che l'ha mostrato è la copertina della scheda del layer nel tema dell'app 75:

```
.details-container wm-home-layer wm-img img   (0,1,3)  vince   → sulla webapp è display:none
wm-map-details wm-home-layer wm-img img       (0,0,4)  perde
wm-img .wm-img-image                          (0,1,1)           img.component.scss:17
```

Sull'app la copertina resta `display: block` e non si vede solo perché il contenitore è alto zero;
sulla webapp è davvero nascosta dal tema. Stessa dichiarazione, due esiti. Non è un difetto — sulla
webapp il tema ottiene ciò che dichiarava — ma chi aggiunge un ramo deve **misurare l'esito sui due
prodotti**, non dedurlo dal fatto che la dichiarazione è la stessa.

**Il prefisso del contenitore non è sempre decorativo.** Sull'app `wm-home-layer` e
`wm-status-filter` si montano in due punti — nel pannello dei dettagli e dentro `wm-home` nella
pagina home — quindi toglierlo allargherebbe la regola a una vista che non la voleva. Verificato che
i due punti di montaggio sono vivi nello stesso momento quando un layer è aperto.

### Non tutto si traduce, e va bene così

Il criterio è **cosa dichiara la regola**, non come si chiama il selettore. Sei regole del tema
dell'app 75 restano solo sull'app perché dipendono da com'è fatto il suo contenitore: un
`padding-bottom` che fa spazio alla tab bar, un `::after` che disegna la linguetta sopra il foglio
scorrevole, e quattro `:has(...)` che compensano l'altezza di `ion-card-content`. Sulla webapp non
ci sono né la card né la tab bar, il pannello parte da `top: 0` e l'altezza gliela dà un'altra
variabile: tradurle produrrebbe una striscia fuori dal viewport e dell'overflow.

Una regola inerte su un prodotto **non è un difetto da correggere**: prima di riagganciarne una,
misurare se agganciava. Riscrivere un selettore inerte non ripristina niente, lo attiva per la prima
volta.

## Quando estrarre una base, e quando no

La policy generale del repo principale è **non** estrarre una classe base: è stata scartata due volte, su `home.component.ts` e `profile.page.ts`. Le estrazioni esistenti sono deviazioni motivate, non un'abrogazione della regola:

- **`WmHomeLayerBaseComponent`** (oc:8391): la logica TS delle due varianti è identica al 100%, cambiano solo template e stile. Trattata come validazione del pattern per quel ciclo, non promossa a policy.
- **`SearchBarBaseComponent`** (oc:8414): non è l'intero componente identico con stile diverso, è un sottoinsieme di logica genuinamente condiviso al 100% (form di ricerca, debounce, dispatch `inputTyped`), e la sottoclasse camminiditalia **aggiunge** funzionalità invece di duplicarla con modifiche.
- **`LayerBoxBaseComponent`, `SearchBoxBaseComponent`** (oc:8701): stesso criterio. La logica del componente di default (preferiti, click, evento PostHog; le icone) è passata intera nella base, e la variante aggiunge solo lo stato del passaporto (`ring$`, `chip$`).
- **`UgcBoxBaseComponent`** (oc:8764): tutta la logica del box sta nella base, e la variante spegne un solo observable. Il template resta unico perché la struttura DOM non cambia.
- **La bandierina è un componente, non una variante** (oc:9244): `wm-trail-flag` serve sia a `wm-track-properties` sia al titolo dell'app, così la grafica sta in un posto solo. Resta nel bundle di tutti, ma nessuno la rende finché una variante non accende il suo flag.

Il criterio che distingue i casi accettati da quelli scartati è questo, non la comodità.

**Un componente interamente nuovo non ha una variante generica.** Il piano originale di oc:8414 prevedeva un `HomeRouteFiltersComponent` generico gated sui dati, montato accanto alla searchbar. Il developer ha fatto notare che, a differenza di `wm-home-layer` — preesistente e usato da tutti gli shard — `home-route-filters` non era mai esistito: mantenerne una versione generica per shard che non l'hanno chiesta non aveva senso. Il pannello è diventato parte della variante della searchbar, e `home.component.html`/`.ts` sono tornati identici a prima del ticket. Per lo stesso motivo `home-route-filter-row` ha un'unica implementazione.

## Trappole

Vivono in [.claude/rules/varianti-e-classi-base.md](../../.claude/rules/varianti-e-classi-base.md),
dove si caricano toccando un file gemello o una classe base: il decorator obbligatorio sulla base
(`@Injectable()` o `@Directive()`) e l'errore `NG0202` che compare solo a runtime, il template da non duplicare, e lo split di uno SCSS
che può lasciare senza stile tutti gli shard tranne quello della variante. Qui resta il perché.


## Debito noto

- **Nessun test e nessun controllo sulle PR costruisce la variante `.forestas`** (oc:9244): se si rinominano o spostano i suoi file, lo si scopre solo al deploy su `main`.

## Come ci siamo arrivati

- **Varianti complete senza base per `wm-layer-box` e `wm-search-box`** (oc:8701, superata nello
  stesso ciclo): il piano copiava per intero il `.ts` di default nella variante, applicando la
  regola dell'app. In review il dev ha preferito allinearsi a `wm-home-layer` e `wm-searchbar`:
  con la copia una correzione ai preferiti andava fatta due volte.
- **Variante completa senza base per `wm-ugc-box`** (oc:8764, superata nello stesso ciclo): il piano
  copiava classe e template. In review il dev ha scelto la base, per coerenza con le altre varianti,
  poi anche il template unico.

## Dettagli di interazione

Le scelte visive della variante camminiditalia (icone, indicatore dei filtri attivi, resa del pannello) sono customizzazione di quel prodotto: stanno nel cantiere di oc:8414, non qui.

- **Animazione del pannello filtri**: trucco CSS `grid-template-rows: 0fr → 1fr`, lo stesso di `wm-config-detail` (oc:8181), senza introdurre `@angular/animations`. Le singole righe filtro non sono animate — follow-up noto.
- **Filtri attivi senza testo digitato** attivano comunque la vista a tab di `wm-home-result`, forzata sulla sola tab Layers — richiesta emersa dopo una demo, non nel piano.
