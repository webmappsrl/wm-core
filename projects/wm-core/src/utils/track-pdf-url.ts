import {OPTIONS} from '@wm-types/config';

const GEOHUB_PDF_ORIGIN = 'https://geohub.webmapp.it';

export interface TrackPdfUrlParams {
  /** Shard Geohub (`geohub`, `geohubdev`): vedi `EnvironmentService.isOldShard`. */
  isOldShard: boolean;
  /** `origin` dello shard corrente, con o senza `/` finale. */
  origin: string;
  options: OPTIONS | null | undefined;
  trackId: number | string | null | undefined;
  /** Id dell'App su Geohub: serve solo sugli shard vecchi. */
  geohubId: number | null | undefined;
  /** Lingua in cui l'utente vede l'app: il backend ripiega sulla default dell'App se manca. */
  lang: string | null | undefined;
}

/**
 * URL della scheda PDF di una traccia EC (oc:9094), o `null` se il link non va mostrato.
 *
 * Sugli shard Geohub resta l'URL storico di Geohub. Sugli altri è la rotta `print.show` di
 * wm-package (oc:8982), `/print/ec-track/<id>?lang=<lingua>`, che reindirizza al PDF o mostra
 * la pagina d'attesa della generazione.
 *
 * Il link si mostra con `OPTIONS.ec_pdf_enabled`; i config che non lo hanno (Geohub, e gli shard
 * con un wm-package precedente a oc:8982) valgono per `print_track_enable`.
 */
export function buildTrackPdfUrl(params: TrackPdfUrlParams): string | null {
  const {isOldShard, origin, options, trackId, geohubId, lang} = params;
  const enabled = options?.ec_pdf_enabled ?? options?.print_track_enable;
  if (enabled !== true || trackId == null || trackId === '') {
    return null;
  }
  if (isOldShard) {
    return `${GEOHUB_PDF_ORIGIN}/track/pdf/${trackId}/?app_id=${geohubId}`;
  }
  const base = `${(origin ?? '').replace(/\/+$/, '')}/print/ec-track/${trackId}`;
  return lang ? `${base}?lang=${encodeURIComponent(lang)}` : base;
}
