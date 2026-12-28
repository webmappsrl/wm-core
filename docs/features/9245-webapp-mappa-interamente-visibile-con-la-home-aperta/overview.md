> Ticket: oc:9245

# Webapp: mappa interamente visibile con la home aperta

Con la home aperta wm-webapp restringe `wm-geobox-map` invece di coprirlo. Qui cambiano due cose:

- i temi di Sardegna Sentieri e Forestas impostano `--wm-home-panel-width: 521px` al posto dei 521px
  ripetuti in più regole;
- `wm-features-in-viewport` non si sposta più da sé: sta dentro la mappa, che è già spostata.

Requisiti, note e verifiche sono nella cartella con lo stesso nome in wm-webapp. L'app non usa
`.details-container`, quindi lì non cambia nulla.
