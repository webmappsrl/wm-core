import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  ViewEncapsulation,
} from '@angular/core';
import {GeoJsonProperties} from 'geojson';
import {IGeojsonFeature, IGeojsonProperties} from '../types/model';
import {ISlopeChartHoverElements} from '../types/slope-chart';
import {Store} from '@ngrx/store';
import {Observable} from 'rxjs';
import {confOPTIONS} from '@wm-core/store/conf/conf.selector';
import {
  trackLiveDistanceVm,
  TrackLiveDistanceVm,
} from '@wm-core/store/user-activity/user-activity.selector';

@Component({
  standalone: false,
  selector: 'wm-tab-detail',
  templateUrl: './tab-detail.component.html',
  styleUrls: ['./tab-detail.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class WmTabDetailComponent {
  @Input()
  properties: GeoJsonProperties;
  /**
   * Se mostrare le righe "Da"/"A" con i badge della distanza live. Vale solo per una traccia:
   * `trackLiveDistanceVm$` legge lo stato di navigazione **globale**, non queste `properties`,
   * quindi in un contenitore che non sta rendendo la traccia corrente quei badge riporterebbero
   * numeri di un'altra feature. Chi monta il componente per un POI lo mette a `false` (oc:8406).
   */
  @Input()
  showLiveDistance = true;
  /**
   * Mostra come prima riga il codice catastale completo, `properties.forestas.registry_code`
   * (oc:9244). Lo accende solo la variante forestas di `wm-track-properties`.
   */
  @Input()
  showRegistryCode = false;
  @Output('slopeChartHover')
  slopeChartHover: EventEmitter<ISlopeChartHoverElements> =
    new EventEmitter<ISlopeChartHoverElements>();

  confOptions$: Observable<any> = this._store.select(confOPTIONS);
  public route: IGeojsonFeature;

  // Selettore condiviso con track-recorder.component.ts (oc:8284) — vedi commento su
  // trackLiveDistanceVm in user-activity.selector.ts per il gate su
  // OPTIONS.showTrackRemainingDistance.
  trackLiveDistanceVm$: Observable<TrackLiveDistanceVm> = this._store.select(trackLiveDistanceVm);

  constructor(private _store: Store<any>) {}

  onLocationHover(event: ISlopeChartHoverElements) {
    this.slopeChartHover.emit(event);
  }
}
