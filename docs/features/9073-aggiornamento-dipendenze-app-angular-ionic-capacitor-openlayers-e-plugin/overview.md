> Ticket: oc:9073
> Stato: approvata il 2026-11-30

# Aggiornamento dipendenze app: Angular, Ionic, Capacitor, OpenLayers e plugin — wm-core

## Cosa cambia

`wm-core` dichiara le stesse versioni di app e webapp: Angular 22, Ionic 9, Capacitor 8, NgRx 22,
OpenLayers 10, Swiper, la versione di TypeScript richiesta da Angular 22. Il codice si adatta alle
API cambiate, senza cambiare comportamento. Qui sta l'uso del plugin della registrazione.

L'overview completa del ticket è nel repo dell'app,
`webmapp-app/docs/features/9073-aggiornamento-dipendenze-app-angular-ionic-capacitor-openlayers-e-plugin/overview.md`.

## Perché

Deciso allo scrum del 2026-11-30: l'aggiornamento prepara l'uso delle mappe vettoriali in app e
webapp. La registrazione è il punto fragile indicato in call.

## Punto di partenza

- `package.json`: tutto fra le `devDependencies` (Angular ^20.3.16, Ionic ^8.7.16, NgRx ^20.0.0,
  `ol` 7.1.0, `swiper` ^8.2.5, `@capacitor/cli` ^7.4.5, `@angular-eslint/*` ~16.1.2,
  `@typescript-eslint/*` 4.16.1, TypeScript ~5.8.0); `projects/wm-core/package.json` ha come peer
  `@angular/common` e `@angular/core` ^20.3.16.
- `projects/wm-core/src/services/geolocation.service.ts` usa
  `@capacitor-community/background-geolocation` con `registerPlugin`, `addWatcher` e
  `removeWatcher` (`requestPermissions: true`, `stale: false`, `distanceFilter` 10 o 100).
- Swiper è usato con `swiper/element/bundle` (`wm-core.module.ts`), `swiper/modules` e
  `swiper/types`; nel bundle dell'app entra la versione dell'app, non la ^8.2.5 dichiarata qui.
- La CI dell'app esegue `ng test wm-core` dalla directory di `wm-core`.

## Requisiti

- <a id="r1"></a>**R1** — `wm-core` dichiara le stesse versioni di app e webapp, e le sue
  `peerDependencies` chiedono Angular 22.
- <a id="r2"></a>**R2** — La registrazione in background funziona su dispositivo fisico Android e
  iOS (la prova è nell'app, istanza `camminiditaliadev`).
- <a id="r3"></a>**R3** — I componenti di `wm-core` si comportano come prima in app e webapp.
- <a id="r4"></a>**R4** — I test di `wm-core` passano nella CI dei due consumer, che li esegue
  dalla directory del submodule (la CI di questo repo controlla solo i temi).
- <a id="r5"></a>**R5** — Nessun `tsconfig` di `wm-core` usa opzioni che TypeScript 6 depreca, e
  nessuno le silenzia con `ignoreDeprecations`.

## Rischi

- Il tipo `Location` del plugin è usato anche in `utils/localForage.ts`: un cambio di forma nella
  1.3.x tocca le tracce salvate. Va controllato nel changelog del plugin.
- Ionic 9 è una major nuova: componenti e stili di `wm-core` possono cambiare aspetto senza errori
  di compilazione. Mitigazione: [R3](#r3) alla prova a vista.

## Out of scope

- Le migrazioni facoltative di `ng update` non necessarie a compilare.

## Moduli toccati

Previsti: `package.json`, `projects/wm-core/package.json`, `tsconfig*.json`, `projects/wm-core/src/**` dove le API
cambiano.
