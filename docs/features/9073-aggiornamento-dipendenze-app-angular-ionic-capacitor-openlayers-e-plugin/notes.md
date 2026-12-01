> Ticket: oc:9073
> Overview approvata il 2026-11-30 · impronta `6bdebb715dcb0ba6636f705c3aaeff61dadd7a32`

# Notes — Aggiornamento dipendenze app: Angular, Ionic, Capacitor, OpenLayers e plugin — wm-core

Il piano e le decisioni comuni stanno nel repo dell'app,
`webmapp-app/docs/features/9073-aggiornamento-dipendenze-app-angular-ionic-capacitor-openlayers-e-plugin/`. Qui solo ciò che riguarda questo repo.

## Modifiche ai requisiti

Nessuna, per ora.

## Divergenze dal piano, task per task

Nessuna, per ora.

## Bug trovati

### 2026-11-30 — I test di wm-core non compilavano dalla sua directory
`npx ng test wm-core --configuration=ci`, come nel job della CI, si fermava su
`search-bar.component.camminiditalia.ts`: `Property 'onFallbackLangChange' does not exist on type
'LangService'`. `package.json` dichiarava `@ngx-translate/core` due volte, `^16.0.0` fra le
`dependencies` e `^15.0.0` fra le `devDependencies`, e si installava la 15. Ora c'è una sola
dichiarazione, `^18.1.0`. Con ngx-translate 18 sono serviti anche i mock di `LangService` con
`getCurrentLang()`/`getFallbackLang()`, il reset del TestBed in `diary.service.spec.ts` e
`TestBed.runInInjectionContext` in `home-layer-favorite.spec-support.ts`: 1211/1211.

### 2026-12-01 — Il titolo di `wm-ugc-box` copriva il bottone di upload
Bottone e titolo «I miei percorsi» sono assoluti, e il titolo viene dopo nel DOM: con il box basso
(pannello della mappa ridotto) il titolo stava sopra il bottone e il tocco finiva sul titolo. Era
la causa degli E2E `import-ugc` e `sync.badge` dell'app, rossi dal 2026-09-08. Corretto con
`z-index: 2` sul bottone.

### 2026-12-01 — Le varianti camminiditalia non erano passate dalle migrazioni
Trovato dalla review finale. Le migrazioni di `ng update` non vedono i file montati da
`fileReplacements`: `search-box`, `home-layer` e `layer-box` camminiditalia usavano ancora
`*ngIf`/`*ngFor` e `?.` senza `$safeNavigationMigration`. Migrati come le varianti predefinite.

## Decisioni

### 2026-11-30 — ngx-translate 18 e chart.js 4
- **Decide:** agente
- ngx-translate 18: `WmCoreModule` usa `provideTranslateService` e `provideTranslateHttpLoader` al
  posto di `TranslateModule.forRoot` ed esporta `TranslatePipe` e `TranslateDirective`;
  `currentLang`, `defaultLang` e `setDefaultLang` diventano `getCurrentLang()`,
  `getFallbackLang()` e `setFallbackLang`. Il comportamento al primo avvio non cambia: la lingua
  arriva come lingua di fallback.
- chart.js 4 in `slope-chart`: `grid.drawBorder`/`borderDash` diventano `border.display` e
  `border.dash`.

### 2026-12-01 — `@types/jasmine` 6
- **Decide:** agente, dalla review finale
- `jasmine-core` resta alla 6.3 (la 7 rompe `zone.js/testing`): anche i tipi restano alla 6.

## Follow-up

- `LangService` e il `TranslateService` registrato da `provideTranslateService` sono due istanze,
  e con ngx-translate 18 la lingua corrente e quella di fallback stanno nella singola istanza, non
  più nel `TranslateStore` condiviso: chi inietta `TranslateService` (`MinuteTimePipe`) parte
  senza lingua. Si chiude con `{provide: TranslateService, useExisting: LangService}`.
- `@capacitor/camera` 8 depreca `getPhoto` e `pickImages`, usati in `camera.service.ts`.
- Le devDependencies di lint ed E2E (`eslint`, `@angular-eslint/*`, `cypress`, `protractor`,
  `concurrently`, `wait-on`…) non servono: wm-core non ha né configurazione di lint né target E2E.
