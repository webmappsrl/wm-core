import {CommonModule} from '@angular/common';
import {HTTP_INTERCEPTORS} from '@angular/common/http';
import {CUSTOM_ELEMENTS_SCHEMA, inject, NgModule, provideAppInitializer} from '@angular/core';
import {IonicModule} from '@ionic/angular/lazy';
import {EffectsModule} from '@ngrx/effects';
import {Store, StoreModule} from '@ngrx/store';
import {TranslateDirective, TranslatePipe, provideTranslateService} from '@ngx-translate/core';
import {provideTranslateHttpLoader} from '@ngx-translate/http-loader';
import {BoxModule} from './box/box.module';
import {WmEmailComponent} from './email/email.component';
import {WmFiltersModule} from './filters/filters.module';
import {WmHomeResultComponent} from './home/home-result/home-result.component';
import {WmHomeLandingComponent} from './home/home-landing/home-landing.component';
import {WmHomeLayerComponent} from './home/home-layer/home-layer.component';
import {WmHomeComponent} from './home/home.component';
import {WmLocalizationModule} from './localization/localization.module';
import {WmPhoneComponent} from './phone/phone.component';
import {WmAddressComponent} from './address/address.component';
import {WmPipeModule} from './pipes/pipe.module';
import {WmRelatedUrlsComponent} from './related-urls/related-urls.component';
import {WmSharedModule} from './shared/shared.module';
import {WmSlopeChartComponent} from './slope-chart/slope-chart.component';
import {EcEffects} from './store/features/ec/ec.effects';
import {ecReducer} from './store/features/ec/ec.reducer';
import {ConfEffects} from './store/conf/conf.effects';
import {confReducer} from './store/conf/conf.reducer';
import {WmTabDescriptionComponent} from './tab-description/tab-description.component';
import {WmTabDetailComponent} from './tab-detail/tab-detail.component';
import {WmDetailRowComponent} from './detail-row/detail-row.component';
import {WmTrailFlagComponent} from './trail-flag/trail-flag.component';
import {WmTabHowtoComponent} from './tab-howto/tab-howto.component';
import {WmTabNearestPoiComponent} from './tab-nearest-poi/tab-nearest-poi.component';
import {WmTaxonomyWhereComponent} from './taxonomy-where/taxonomy-where.component';
import {WmTrackAudioComponent} from './track-audio/track-audio.component';
import {WmTrackEdgesComponent} from './track-edges/track-edges.component';
import {WmInnerHtmlComponent} from './inner-html/inner-html.component';
import {ConfigDetailComponent} from './config-detail/config-detail.component';
import {HomeRouteFilterRowComponent} from './home/home-route-filters/home-route-filter-row/home-route-filter-row.component';
import {ButtonsModule} from './buttons/export-to/buttons.module';
import {WmFeatureUsefulUrlsComponent} from './feature-useful-urls/feature-useful-urls.component';
import {AuthInterceptor} from './store/auth/auth.interceptor';
import {AuthEffects} from './store/auth/auth.effects';
import {authReducer} from './store/auth/auth.reducer';
import {LoginComponent} from './login/login.component';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {WmProfileModule} from './profile/profile.module';
import {RegisterComponent} from './register/register.component';
import {GenericPopoverComponent} from './generic-popover/generic-popover.component';
import {WmHomeUgcComponent} from './home/home-ugc/home-ugc.component';
import {WmFormComponent} from './form/form.component';
import {UgcEffects} from './store/features/ugc/ugc.effects';
import {UgcReducer} from './store/features/ugc/ugc.reducer';
import {userActivityReducer} from './store/user-activity/user-activity.reducer';
import {UserActivityEffects} from './store/user-activity/user-activity.effects';
import {WmSearchBarComponent} from './search-bar/search-bar.component';
import {WmGeoboxMapComponent} from './geobox-map/geobox-map.component';
import {WmMapModule} from '@map-core/map-core.module';
import {UrlHandlerService} from './services/url-handler.service';
import {WmUgcMediasModule} from './ugc-medias/wm-ugc-medias.module';
import {UgcTrackDataComponent} from './ugc-details/ugc-track-data/ugc-track-data.component';
import {UgcTrackPropertiesComponent} from './ugc-track-properties/ugc-track-properties.component';
import {TrackPropertiesComponent} from './track-properties/track-properties.component';
import {WmTrackLiveDistanceBadgeComponent} from './track-live-distance-badge/track-live-distance-badge.component';
import {TabImageGalleryComponent} from './tab-image-gallery/tab-image-gallery.component';
import {ModalImageComponent} from './modal-image/modal-image.component';
import {ImageGalleryComponent} from './image-gallery/image-gallery.component';
import {TrackRelatedPoiComponent} from './track-related-poi/track-related-poi.component';
import {UgcPoiPropertiesComponent} from './ugc-poi-properties/ugc-poi-properties.component';
import {PoiPropertiesComponent} from './poi-properties/poi-properties.component';
import {WmTrackAlertComponent} from './track-alert/track-alert.component';
import {ModalUgcUploaderComponent} from './modal-ugc-uploader/modal-ugc-uploader.component';
import {NetworkEffects} from './store/network/network.effects';
import {networkReducer} from './store/network/netwotk.reducer';
import {WmHomeHitMapComponent} from './home/home-hitmap/home-hitmap.component';
import {MetaComponent} from './meta/meta.component';
import {GetDirectionsComponent} from './get-directions/get-directions.component';
import {TravelModeComponent} from './travel-mode/travel-mode.component';
import {PoiTypesBadgesComponent} from './poi-types-badges/poi-types-badges.component';
import {WmRelatedPoisNavigatorComponent} from './releted-pois-navigator/related-pois-navigator.component';
import {ImageDetailComponent} from './image-detail/image-detail.component';
import {WmFeaturesInViewportComponent} from './features-in-viewport/features-in-viewport.component';
import {WmDifficultyComponent} from './difficulty/difficulty.component';
import {WmImagePickerComponent} from './image-picker/image-picker.component';
import {WmPassportProgressBadgeComponent} from './passport/passport-progress-badge/passport-progress-badge.component';
import {WmPassportModalComponent} from './passport/passport-modal/passport-modal.component';
import {WmPassportDetailComponent} from './passport/passport-detail/passport-detail.component';
import {WmDiaryFormComponent} from './diaries/diary-form/diary-form.component';
import {WmDiaryRatingComponent} from './diaries/diary-rating/diary-rating.component';
import {WmDiaryEditorComponent} from './diaries/diary-editor/diary-editor.component';
import {WmDateRangePickerComponent} from './shared/date-range-picker/date-range-picker.component';
import {WmDiaryDetailComponent} from './diaries/diary-detail/diary-detail.component';
import {WmDiariesSectionComponent} from './diaries/diaries-section/diaries-section.component';
import {WmPassportFormComponent} from './passport/passport-form/passport-form.component';
import {WmPassportNoteComponent} from './passport/passport-note/passport-note.component';
import {WmPassportStageDetailComponent} from './passport/passport-stage-detail/passport-stage-detail.component';
import {WmPassportSharePreviewComponent} from './passport/passport-share-preview/passport-share-preview.component';
import {WmPassportLogoRingDirective} from './passport/passport-logo-ring/passport-logo-ring.directive';
import {WmPassportStampsComponent} from './passport/passport-stamps/passport-stamps.component';
import {ModalGetDirectionsComponent} from './modal-get-directions/modal-get-directions.component';
import {ModalReleaseUpdateComponent} from './modal-release-update/modal-release-update.component';
import {WmDrawUgcComponent} from './draw-ugc/draw-ugc.component';
import {WmDrawUgcButtonComponent} from './draw-ugc-button/draw-ugc-button.component';
import {WmSelectNearbyLayerComponent} from './form/select-nearby-layer/select-nearby-layer.component';
import {iconsReducer} from './store/icons/icons.reducer';
import {IconsEffects} from './store/icons/icons.effects';
import {register} from 'swiper/element/bundle';
import {Capacitor} from '@capacitor/core';
import {PosthogCapacitorClient} from './services/posthog-capacitor.client';
import {PosthogContextService} from './services/posthog-context.service';
import {EnvironmentService} from './services/environment.service';
import {
  APP_TRANSLATION,
  APP_VERSION,
  ENVIRONMENT_CONFIG,
  POSTHOG_CLIENT,
  POSTHOG_CONFIG,
} from './store/conf/conf.token';
import {WmPosthogConfig} from '@wm-types/posthog';
import {Environment} from '@wm-types/environment';
import {confAnalytics, isConfLoaded} from './store/conf/conf.selector';
import {debounceTime, filter, take, withLatestFrom} from 'rxjs/operators';

register();

export const declarations = [
  WmTabDetailComponent,
  WmDetailRowComponent,
  WmTrailFlagComponent,
  WmTabDescriptionComponent,
  WmTabHowtoComponent,
  WmTabNearestPoiComponent,
  WmTaxonomyWhereComponent,
  WmTrackAudioComponent,
  WmSlopeChartComponent,
  WmTrackLiveDistanceBadgeComponent,
  WmRelatedUrlsComponent,
  WmEmailComponent,
  WmPhoneComponent,
  WmAddressComponent,
  WmHomeComponent,
  WmHomeLandingComponent,
  WmHomeResultComponent,
  WmHomeLayerComponent,
  WmHomeUgcComponent,
  WmTrackEdgesComponent,
  WmInnerHtmlComponent,
  ConfigDetailComponent,
  HomeRouteFilterRowComponent,
  WmFeatureUsefulUrlsComponent,
  LoginComponent,
  RegisterComponent,
  GenericPopoverComponent,
  WmFormComponent,
  WmSearchBarComponent,
  WmGeoboxMapComponent,
  UgcTrackPropertiesComponent,
  UgcTrackDataComponent,
  TrackPropertiesComponent,
  ModalImageComponent,
  TabImageGalleryComponent,
  ImageGalleryComponent,
  TrackRelatedPoiComponent,
  UgcPoiPropertiesComponent,
  PoiPropertiesComponent,
  WmTrackAlertComponent,
  ModalUgcUploaderComponent,
  WmHomeHitMapComponent,
  MetaComponent,
  GetDirectionsComponent,
  TravelModeComponent,
  PoiTypesBadgesComponent,
  WmRelatedPoisNavigatorComponent,
  ImageDetailComponent,
  WmFeaturesInViewportComponent,
  WmDifficultyComponent,
  WmImagePickerComponent,
  WmPassportProgressBadgeComponent,
  WmPassportModalComponent,
  WmPassportDetailComponent,
  WmPassportFormComponent,
  WmDiaryFormComponent,
  WmDiaryRatingComponent,
  WmDiaryEditorComponent,
  WmDateRangePickerComponent,
  WmDiaryDetailComponent,
  WmDiariesSectionComponent,
  WmPassportStageDetailComponent,
  WmPassportSharePreviewComponent,
  WmPassportNoteComponent,
  WmPassportLogoRingDirective,
  WmPassportStampsComponent,
  ModalGetDirectionsComponent,
  ModalReleaseUpdateComponent,
  WmDrawUgcComponent,
  WmDrawUgcButtonComponent,
  WmSelectNearbyLayerComponent,
];
const modules = [
  WmSharedModule,
  WmPipeModule,
  BoxModule,
  ButtonsModule,
  WmLocalizationModule,
  WmFiltersModule,
  ReactiveFormsModule,
  WmProfileModule,
  WmMapModule,
  WmUgcMediasModule,
  FormsModule,
];
@NgModule({
  declarations,
  imports: [
    ...[
      CommonModule,
      IonicModule,
      StoreModule.forFeature('ec', ecReducer),
      StoreModule.forFeature('conf', confReducer),
      StoreModule.forFeature('auth', authReducer),
      StoreModule.forFeature('ugc', UgcReducer),
      StoreModule.forFeature('user-activity', userActivityReducer),
      StoreModule.forFeature('network', networkReducer),
      StoreModule.forFeature('icons', iconsReducer),
      EffectsModule.forFeature([
        EcEffects,
        ConfEffects,
        AuthEffects,
        UgcEffects,
        UserActivityEffects,
        NetworkEffects,
        IconsEffects,
      ]),
      TranslatePipe,
      TranslateDirective,
    ],
    ...modules,
  ],
  providers: [
    // ngx-translate 18 non ha più TranslateModule: servizio e loader HTTP si registrano come
    // provider, pipe e direttiva sono standalone ed esportate dal modulo (oc:9073).
    provideTranslateService({
      loader: provideTranslateHttpLoader({prefix: './assets/i18n/', suffix: '.json'}),
    }),
    {provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true},
    provideAppInitializer(async () => {
      const envSvc = inject(EnvironmentService);
      const posthogClient = inject(POSTHOG_CLIENT, {optional: true});
      const environment = inject(ENVIRONMENT_CONFIG, {optional: true});
      const appVersion = inject(APP_VERSION, {optional: true});
      const store = inject(Store);

      // DEBUG: console.log('[WM_CORE_INITIALIZER] Starting initialization...');

      try {
        // Inizializza EnvironmentService
        if (environment) {
          envSvc.init(environment);
          // Aspetta che EnvironmentService sia pronto
          await envSvc.readyPromise;
          // DEBUG: console.log('[WM_CORE_INITIALIZER] EnvironmentService initialized');
        }

        // Inizializza PostHog tramite observable che aspetta che la config sia caricata
        if (posthogClient && environment && appVersion) {
          // Prepara le proprietà super di PostHog con controlli e valori di default
          const appId = envSvc.appId;
          const shardName = envSvc.shardName;
          const appBuild = appVersion;
          const appPlatform = Capacitor.getPlatform();

          // Log per identificare valori undefined
          if (appId === undefined || appId === null) {
            console.error('[PostHog] app_id is undefined/null!', {appId, envSvc});
          }
          if (shardName === undefined || shardName === null) {
            console.error('[PostHog] shard_name is undefined/null!', {shardName, envSvc});
          }
          if (appVersion === undefined || appVersion === null) {
            console.error('[PostHog] app_version is undefined/null!', {appVersion});
          }
          if (appBuild === undefined || appBuild === null) {
            console.error('[PostHog] app_build is undefined/null!', {appBuild});
          }
          if (appPlatform === undefined || appPlatform === null) {
            console.error('[PostHog] app_platform is undefined/null!', {appPlatform});
          }

          // Assicurati che tutti i valori siano definiti
          const posthogProps: Record<string, string | number> = {};

          // app_id deve essere un numero valido (non 0) - manteniamo come numero
          if (appId !== undefined && appId !== null && appId !== 0) {
            posthogProps['app_id'] = appId;
          } else {
            console.warn('[PostHog] app_id is invalid, skipping:', appId);
          }

          // shard_name deve essere una stringa non vuota
          if (shardName && typeof shardName === 'string' && shardName.trim() !== '') {
            posthogProps['shard_name'] = shardName;
          } else {
            console.warn('[PostHog] shard_name is invalid, skipping:', shardName);
          }

          // app_version deve essere una stringa non vuota
          if (appVersion && typeof appVersion === 'string' && appVersion.trim() !== '') {
            posthogProps['app_version'] = appVersion;
          } else {
            console.warn('[PostHog] app_version is invalid, skipping:', appVersion);
          }

          // app_build deve essere una stringa non vuota
          if (appBuild && typeof appBuild === 'string' && appBuild.trim() !== '') {
            posthogProps['app_build'] = appBuild;
          } else {
            console.warn('[PostHog] app_build is invalid, skipping:', appBuild);
          }

          // app_platform deve essere una stringa non vuota e valida
          if (
            appPlatform &&
            typeof appPlatform === 'string' &&
            appPlatform.trim() !== '' &&
            appPlatform !== 'unknown'
          ) {
            posthogProps['app_platform'] = appPlatform;
          } else {
            console.warn('[PostHog] app_platform is invalid, skipping:', appPlatform);
          }

          // DEBUG: console.log('[PostHog] Registering properties with values:', posthogProps);
          // DEBUG: console.log('[PostHog] Number of valid properties:', Object.keys(posthogProps).length);

          // Attendi che la config sia caricata e poi inizializza PostHog
          // Usiamo debounceTime per aspettare che eventuali emissioni multiple (cache + API) si stabilizzino
          // e prendere sempre l'ultimo valore di confAnalytics
          if (Object.keys(posthogProps).length > 0) {
            store
              .select(isConfLoaded)
              .pipe(
                filter(loaded => loaded === true),
                debounceTime(200),
                take(1),
                withLatestFrom(store.select(confAnalytics)),
              )
              .subscribe(async ([_, confAnalytics]) => {
                try {
                  // DEBUG: console.log(
                  // DEBUG:   '[PostHog] Config loaded, initializing PostHog with enabled:',
                  // DEBUG:   confAnalytics?.enabled,
                  // DEBUG:   'recordingProbability:',
                  // DEBUG:   confAnalytics?.recordingProbability,
                  // DEBUG: );
                  await posthogClient.initAndRegister(posthogProps, {
                    enabled: confAnalytics?.enabled,
                    recordingEnabled: confAnalytics?.recordingEnabled,
                    recordingProbability: confAnalytics?.recordingProbability,
                  });
                  // DEBUG: console.log('[PostHog] PostHog initialized successfully via observable');
                } catch (error) {
                  console.error('[PostHog] Failed to initialize PostHog via observable:', error);
                }
              });
          } else {
            console.warn(
              '[PostHog] No valid properties to register, skipping initAndRegister call',
            );
          }
        } else {
          // DEBUG: console.log('[WM_CORE_INITIALIZER] PostHog not configured, skipping initialization');
        }

        // DEBUG: console.log('[WM_CORE_INITIALIZER] Initialization completed successfully');
      } catch (error) {
        console.error('[WM_CORE_INITIALIZER] Initialization failed:', error);
        // Non rilanciare l'errore per permettere all'app di avviarsi comunque
      }
    }),
  ],
  exports: [...declarations, ...modules, TranslatePipe, TranslateDirective],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class WmCoreModule {
  static forRoot(config: {
    appVersion: string;
    environment: Environment;
    posthog: WmPosthogConfig;
    translations?: any;
  }) {
    return {
      ngModule: WmCoreModule,
      providers: [
        {provide: APP_VERSION, useValue: config.appVersion},
        {provide: ENVIRONMENT_CONFIG, useValue: config.environment},
        {provide: APP_TRANSLATION, useValue: config.translations || {}},
        {provide: POSTHOG_CONFIG, useValue: config.posthog},
        PosthogCapacitorClient,
        PosthogContextService,
        {provide: POSTHOG_CLIENT, useExisting: PosthogContextService},
      ],
    };
  }
}


export function initializeUrlHandler(urlHandlerService: UrlHandlerService) {
  return () => urlHandlerService.initialize();
}
