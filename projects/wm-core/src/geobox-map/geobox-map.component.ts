import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Inject,
  OnDestroy,
  Optional,
  Output,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import {
  hitMapFeatureCollection,
  padding,
  leftPadding,
  boundingBoxes,
} from '@map-core/store/map-core.selector';
import {padding as actionPadding, deleteBoundingBox} from '@map-core/store/map-core.actions';
import {select, Store} from '@ngrx/store';
import {LangService} from '@wm-core/localization/lang.service';
import {
  confGeohubId,
  confHOME,
  confHOMELayers,
  confMAP,
  confMAPLAYERS,
  confOPTIONS,
  confZoomFeaturesInViewport,
  confShowDraw,
} from '@wm-core/store/conf/conf.selector';
import {
  allEcpoiFeatures,
  currentEcRelatedPoi,
  currentEcTrack,
  currentEcRelatedPoiId,
  currentEcPoiId,
  ecPois,
  mapTrackIds,
} from '@wm-core/store/features/ec/ec.selector';
import {normalizeInputTyped, sameTrackIds} from '@wm-core/store/features/ec/utils';
import {
  backOfMapDetails,
  closeDownloads,
  closeUgc,
  goToHome,
  openUgc,
  resetMap,
  resetTrackFilters,
  setDisableTilesDownloadButton,
  setFocusPosition,
  setLastFilterType,
  setLayer,
  setMapDetailsStatus,
  setWmMapTilesBoundingBox,
  startLoader,
  stopLoader,
  togglePoiFilter,
  toggleTrackFilter,
  updateTrackFilter,
  refreshMapFeaturesInLocationRange,
  setNearbyLayerId,
  wmMapFeaturesInViewport,
  wmMapHitMapChangeFeatureById,
} from '@wm-core/store/user-activity/user-activity.action';
import {
  Filter,
  IHOME,
  ILAYER,
  SelectFilterOption,
  SliderFilter,
} from '@wm-core/types/config';
import {ICONS} from '@wm-types/config';
import {icons} from '@wm-core/store/icons/icons.selector';
import {BehaviorSubject, combineLatest, firstValueFrom, from, merge, of, Subject, Subscription, EMPTY} from 'rxjs';
import {Observable} from 'rxjs';
import {
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  skip,
  startWith,
  switchMap,
  take,
  takeUntil,
  tap,
  throttleTime,
  share,
} from 'rxjs/operators';
import {
  confJIDOUPDATETIME,
  confAUTHEnable,
  confOPTIONSShowFeaturesInViewport,
} from '@wm-core/store/conf/conf.selector';
import {
  currentCustomTrack as currentCustomTrackAction,
  setCurrentUgcPoiDrawn,
} from '@wm-core/store/features/ugc/ugc.actions';
import {IDATALAYER} from '@map-core/types/layer';
import {
  chartHoverElements,
  drawPoiOpened,
  drawTrackOpened,
  ecLayer,
  enableRecorderPanel,
  enableTrackRecorderPanel,
  enablePoiRecorderPanel,
  focusPosition,
  inputTyped,
  loading,
  mapFilters,
  poiFilterIdentifiers,
  ugcOpened,
  wmMapHitMapChangeFeatureId,
  enableTilesDownload,
} from '@wm-core/store/user-activity/user-activity.selector';
import {WmFeature} from '@wm-types/feature';
import {FilterType} from '@wm-types/user-activity';
import {LineString, MultiPolygon, Point} from 'geojson';
import {LineString as olLinestring} from 'ol/geom';
import {
  currentCustomTrack,
  currentUgcPoi,
  currentUgcPoiDrawn,
  currentUgcTrack,
  ugcPoiFeatures,
  ugcTracksFeatures,
} from '@wm-core/store/features/ugc/ugc.selector';
import {AlertController, ModalController} from '@ionic/angular/lazy';
import {WmMapLayerDirective, WmMapTrackRelatedPoisDirective} from '@map-core/directives';
import {isLogged} from '@wm-core/store/auth/auth.selectors';
import {WmMapComponent} from '@map-core/components';
import {UrlHandlerService} from '@wm-core/services/url-handler.service';
import {poi, showFeaturesInViewport, track} from '@wm-core/store/features/features.selector';
import {FiltersComponent} from '@wm-core/filters/filters.component';
import {ActivatedRoute} from '@angular/router';
import {Actions, ofType} from '@ngrx/effects';
import {currentUgcPoiId} from '@wm-core/store/features/ugc/ugc.selector';
import {DeviceService} from '@wm-core/services/device.service';
import {WmSlopeChartHoverElements} from '@wm-types/slope-chart';
import {GeolocationService} from '@wm-core/services/geolocation.service';
import {GeoutilsService} from '@wm-core/services/geoutils.service';
import {EnvironmentService} from '@wm-core/services/environment.service';
import {POSTHOG_CLIENT} from '@wm-core/store/conf/conf.token';
import {WmPosthogClient} from '@wm-types/posthog';
import {FeatureLike} from 'ol/Feature';
import {OPTIONS, ZoomFeaturesInViewport} from '@wm-types/config';
import {Location} from '@wm-types/feature';

const initPadding = [10, 10, 10, 10];
const initMenuOpened = true;
const maxWidth = 600;
const DIFFERENCE_THRESHOLD_LAT_LON = 0.00001; // 0.00001 gradi (~1 metro)

@Component({
  standalone: false,
  selector: 'wm-geobox-map',
  templateUrl: './geobox-map.component.html',
  styleUrls: ['./geobox-map.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class WmGeoboxMapComponent implements AfterViewInit, OnDestroy {
  private _confMAPLAYERS$: Observable<ILAYER[]> = this._store.select(confMAPLAYERS);
  private readonly _destroy$ = new Subject<void>();

  // Id delle hit di Elastic per il filtro sulla mappa; confronto per contenuto, così le stesse hit
  // riemesse con un array nuovo non cambiano il binding.
  readonly mapTrackIds$: Observable<number[] | null> = this._store
    .select(mapTrackIds)
    .pipe(distinctUntilChanged(sameTrackIds));
  readonly ecTrack$: Observable<WmFeature<LineString> | null>;
  readonly ecTrackID$: BehaviorSubject<number | string> = new BehaviorSubject<number | string>(
    null,
  );
  readonly track$ = this._store.select(track);
  readonly trackColor$: BehaviorSubject<string> = new BehaviorSubject<string>('#caaf15');
  readonly ugcOpened$: Observable<boolean> = this._store.select(ugcOpened);
  readonly ugcPoi$: Observable<WmFeature<Point> | null> = this._store.select(currentUgcPoi);
  readonly ugcTrack$: Observable<WmFeature<LineString> | null> =
    this._store.select(currentUgcTrack);
  readonly ugcTrackID$: BehaviorSubject<number | string> = new BehaviorSubject<number | string>(
    null,
  );

  @Output()
  openPopupEVT: EventEmitter<{name: string; html: string}> = new EventEmitter<{
    name: string;
    html: string;
  }>();
  @ViewChild(WmMapTrackRelatedPoisDirective)
  WmMapTrackRelatedPoisDirective: WmMapTrackRelatedPoisDirective;
  @ViewChild(WmMapLayerDirective) layerDirective: WmMapLayerDirective;
  @ViewChild('filterCmp') filterCmp: FiltersComponent;
  @ViewChild(WmMapComponent) mapCmp: WmMapComponent;

  private _pendingLocationRangeRefresh: {longitude: number; latitude: number} | null = null;

  get olMap() {
    return this.mapCmp?.map ?? null;
  }

  apiElasticState$: Observable<any> = this._store.select(mapFilters);
  apiSearchInputTyped$: Observable<string | null> = this._store
    .select(inputTyped)
    .pipe(map(normalizeInputTyped), distinctUntilChanged());
  authEnable$: Observable<boolean> = this._store.select(confAUTHEnable);
  boundingBoxes$: Observable<WmFeature<MultiPolygon>[]> = this._store.select(boundingBoxes);
  caretOutLine$: Observable<'caret-back-outline' | 'caret-forward-outline'>;
  centerPositionEvt$: BehaviorSubject<boolean> = new BehaviorSubject<boolean | null>(null);
  zoomPositionEvt$: BehaviorSubject<boolean> = new BehaviorSubject<boolean | null>(null);
  confHOME$: Observable<IHOME[]> = this._store.select(confHOME);
  confJIDOUPDATETIME$: Observable<any> = this._store.select(confJIDOUPDATETIME);
  confMap$: Observable<any> = this._store.select(confMAP);
  confOPTIONS$: Observable<OPTIONS> = this._store.select(confOPTIONS);
  confOPTIONSShowFeaturesInViewport$: Observable<boolean> = this._store.select(
    confOPTIONSShowFeaturesInViewport,
  );
  currentCustomTrack$: Observable<WmFeature<LineString>> = this._store.select(currentCustomTrack);
  currentEcPoiId$ = this._store.select(currentEcPoiId);
  currentLayer$ = this._store.select(ecLayer);
  currentMapPaddings$: Observable<[number, number, number, number]>;
  currentPoi$ = this._store.select(poi);
  currentPoiNextID$: BehaviorSubject<number> = new BehaviorSubject<number>(-1);
  currentPoiPrevID$: BehaviorSubject<number> = new BehaviorSubject<number>(-1);
  currentPosition$: Observable<any> = this._geolocationSvc.onLocationChange$.pipe(
    distinctUntilChanged((prev, curr) => {
      // Evita emissioni duplicate se lat/lon non cambiano significativamente
      if (!prev || !curr) return false;
      const latDiff = Math.abs(prev.latitude - curr.latitude);
      const lonDiff = Math.abs(prev.longitude - curr.longitude);
      // Considera uguali se la differenza è < DIFFERENCE_THRESHOLD_LAT_LON
      return latDiff < DIFFERENCE_THRESHOLD_LAT_LON && lonDiff < DIFFERENCE_THRESHOLD_LAT_LON;
    }),
    share(), // Condividi la subscription
  );
  recordKeptLocations$: Observable<Location[]> = this._geolocationSvc.recordedKeptLocations$;
  currentRelatedPoi$ = this._store.select(currentEcRelatedPoi);
  currentRelatedPoiID$ = this._store.select(currentEcRelatedPoiId);
  currentUgcPoiIDToMap$: Observable<number | string | null>;
  currentUgcPoi$: Observable<WmFeature<Point>> = this._store.select(currentUgcPoi);
  currentUgcPoiDrawn$: Observable<WmFeature<Point>> = this._store.select(currentUgcPoiDrawn);
  dataLayerUrls$: Observable<IDATALAYER>;
  drawTrackOpened$: Observable<boolean> = this._store.select(drawTrackOpened);
  drawPoiOpened$: Observable<boolean> = this._store.select(drawPoiOpened);
  enableTilesDownload$: Observable<boolean> = this._store.select(enableTilesDownload);
  showFeaturesInViewport$: Observable<boolean> = this._store.select(showFeaturesInViewport);
  geohubId$ = this._store.select(confGeohubId);
  graphhopperHost$: Observable<string> = of(this._environmentSvc.graphhopperHost);
  isLogged$: Observable<boolean> = this._store.pipe(select(isLogged));
  isMobile$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(this._deviceSvc.isMobile);
  leftPadding$: Observable<number> = this._store.select(leftPadding);
  loading$: Observable<boolean> = this._store.select(loading);
  mapPadding$ = this._store.select(padding);
  mergedPoi$: Observable<any> = combineLatest([
    merge(
      this.currentPoi$.pipe(
        distinctUntilChanged(),
        map(p => {
          if (p == null) return null;
          if (this.WmMapTrackRelatedPoisDirective) {
            this.WmMapTrackRelatedPoisDirective.setPoi = -1;
          }
          return p;
        }),
      ),
      this.currentRelatedPoi$.pipe(distinctUntilChanged()),
      this.ugcPoi$.pipe(
        distinctUntilChanged(),
        map(p => {
          if (p == null) return null;
          return p;
        }),
      ),
    ),
  ]).pipe(
    map(([poi]) => {
      if (poi == null) return null;
      let id = null;
      if (typeof poi === 'number') {
        id = poi;
      } else {
        id = poi.properties.id;
      }

      return poi;
    }),
  );
  enableTrackRecorderPanel$: Observable<boolean> = this._store.select(enableTrackRecorderPanel);
  enablePoiRecorderPanel$: Observable<boolean> = this._store.select(enablePoiRecorderPanel);
  enableRecorderPanel$: Observable<boolean> = this._store.select(enableRecorderPanel);
  overlayFeatureCollections$ = this._store.select(hitMapFeatureCollection);
  poiFilterIdentifiers$: Observable<string[]> = this._store.select(poiFilterIdentifiers);
  poiIDs$: BehaviorSubject<number[]> = new BehaviorSubject<number[]>([]);
  pois$: Observable<WmFeature<Point>[]> = this._store.select(ecPois);
  refreshLayer$: Observable<any>;
  resetSelectedOvelayFeatureEVT$ = new Subject<void>();
  resetSelectedPoi$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);
  resetSelectedUgcPoi$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);
  resizeEVT: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);
  setCurrentPoiSub$: Subscription = Subscription.EMPTY;
  confShowDraw$ = this._store.select(confShowDraw);
  showMenu$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(initMenuOpened);
  toggleLayerDirective$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(true);
  togglePoisDirective$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(true);
  toggleUgcDirective$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(true);
  trackElevationChartHoverElements$: Observable<WmSlopeChartHoverElements> =
    this._store.select(chartHoverElements);
  translationCallback: (any) => string = value => {
    if (value == null) return '';
    return this._langService.instant(value);
  };
  ugcPois$: Observable<WmFeature<Point>[]> = this._store.select(ugcPoiFeatures);
  ugcTracks$: Observable<WmFeature<LineString>[]> = this._store.select(ugcTracksFeatures);
  wmMapEcPoisDisableLayer$: Observable<boolean>;
  wmMapEcTracksDisableLayer$: Observable<boolean>;
  wmMapFeatureCollectionOverlay$: BehaviorSubject<any | null> = new BehaviorSubject<any | null>(
    null,
  );
  wmMapHitMapUrl$: Observable<string | null> = this.confMap$.pipe(map(conf => conf?.hitMapUrl));
  wmMapPositionfocus$: Observable<boolean> = this._store.select(focusPosition);
  wmMapUgcDisableLayers$: Observable<boolean>;
  wmMapHitMapChangeFeatureById$: Observable<number> = this._store.select(
    wmMapHitMapChangeFeatureId,
  );
  wmBackOfMapDetails$: Observable<boolean> = this._actions$.pipe(ofType(backOfMapDetails));
  zoomFeaturesInViewport$: Observable<ZoomFeaturesInViewport> = this._store.select(
    confZoomFeaturesInViewport,
  );
  icons$: Observable<ICONS> = this._store.select(icons);
  constructor(
    private _route: ActivatedRoute,
    private _cdr: ChangeDetectorRef,
    private _store: Store,
    private _langService: LangService,
    private _modalCtrl: ModalController,
    private _alertCtrl: AlertController,
    private _actions$: Actions,
    private _urlHandlerSvc: UrlHandlerService,
    private _deviceSvc: DeviceService,
    private _geolocationSvc: GeolocationService,
    private _geoutilsSvc: GeoutilsService,
    private _environmentSvc: EnvironmentService,
    @Optional() @Inject(POSTHOG_CLIENT) private _posthogClient: WmPosthogClient | null,
  ) {
    this._actions$.pipe(ofType(resetMap), takeUntil(this._destroy$)).subscribe(() => {
      this.mapCmp?.resetView();
      this.mapCmp?.wmMapControls?.reset();
      this._store.dispatch(wmMapHitMapChangeFeatureById({id: null}));
    });
    this._actions$
      .pipe(ofType(refreshMapFeaturesInLocationRange), takeUntil(this._destroy$))
      .subscribe(({location}) => {
        this._runLocationRangeRefresh(location);
      });
    this.currentMapPaddings$ = combineLatest([
      this.showMenu$,
      this.mapPadding$,
      this.leftPadding$,
    ]).pipe(
      map(([showMenu, mapPadding, leftPadding]) => {
        if (showMenu) {
          return [mapPadding[0], mapPadding[1], mapPadding[2], leftPadding];
        } else {
          return mapPadding;
        }
      }),
    );
    // Il ref sulle tracce passa da wmMapTranslationCallback (oc:9044): quando la lingua cambia le
    // tracce vanno ridisegnate. use() emette onLangChange anche con la lingua già in uso (per
    // esempio useSavedLang() all'apertura del selettore), quindi si ridisegna solo su un cambio
    // reale: distinctUntilChanged, e skip(1) scarta soltanto il valore iniziale. Il valore iniziale
    // può essere null: alla prima visita, senza wm-lang in localStorage, nessuno chiama use()
    // e getCurrentLang() non ha un valore. Per questo niente filter sui null: scarterebbe lo startWith e skip(1)
    // si mangerebbe il primo cambio di lingua dell'utente. Al massimo un ridisegno in più al primo
    // use() programmatico. Sta qui e non in map-core perché è wm-core a conoscere la lingua.
    const languageChanged$ = this._langService.onLangChange.pipe(
      map(event => event.lang),
      startWith(this._langService.getCurrentLang()),
      distinctUntilChanged(),
      skip(1),
    );
    this.refreshLayer$ = merge(
      this._actions$.pipe(ofType(updateTrackFilter, toggleTrackFilter, resetTrackFilters)),
      languageChanged$,
    );
    if (window.innerWidth < maxWidth) {
      this._store.dispatch(actionPadding({padding: initPadding}));
      this.resizeEVT.next(!this.resizeEVT.value);
    }
    this.dataLayerUrls$ = this.geohubId$.pipe(
      filter(g => g != null),
      map(_ => {
        return {
          low: this._environmentSvc.pbfUrl,
          high: this._environmentSvc.pbfUrl,
        } as IDATALAYER;
      }),
    );
    this.setCurrentPoiSub$ = this._store
      .select(allEcpoiFeatures)
      .pipe(
        filter(p => p != null),
        switchMap(_ => this._route.queryParams),
        filter(params => params != null),
        debounceTime(500),
        takeUntil(this._destroy$),
      )
      .subscribe(params => {
        this.setCurrentPoi(params.poi);
      });

    this.ecTrack$ = this._store.select(currentEcTrack).pipe(
      tap(track => {
        if (track != null) {
          const poiIDs = (track.properties?.related_pois || []).map(poi => poi.properties.id);
          this.poiIDs$.next(poiIDs);
        } else {
          this.poiIDs$.next([]);
        }
      }),
    );

    this.caretOutLine$ = this.showMenu$.pipe(
      map(showMenu => (showMenu ? 'caret-back-outline' : 'caret-forward-outline')),
    );

    this.currentUgcPoiIDToMap$ = this._store.select(currentUgcPoiId);
    this._actions$.pipe(ofType(goToHome), takeUntil(this._destroy$)).subscribe(() => {
      this.unselectPOI();
      this.mapCmp.resetView();
    });

    this.wmMapEcTracksDisableLayer$ = combineLatest([
      this.drawTrackOpened$,
      this.toggleLayerDirective$,
      this.currentLayer$,
    ]).pipe(
      map(([drawTrackEnable, toggleLayerDirective, currentLayer]) => {
        return drawTrackEnable || (!toggleLayerDirective && currentLayer == null);
      }),
    );
    this.wmMapEcPoisDisableLayer$ = combineLatest([
      this.drawTrackOpened$,
      this.togglePoisDirective$,
    ]).pipe(
      map(([drawTrackOpened, togglePoiDirective]) => {
        return drawTrackOpened || !togglePoiDirective;
      }),
    );

    this.wmMapUgcDisableLayers$ = combineLatest([
      this.isLogged$.pipe(startWith(false)),
      this.toggleUgcDirective$.pipe(startWith(true)),
    ]).pipe(
      map(
        ([isLogged, toggleUgcDirective]) =>
          !(isLogged && toggleUgcDirective),
      ),
    );
  }

  ngAfterViewInit(): void {
    if (this._pendingLocationRangeRefresh != null) {
      this._runLocationRangeRefresh(this._pendingLocationRangeRefresh);
      this._pendingLocationRangeRefresh = null;
    }
  }

  private _runLocationRangeRefresh(location: {longitude: number; latitude: number}): void {
    if (this.layerDirective != null) {
      this.layerDirective.refreshFeaturesInLocationRange(location);
      return;
    }
    this._pendingLocationRangeRefresh = location;
  }

  featuresInViewport(features: FeatureLike[]): void {
    const featureIds = features
      .map(feature => feature.getProperties()?.id ?? feature.get('id'))
      .filter(id => id != null);

    this._store.dispatch(wmMapFeaturesInViewport({featureIds}));
  }

  async featuresInLocationRange({
    features,
    location,
  }: {
    features: FeatureLike[];
    location: Location;
  }): Promise<void> {
    const homeLayers = await firstValueFrom(this._store.select(confHOMELayers));
    const layer = this._geoutilsSvc.pickNearestLayerFromFeatures(
      features,
      location,
      homeLayers ?? [],
    );
    this._store.dispatch(setNearbyLayerId({layerId: layer?.id ?? null}));
  }

  ngOnDestroy(): void {
    this.setCurrentPoiSub$.unsubscribe();
    this._destroy$.next();
    this._destroy$.complete();
  }

  navigation(): void {
    this._geolocationSvc.startNavigation();
    combineLatest([
      this.wmMapPositionfocus$.pipe(take(1)),
      this.enableTrackRecorderPanel$.pipe(take(1)),
    ]).subscribe(([wmMapPositionfocus, enableTrackRecorderPanel]) => {
      let focus = true;
      if (enableTrackRecorderPanel) {
        this.centerPositionEvt$.next(!this.centerPositionEvt$.value || false);
      } else {
        focus = !wmMapPositionfocus;
      }
      this._store.dispatch(setFocusPosition({focusPosition: focus}));
      this._posthogClient?.capture(focus ? 'navigationStarted' : 'navigationStopped');
    });
  }

  next(): void {
    this.WmMapTrackRelatedPoisDirective.poiNext();
  }

  openPopup(popup: {name: string; html: string} | null): void {
    this.openPopupEVT.emit(popup);
    if (popup == null) {
      this.resetSelectedOvelayFeatureEVT$.next();
    }
  }

  updateCurrentHitmapFeatureID(id: string): void {
    this._store.dispatch(wmMapHitMapChangeFeatureById({id: +id}));
  }

  prev(): void {
    this.WmMapTrackRelatedPoisDirective.poiPrev();
  }

  printPage(): void {
    window.print();
    let element = document.getElementById('print-page');
    element = null;
    if (element) {
      let printer = window.open('', 'PRINT', 'height=600,width=1800');
      printer.document.write('<html><head>');
      printer.document.write('<title>' + document.title + '</title>');
      printer.document.write('</head><body>');
      printer.document.write(``);
      printer.document.write('<div>' + element.innerHTML + '</div>');
      printer.document.write('</body></html>');
      printer.document.close();
      printer.focus();
      printer.print();
    }
  }

  resetMap(): void {
    this.mapCmp.resetView();
  }

  removeActivityFilter(activity: string): void {}

  resetFilters(): void {
    this._store.dispatch(goToHome());
  }

  saveCurrentCustomTrack(track: WmFeature<LineString>): void {
    this._store.dispatch(currentCustomTrackAction({currentCustomTrack: track}));
  }

  selectedLayer(layer: any): void {
    this._urlHandlerSvc.updateURL({layer: layer?.id ?? undefined});
    this._store.dispatch(closeUgc());
    this._store.dispatch(closeDownloads());
    this._store.dispatch(setMapDetailsStatus({status: 'open'}));
  }

  selectedLayerById(id: number): void {
    this._confMAPLAYERS$
      .pipe(
        take(1),
        filter(l => l != null),
        map(layers => {
          const layer = layers.filter(l => +l.id === id);
          return layer.length === 1 ? layer[0] : null;
        }),
      )
      .subscribe(layer => {
        this.selectedLayer(layer);
      });
  }

  setCurrentPoi(id): void {
    this._urlHandlerSvc.updateURL({poi: id});
    this._cdr.detectChanges();
  }

  setCurrentRelatedPoi(feature: number | WmFeature<Point> | null): void {
    if (feature == null) {
      return;
    } else if (typeof feature === 'number') {
      this._urlHandlerSvc.updateURL({ec_related_poi: feature});
      this.WmMapTrackRelatedPoisDirective.setPoi = feature;
    } else if (feature.properties != null && feature.properties.id != null) {
      const id = feature.properties.id;
      this._urlHandlerSvc.updateURL({ec_related_poi: id});
    }
  }

  setLoader(event: string): void {
    switch (event) {
      case 'rendering:pois_start':
        this._store.dispatch(startLoader({identifier: 'pois'}));
        break;
      case 'rendering:layer_start':
        this._store.dispatch(startLoader({identifier: 'layer'}));
        break;
      case 'rendering:layer_done':
        this._store.dispatch(stopLoader({identifier: 'layer'}));
        break;
      case 'rendering:pois_done':
        this._store.dispatch(stopLoader({identifier: 'pois'}));
        break;
      default:
      //  this._store.dispatch(stopLoader());
    }
  }

  /**
   * Il tap su un POI della mappa chiude anche la navigazione fra correlati: `ec_related_poi` va
   * azzerato insieme, altrimenti resta nell'URL e `removeLatest()` lo consuma prima di `poi`,
   * costando un "indietro" che non sposta niente (oc:8406).
   */
  setPoi(poi: WmFeature<Point>): void {
    this.resetSelectedUgcPoi$.next(!this.resetSelectedUgcPoi$.value);
    const id = poi?.properties?.id ?? null;
    this._urlHandlerSvc.updateURL({poi: id ? +id : undefined, ec_related_poi: undefined});
  }

  setUgcPoi(poi: WmFeature<Point>): void {
    const id = poi?.properties?.id ?? poi?.properties?.uuid ?? null;
    this._urlHandlerSvc.updateURL({ugc_poi: id ? id : undefined});
    this.resetSelectedPoi$.next(!this.resetSelectedPoi$.value);
  }

  updateUgcPoiDrawn(currentUgcPoiDrawn: WmFeature<Point>): void {
    this._store.dispatch(setCurrentUgcPoiDrawn({currentUgcPoiDrawn}));
  }

  setWmMapFeatureCollection(overlay: any): void {
    this._urlHandlerSvc.updateURL({layer: undefined});
    this._store.dispatch(setMapDetailsStatus({status: 'background'}));
    this.wmMapFeatureCollectionOverlay$.next(overlay);
    if (overlay != null) {
      this.overlayFeatureCollections$.pipe(take(1)).subscribe(feature => {
        if (overlay['featureType'] != null) {
          if (feature[overlay['featureType']] != null) {
            this.wmMapFeatureCollectionOverlay$.next({
              ...overlay,
              ...{url: feature[overlay['featureType']]},
            });
          } else {
            this.wmMapFeatureCollectionOverlay$.next(null);
          }
        }
      });
    }
  }

  setWmMapTilesBoundingBox(boundingBox: WmFeature<MultiPolygon>): void {
    this._store.dispatch(setWmMapTilesBoundingBox({wmMapTilesBoundingBox: boundingBox}));
  }

  setWmMapTilesDisableDownloadButton(disable: boolean): void {
    this._store.dispatch(setDisableTilesDownloadButton({disableTilesDownloadButton: disable}));
  }

  deleteBoundingBox(coordinates: string): void {
    this._alertCtrl
      .create({
        header: this._langService.instant('Eliminazione'),
        message: this._langService.instant('Sei sicuro di voler eliminare questi dati?'),
        buttons: [
          {
            text: this._langService.instant('Annulla'),
            role: 'cancel',
          },
          {
            text: this._langService.instant('Elimina'),
            handler: () => {
              this._store.dispatch(deleteBoundingBox({boundingBoxId: coordinates}));
            },
          },
        ],
      })
      .then(alert => {
        alert.present();
      });
  }

  toggleDirective(data: {type: 'layers' | 'pois' | 'ugc'; toggle: boolean}): void {
    switch (data.type) {
      case 'layers':
        this.toggleLayerDirective$.next(data.toggle);
        break;
      case 'pois':
        this.togglePoisDirective$.next(data.toggle);
        break;
      case 'ugc':
        this.toggleUgcDirective$.next(data.toggle);
    }
  }

  unselectPOI(): void {
    this.WmMapTrackRelatedPoisDirective.setPoi = -1;
    this.resetSelectedPoi$.next(!this.resetSelectedPoi$.value);
    this.resetSelectedUgcPoi$.next(!this.resetSelectedUgcPoi$.value);
    this._urlHandlerSvc.updateURL({poi: undefined, ugc_poi: undefined, ec_related_poi: undefined});
  }

  updateEcTrack(track = undefined): void {
    this._urlHandlerSvc.updateURL({ugc_track: undefined, track});
  }

  updateLastFilterType(filter: FilterType): void {
    this._store.dispatch(setLastFilterType({filter}));
  }

  updatePoiFilter(filter: SelectFilterOption | SliderFilter | Filter): void {
    this._store.dispatch(togglePoiFilter({filterIdentifier: filter.identifier}));
  }

  updateTrackFilter(filterGeneric: SelectFilterOption | SliderFilter | Filter): void {
    let filter = filterGeneric as Filter;
    if (filter.type === 'slider') {
      this._store.dispatch(updateTrackFilter({filter}));
    } else {
      this._store.dispatch(toggleTrackFilter({filter}));
    }
  }

  updateUgcTrack(ugc_track = undefined): void {
    this._store.dispatch(openUgc());
    this._urlHandlerSvc.updateURL({track: undefined, ugc_track});
  }
}
