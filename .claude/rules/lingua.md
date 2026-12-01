---
paths:
  - "projects/wm-core/src/localization/**"
  - "projects/wm-core/src/pipes/**"
  - "projects/wm-core/src/search-bar/**"
---

# Trappole: lingua attiva

Contesto e perché: [docs/knowledge/8958-nomenclatura-regioni-su-filtri.md](../../docs/knowledge/8958-nomenclatura-regioni-su-filtri.md).

- **Al primo avvio `getCurrentLang()` è `null`**: la lingua arriva come lingua di fallback. Chi calcola testi per lingua fuori da `wmtrans` usa `getCurrentLang() ?? getFallbackLang()` e ascolta anche `onFallbackLangChange` (oc:8958, oc:9073)
