# Lingua delle opzioni del filtro dei cammini

## Come funziona oggi

- Le opzioni del pannello filtri della variante camminiditalia della search-bar (`options$` in
  `search-bar.component.camminiditalia.ts`) si ricalcolano quando cambiano i layer, su
  `onLangChange` e su `onFallbackLangChange`.
- La lingua si risolve come in `wmtrans`: `getCurrentLang() ?? getFallbackLang() ?? 'it'`.
- I nomi vengono dal `name` per lingua di `taxonomy_where` nel `config.json`; i nomi italiani si
  correggono nel backend, non qui.

## Perché così

- **Lingua di fallback e `onFallbackLangChange`** (oc:8958, oc:9073): al primo avvio, senza una
  lingua scelta dal profilo, `LangService` chiama solo `setFallbackLang`, che non imposta la
  lingua corrente e non emette `onLangChange`: `getCurrentLang()` resta `null` finché qualcuno non
  chiama `use()`. Il resto dell'app era in inglese grazie al ripiego di `wmtrans`, il filtro
  restava in italiano («Sardegna» invece di «Sardinia»). Con ngx-translate 17 i nomi erano
  `currentLang`, `defaultLang` e `setDefaultLang`; la 18 li ha rinominati senza cambiare il
  comportamento (oc:9073).
- **Ricalcolo di `options$` e non `| wmtrans` sulle opzioni** (oc:8958): il `label` serve anche nella
  pillola del filtro attivo (`selectedLabel`) e nell'ordinamento alfabetico.
