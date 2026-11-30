import {HttpClient, HttpErrorResponse, HttpHeaders} from '@angular/common/http';
import './passport-walked';
import {Injectable} from '@angular/core';
import {Store} from '@ngrx/store';
import {App} from '@capacitor/app';
import {PluginListenerHandle} from '@capacitor/core';
import {concat, defer, merge, Observable, of, Subject, throwError} from 'rxjs';
import {
  catchError,
  filter,
  map,
  shareReplay,
  startWith,
  switchMap,
  tap,
} from 'rxjs/operators';
import {isLogged} from '@wm-core/store/auth/auth.selectors';
import {EnvironmentService} from '@wm-core/services/environment.service';
import {LangService} from '@wm-core/localization/lang.service';
import {WmShareImageResponse} from '@wm-core/services/share-image.service';
import {
  PassportCertification,
  PassportCertificationRequest,
  PassportCertificationStatus,
  PassportProgress,
  PassportRoute,
  PassportStage,
  PassportStageIndex,
  PassportStageSource,
  PassportStageStatus,
} from '@wm-types/passport';

/** Risposta del backend camminiditalia a `GET /api/layer/{layer}/progress` (oc:8676). */
interface ProgressResponse {
  layer_id: number;
  validated: number;
  total: number;
  percentage: number;
  completed: boolean;
  tracks: Array<{
    id: number;
    name?: PassportStage['name'] | null;
    distance?: number | null;
    status: string;
    progress?: number | null;
    validated_at?: string | null;
    source?: string | null;
    ref?: string | null;
    from?: string | null;
    to?: string | null;
    ascent?: number | null;
    descent?: number | null;
    image?: string | null;
    shareable?: boolean | null;
    /** Km delle registrazioni dell'utente (oc:8169, ciclo 2). */
    user_distance?: number | null;
    /** Giorni `Y-m-d` in cui la tappa è stata percorsa (oc:8169, ciclo 2). */
    walked_dates?: string[] | null;
  }>;
  /** Km percorsi dall'utente sul cammino (oc:8169, ciclo 2). */
  user_distance_total?: number | null;
}

/**
 * Risposta del backend camminiditalia a `GET /api/passport` (oc:8676, letta da oc:8701): solo i
 * cammini con il passaporto acceso, anche a 0 tappe validate (oc:8763).
 */
interface PassportResponse {
  routes: Array<{
    layer_id: number;
    validated: number;
    total: number;
    percentage: number;
    completed: boolean;
    /** Tappe validate: id della track EC → data ISO (oc:8763). Le chiavi JSON arrivano stringa. */
    validated_tracks?: Record<string, string> | null;
  }>;
}

/**
 * Stato della lettura di `GET /api/passport` (oc:8703): `loading` finché non c'è nessuna lettura
 * riuscita nella sessione, `error` se la lettura è fallita senza dati precedenti, `ready` con i
 * cammini (eventualmente dell'ultima lettura riuscita), `logged-out` per l'utente non loggato.
 */
export type PassportRoutesState =
  | {status: 'logged-out'}
  | {status: 'loading'}
  | {status: 'error'}
  | {status: 'ready'; routes: Map<number, PassportRoute>};

/** Risposta del backend camminiditalia per stato e invio della richiesta di certificazione. */
interface CertificationResponse {
  status: string;
  submitted_at?: string;
  decided_at?: string | null;
  decision_note?: string | null;
}

/** Stati della richiesta che il backend può restituire, oltre a `none`. */
const KNOWN_STATUSES: PassportCertificationStatus[] = ['pending', 'approved', 'rejected'];

/** Estensione del nome file per tipo MIME, fra quelli accettati dal backend. */
const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

/**
 * Service del passaporto del camminatore (oc:8166).
 *
 * Stato e invio della richiesta di certificazione usano il backend camminiditalia
 * (`CertificationRequestController`), con il token aggiunto da `AuthInterceptor`:
 * - `GET /api/layer/{layer}/certification` → l'ultima richiesta dell'utente per il layer:
 *   `{status: "none"}` oppure `{status: "pending"|"approved"|"rejected", submitted_at, decided_at,
 *   decision_note}` (oc:8671)
 * - `POST /api/layer/{layer}/certification` (multipart: `images[]`, `serial_number`,
 *   `disclaimer_accepted`) → 201 `{status, submitted_at}`, 409 se c'è già una richiesta in attesa.
 *   Porta `Accept-Language` con la lingua dell'app, per la lingua della mail di esito (oc:8671).
 *
 * - `GET /api/layer/{layer}/progress` → le tappe del cammino riconosciute all'utente, con i
 *   conteggi calcolati dal backend (oc:8676). Badge, anello e dettaglio leggono lo stesso stream
 *   per layer (`progress$`).
 * - `GET /api/passport` → i cammini con il passaporto acceso, anche a 0 tappe validate, con i
 *   conteggi e le tappe validate (`validated_tracks`) (oc:8701, oc:8763). Le card dei cammini, il
 *   badge, l'anello e l'indice delle tappe validate leggono lo stesso stream (`passportRoutes$`);
 *   `/progress` serve solo al dettaglio del cammino.
 */
@Injectable({providedIn: 'root'})
export class PassportService {
  /** Stream condivisi del progresso, uno per layer. */
  private readonly _progressStreams = new Map<number, Observable<PassportProgress | null>>();
  /** Ultimo progresso letto per layer, mostrato se una lettura fallisce. Vive solo in memoria. */
  private readonly _lastProgress = new Map<number, PassportProgress>();
  /** Richieste di rilettura, con l'id del layer. */
  private readonly _progressRefresh$ = new Subject<number>();
  /** Richieste di rilettura di `/api/passport`. */
  private readonly _passportRefresh$ = new Subject<void>();
  /** Ultimo elenco dei cammini letto, mostrato se una lettura fallisce. Vive solo in memoria. */
  private _lastRoutes: Map<number, PassportRoute> | null = null;
  /** Stream condiviso dello stato di `/api/passport`, creato alla prima richiesta (oc:8703). */
  private _routesState$: Observable<PassportRoutesState> | null = null;
  /** Stream condiviso di `/api/passport`, creato alla prima richiesta. */
  private _routes$: Observable<Map<number, PassportRoute> | null> | null = null;
  /** Stream condiviso dell'indice delle tappe validate, creato alla prima richiesta. */
  private _stageIndex$: Observable<PassportStageIndex | null> | null = null;

  constructor(
    private _store: Store,
    private _http: HttpClient,
    private _environmentSvc: EnvironmentService,
    private _langSvc: LangService,
  ) {
    // al logout si dimentica l'ultimo progresso: un altro utente sullo stesso dispositivo non deve
    // vedere le tappe del precedente se la sua prima lettura fallisce (oc:8676)
    this._store
      .select(isLogged)
      .pipe(filter(logged => !logged))
      .subscribe(() => {
        this._lastProgress.clear();
        this._lastRoutes = null;
      });
  }

  /**
   * Ritorno dell'app in primo piano (oc:8671), per rileggere lo stato della richiesta dopo la mail
   * di esito. Usa il `resume` di `@capacitor/app`, che scatta sul nativo e, nel browser, al cambio
   * di visibilità della pagina. Non `DeviceService.onForeground`: ascolta `document 'resume'`, che
   * nel browser non arriva, ed è un `ReplaySubject(1)` che emetterebbe appena ci si iscrive.
   *
   * @returns Observable che emette a ogni ritorno in primo piano; la disiscrizione rimuove il listener.
   */
  appResume$(): Observable<void> {
    return new Observable<void>(subscriber => {
      const handle = this._addResumeListener(() => subscriber.next());
      return () => {
        handle.then(h => h.remove());
      };
    });
  }

  /**
   * Avanzamento del cammino per l'utente corrente, letto dal backend (oc:8676). Gli errori si
   * propagano: chi mostra il progresso usa `progress$`, che li gestisce.
   *
   * @param layerId Id del layer (cammino).
   * @returns Observable con l'avanzamento del cammino.
   */
  getProgress(layerId: number): Observable<PassportProgress> {
    return this._http
      .get<ProgressResponse>(`${this._environmentSvc.origin}/api/layer/${layerId}/progress`)
      .pipe(map(res => this._toProgress(layerId, res)));
  }

  /**
   * Progresso del layer condiviso fra badge, anello e dettaglio: una sola richiesta per layer
   * finché qualcuno lo guarda. Si rilegge al ritorno dell'app in primo piano e con
   * `refreshProgress`. Se una lettura fallisce emette l'ultimo valore letto nella sessione.
   *
   * @param layerId Id del layer (cammino).
   * @returns Observable con il progresso, `null` se non c'è mai stata una lettura riuscita.
   */
  progress$(layerId: number): Observable<PassportProgress | null> {
    let stream = this._progressStreams.get(layerId);
    if (!stream) {
      stream = merge(
        of(undefined),
        this.appResume$(),
        this._progressRefresh$.pipe(filter(id => id === layerId)),
      ).pipe(
        switchMap(() =>
          this.getProgress(layerId).pipe(
            tap(progress => this._lastProgress.set(layerId, progress)),
            catchError(() => of(this._lastProgress.get(layerId) ?? null)),
          ),
        ),
        shareReplay({bufferSize: 1, refCount: true}),
      );
      this._progressStreams.set(layerId, stream);
    }
    return stream;
  }

  /**
   * Rilegge solo il progresso del layer, per chi lo sta già mostrando (oc:8703): all'apertura del
   * dettaglio dal passaporto a timbri, dove `/api/passport` è appena stato letto.
   *
   * @param layerId Id del layer (cammino).
   */
  reloadProgress(layerId: number): void {
    this._progressRefresh$.next(layerId);
  }

  /**
   * Rilegge il progresso del layer per tutti quelli che lo stanno mostrando, per esempio alla
   * chiusura della modale o dopo una rilettura del dettaglio.
   *
   * @param layerId Id del layer (cammino).
   */
  refreshProgress(layerId: number): void {
    this._progressRefresh$.next(layerId);
    // rilegge `/api/passport`: badge, anello, timbri e chip seguono il dettaglio (oc:8701)
    this._passportRefresh$.next();
  }

  /**
   * Cammini con il passaporto acceso, anche a 0 tappe validate, per `layerId` (oc:8701, oc:8763):
   * una sola richiesta per tutte le card. Si rilegge al ritorno dell'app in primo piano, con
   * `refreshProgress` e al login. Se una lettura fallisce emette l'ultimo valore letto nella
   * sessione.
   *
   * @returns Observable con i cammini, `null` se l'utente non è loggato o non c'è mai stata una
   *   lettura riuscita.
   */
  passportRoutes$(): Observable<Map<number, PassportRoute> | null> {
    if (!this._routes$) {
      // derivato dallo stato (oc:8703): una sola richiesta per entrambi; durante il caricamento
      // non emette, come prima
      this._routes$ = this.passportRoutesState$().pipe(
        filter(state => state.status !== 'loading'),
        map(state => (state.status === 'ready' ? state.routes : null)),
        shareReplay({bufferSize: 1, refCount: true}),
      );
    }
    return this._routes$;
  }

  /**
   * Stato della lettura di `/api/passport` (oc:8703), per chi deve distinguere il caricamento e
   * l'errore dall'utente senza cammini (il tab Passaporto). Stessa richiesta e stesse riletture di
   * `passportRoutes$()`: al ritorno in primo piano, con `refreshProgress`, con `refreshPassport` e
   * al login.
   *
   * @returns Observable con lo stato della lettura.
   */
  passportRoutesState$(): Observable<PassportRoutesState> {
    if (!this._routesState$) {
      this._routesState$ = this._store.select(isLogged).pipe(
        switchMap(logged =>
          logged
            ? defer(() => {
                const reads$ = merge(of(undefined), this.appResume$(), this._passportRefresh$).pipe(
                  switchMap(() => {
                    const read$ = this._http
                      .get<PassportResponse>(`${this._environmentSvc.origin}/api/passport`)
                      .pipe(
                        map(res => this._toRoutes(res)),
                        tap(routes => (this._lastRoutes = routes)),
                        map((routes): PassportRoutesState => ({status: 'ready', routes})),
                        catchError(() =>
                          of<PassportRoutesState>(
                            this._lastRoutes
                              ? {status: 'ready', routes: this._lastRoutes}
                              : {status: 'error'},
                          ),
                        ),
                      );
                    // il caricamento si mostra solo finché non c'è nessun dato da far vedere
                    return this._lastRoutes
                      ? read$
                      : concat(of<PassportRoutesState>({status: 'loading'}), read$);
                  }),
                );
                // a una nuova sottoscrizione con dati già letti si mostrano subito quelli, mentre
                // arriva la risposta: con la rete lenta la pagina non resta vuota
                const last = this._lastRoutes;
                return last
                  ? reads$.pipe(startWith<PassportRoutesState>({status: 'ready', routes: last}))
                  : reads$;
              })
            : of<PassportRoutesState>({status: 'logged-out'}),
        ),
        shareReplay({bufferSize: 1, refCount: true}),
      );
    }
    return this._routesState$;
  }

  /**
   * Rilegge solo `/api/passport` (oc:8703), per «Riprova» e per il rientro nel tab Passaporto.
   */
  refreshPassport(): void {
    this._passportRefresh$.next();
  }

  /**
   * Cammino da mostrare nel passaporto (oc:8763): la sua route di `passportRoutes$`, quindi senza
   * alcuna `/progress`. `null` se l'utente non è loggato, il cammino non ha il passaporto acceso
   * (assente da `/api/passport`) o non ha tappe. È l'unica regola di visibilità per badge e
   * anello del logo.
   *
   * @param layerId Id del layer, `null` se assente.
   * @returns Observable con la route, o `null` se non va mostrato nulla.
   */
  visibleRoute(layerId: number | null): Observable<PassportRoute | null> {
    return this.passportRoutes$().pipe(
      map(routes => {
        const route = layerId != null ? routes?.get(layerId) : null;
        return route && route.total > 0 ? route : null;
      }),
    );
  }

  /**
   * Tappe validate dall'utente sui cammini col passaporto acceso (oc:8701, oc:8763): si deriva da
   * `passportRoutes$` (`validatedTracks` uniti, id dei cammini in `enabledLayers`) senza leggere
   * alcuna `/progress`.
   *
   * @returns Observable con l'indice, `null` se l'utente non è loggato o i cammini non sono noti.
   */
  stageIndex$(): Observable<PassportStageIndex | null> {
    if (!this._stageIndex$) {
      this._stageIndex$ = this.passportRoutes$().pipe(
        map(routes => (routes ? this._toStageIndex(routes) : null)),
        shareReplay({bufferSize: 1, refCount: true}),
      );
    }
    return this._stageIndex$;
  }

  /**
   * Stato della richiesta di certificazione dell'utente per il layer.
   *
   * @param layerId Id del layer (cammino).
   * @returns Observable con lo stato della richiesta.
   */
  getCertification(layerId: number): Observable<PassportCertification> {
    return this._http
      .get<CertificationResponse>(this._certificationUrl(layerId))
      .pipe(map(res => this._toCertification(layerId, res)));
  }

  /**
   * Chiede al backend l'immagine di condivisione di una tappa percorsa (oc:8702).
   *
   * @param layerId Id del layer (cammino).
   * @param trackId Id della tappa.
   * @returns Observable con l'URL dell'immagine e il link da condividere.
   */
  requestStageShareImage(layerId: number, trackId: number): Observable<WmShareImageResponse> {
    return this._http.post<WmShareImageResponse>(
      `${this._environmentSvc.origin}/api/layer/${layerId}/stage/${trackId}/share-image`,
      {},
      this._languageOptions(),
    );
  }

  /**
   * Chiede al backend l'immagine di condivisione di un cammino completato (oc:8703).
   *
   * @param layerId Id del layer (cammino).
   * @returns Observable con l'URL dell'immagine e il link da condividere.
   */
  requestLayerShareImage(layerId: number): Observable<WmShareImageResponse> {
    return this._http.post<WmShareImageResponse>(
      `${this._environmentSvc.origin}/api/layer/${layerId}/share-image`,
      {},
      this._languageOptions(),
    );
  }

  /**
   * Invia la richiesta di certificazione. Un 409 vuol dire che una richiesta è già in attesa: si
   * rilegge lo stato e lo si restituisce, così l'utente vede «In revisione» e non un errore.
   *
   * @param req Richiesta con foto, numero seriale opzionale e accettazione del disclaimer.
   * @returns Observable con lo stato della richiesta dopo l'invio.
   */
  submitCertification(req: PassportCertificationRequest): Observable<PassportCertification> {
    return this._http
      .post<CertificationResponse>(
        this._certificationUrl(req.layerId),
        this._toFormData(req),
        this._languageOptions(),
      )
      .pipe(
        map(res => this._toCertification(req.layerId, res)),
        catchError((err: unknown) =>
          err instanceof HttpErrorResponse && err.status === 409
            ? this.getCertification(req.layerId)
            : throwError(() => err),
        ),
      );
  }

  /**
   * Registra il listener `resume` di Capacitor. Metodo a parte perché `App` è un Proxy di
   * Capacitor, che nei test non si lascia spiare.
   *
   * @param callback Funzione chiamata a ogni ritorno in primo piano.
   * @returns La promise dell'handle del listener.
   */
  private _addResumeListener(callback: () => void): Promise<PluginListenerHandle> {
    return App.addListener('resume', callback);
  }

  /**
   * Opzioni HTTP con la lingua scelta nell'app, da cui il backend sceglie la lingua della mail di
   * esito (oc:8671). Solo per l'invio: un header globale cambierebbe le risposte di ogni backend.
   *
   * @returns Le opzioni con `Accept-Language`, vuote se la lingua non è ancora impostata.
   */
  private _languageOptions(): {headers?: HttpHeaders} {
    const lang = this._langSvc.getCurrentLang();
    return lang ? {headers: new HttpHeaders({'Accept-Language': lang})} : {};
  }

  /**
   * URL della rotta di certificazione del layer.
   *
   * @param layerId Id del layer.
   * @returns L'URL assoluto.
   */
  private _certificationUrl(layerId: number): string {
    return `${this._environmentSvc.origin}/api/layer/${layerId}/certification`;
  }

  /**
   * Converte la risposta del backend nel tipo del frontend. Uno stato sconosciuto vale come
   * «nessuna richiesta»; una nota vuota o di soli spazi come nota assente.
   *
   * @param layerId Id del layer.
   * @param res Risposta del backend.
   * @returns Lo stato della richiesta.
   */
  private _toCertification(layerId: number, res: CertificationResponse): PassportCertification {
    const status = res?.status as PassportCertificationStatus;
    if (!KNOWN_STATUSES.includes(status)) {
      return {layerId, status: 'none'};
    }
    const certification: PassportCertification = {layerId, status, submittedAt: res.submitted_at};
    if (res.decided_at) {
      certification.decidedAt = res.decided_at;
    }
    const note = res.decision_note?.trim();
    if (note) {
      certification.decisionNote = note;
    }
    return certification;
  }

  /**
   * Costruisce il multipart della richiesta.
   *
   * @param req Richiesta di certificazione.
   * @returns Il corpo multipart.
   */
  private _toFormData(req: PassportCertificationRequest): FormData {
    const data = new FormData();
    req.photos.forEach((photo, index) => {
      const ext = EXTENSION_BY_TYPE[photo.type] ?? 'jpg';
      data.append('images[]', photo, `credenziale_${index + 1}.${ext}`);
    });
    if (req.serialNumber) {
      data.append('serial_number', req.serialNumber);
    }
    data.append('start_date', req.startDate);
    data.append('end_date', req.endDate);
    data.append('disclaimer_accepted', '1');
    return data;
  }

  /**
   * Converte la risposta del backend nel tipo del frontend (oc:8676): `validated` è una tappa
   * percorsa, `not_validated` con `progress` parziale una tappa in corso (GPS, oc:8165), ogni
   * altro valore una tappa non iniziata. I conteggi restano quelli del backend.
   *
   * @param layerId Id del layer.
   * @param res Risposta del backend.
   * @returns L'avanzamento del cammino.
   */
  private _toProgress(layerId: number, res: ProgressResponse): PassportProgress {
    const stages = (res?.tracks ?? []).map(track => {
      const stage: PassportStage = {
        trackId: track.id,
        name: track.name ?? {},
        status: this._toStageStatus(track.status, track.progress),
        distance: track.distance ?? 0,
      };
      if (stage.status === 'completed') {
        if (track.validated_at) stage.completedAt = track.validated_at;
        if (track.source) stage.source = track.source as PassportStageSource;
      }
      if (stage.status === 'in_progress') stage.percent = track.progress;
      // Dati tecnici e condivisione (oc:8702): un backend vecchio non li manda, restano assenti.
      if (track.ref) stage.ref = track.ref;
      if (track.from) stage.from = track.from;
      if (track.to) stage.to = track.to;
      if (track.ascent != null) stage.ascent = track.ascent;
      if (track.descent != null) stage.descent = track.descent;
      if (track.image) stage.image = track.image;
      if (track.shareable === true) stage.shareable = true;
      // km e giorni dell'utente per la scheda del diario (oc:8169, ciclo 2)
      if (track.user_distance != null) stage.userDistance = track.user_distance;
      if (Array.isArray(track.walked_dates)) stage.walkedDates = track.walked_dates;
      return stage;
    });
    return {
      layerId: Number(layerId),
      totalStages: res?.total ?? 0,
      completedStages: res?.validated ?? 0,
      percent: res?.percentage ?? 0,
      completed: res?.completed === true,
      stages,
      ...(res?.user_distance_total != null ? {userDistanceTotal: res.user_distance_total} : {}),
    };
  }

  /**
   * Unisce le tappe validate dei cammini accesi in un solo indice (oc:8763).
   *
   * @param routes Cammini col passaporto acceso, per `layerId`.
   * @returns L'indice delle tappe validate e dei cammini accesi.
   */
  private _toStageIndex(routes: Map<number, PassportRoute>): PassportStageIndex {
    const completedAt = new Map<number, string>();
    routes.forEach(route =>
      Object.entries(route.validatedTracks).forEach(([trackId, date]) =>
        completedAt.set(Number(trackId), date),
      ),
    );
    return {completedAt, enabledLayers: new Set(routes.keys())};
  }

  /**
   * Converte la risposta di `/api/passport` in una mappa per `layerId` (oc:8701).
   *
   * @param res Risposta del backend.
   * @returns I cammini col passaporto acceso, anche a 0 tappe validate.
   */
  private _toRoutes(res: PassportResponse): Map<number, PassportRoute> {
    return new Map(
      (res?.routes ?? []).map(route => [
        Number(route.layer_id),
        {
          layerId: Number(route.layer_id),
          validated: route.validated ?? 0,
          total: route.total ?? 0,
          percent: route.percentage ?? 0,
          completed: route.completed === true,
          validatedTracks: this._toValidatedTracks(route.validated_tracks),
        },
      ]),
    );
  }

  /**
   * Converte le tappe validate di una route (chiavi JSON stringa) in un oggetto con id numerici,
   * scartando le chiavi che non sono numeri finiti (oc:8763).
   *
   * @param tracks Tappe validate del backend: id della track → data ISO.
   * @returns Le tappe validate per id numerico.
   */
  private _toValidatedTracks(
    tracks: Record<string, string> | null | undefined,
  ): Record<number, string> {
    const validatedTracks: Record<number, string> = {};
    for (const [id, date] of Object.entries(tracks ?? {})) {
      const trackId = Number(id);
      if (Number.isFinite(trackId)) validatedTracks[trackId] = date;
    }
    return validatedTracks;
  }

  /**
   * Stato di una tappa: il completamento lo decide `status`, mai `progress`.
   *
   * @param status Stato del backend.
   * @param progress Percentuale percorsa, 0-100, se presente.
   * @returns Lo stato della tappa.
   */
  private _toStageStatus(status: string, progress: number | null | undefined): PassportStageStatus {
    if (status === 'validated') return 'completed';
    if (status === 'not_validated' && (progress ?? 0) > 0) return 'in_progress';
    return 'not_started';
  }
}
