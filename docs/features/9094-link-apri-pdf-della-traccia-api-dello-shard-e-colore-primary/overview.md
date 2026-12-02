> Ticket: oc:9094
> Stato: approvata il 2026-12-02

# Link «Apri PDF» della traccia: API dello shard e colore primary

L'overview completa, con il punto di partenza e i rischi, sta in wm-webapp:
`docs/features/9094-link-apri-pdf-della-traccia-api-dello-shard-e-colore-primary/overview.md`.
Qui restano i requisiti che il codice di wm-core realizza.

## Requisiti

- <a id="r1"></a>**R1** — Sugli shard `geohub` e `geohubdev` il link «Apri PDF» apre lo stesso URL
  di prima: `https://geohub.webmapp.it/track/pdf/<id>/?app_id=<geohubId>`.
- <a id="r2"></a>**R2** — Su ogni altro shard il link apre `<origin dello shard>/print/ec-track/<id>?lang=<lingua>`,
  dove la lingua è quella in cui l'utente vede l'app (la corrente, altrimenti quella di
  fallback), senza doppie barre qualunque sia la forma dell'`origin`.
- <a id="r3"></a>**R3** — Il link compare quando `OPTIONS.ec_pdf_enabled` è vero; se il config non
  ha `ec_pdf_enabled` vale `OPTIONS.print_track_enable`.
- <a id="r4"></a>**R4** — [UX] L'icona del link è nel colore primary e l'etichetta usa il font
  degli altri link di «Link utili».
- <a id="r6"></a>**R6** — L'URL del PDF si costruisce in un punto solo, in wm-core: il link vive in
  `wm-feature-useful-urls`, acceso da `wm-track-properties` solo per le tracce EC.

## Moduli toccati

- `utils/track-pdf-url.ts` (+ spec), `feature-useful-urls/`, `track-properties/`,
  `services/environment.service.ts`.
