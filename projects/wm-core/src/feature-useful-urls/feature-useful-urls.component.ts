import {ChangeDetectionStrategy, Component, Input, OnInit, ViewEncapsulation} from '@angular/core';
import {Filesystem, Directory, Encoding, WriteFileOptions} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import GeoJsonToGpx from '@dwayneparton/geojson-to-gpx';
import {LineString} from 'geojson';
import tokml from 'geojson-to-kml';
import {Store} from '@ngrx/store';
import {BehaviorSubject, combineLatest, Observable} from 'rxjs';
import {map, startWith} from 'rxjs/operators';
import {DeviceService} from '@wm-core/services/device.service';
import {EnvironmentService} from '@wm-core/services/environment.service';
import {LangService} from '@wm-core/localization/lang.service';
import {confGeohubId, confOPTIONS} from '@wm-core/store/conf/conf.selector';
import {buildTrackPdfUrl} from '@wm-core/utils/track-pdf-url';
import {WmFeature} from '@wm-types/feature';
@Component({
  standalone: false,
  selector: 'wm-feature-useful-urls',
  templateUrl: './feature-useful-urls.component.html',
  styleUrls: ['./feature-useful-urls.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class WmFeatureUsefulUrlsComponent implements OnInit {
  private _track$ = new BehaviorSubject<WmFeature<LineString> | null>(null);
  private _printable$ = new BehaviorSubject<boolean>(false);

  @Input() set track(track: WmFeature<LineString>) {
    this._track$.next(track ?? null);
  }
  get track(): WmFeature<LineString> {
    return this._track$.value;
  }
  /**
   * Mostra il link «Apri PDF» (oc:9094). Lo accende solo `wm-track-properties`, per le tracce EC:
   * le tracce UGC che passano di qui non hanno una scheda PDF.
   */
  @Input() set printable(printable: boolean) {
    this._printable$.next(printable === true);
  }

  osm: string;
  /** URL della scheda PDF della traccia, o `null` se il link non va mostrato. */
  pdfUrl$: Observable<string | null>;

  constructor(
    private _deviceSvc: DeviceService,
    private _environmentSvc: EnvironmentService,
    private _langSvc: LangService,
    private _store: Store,
  ) {
    // La lingua è quella in cui l'utente vede l'app: la corrente esiste solo dopo una scelta,
    // al primo accesso c'è solo la fallback.
    const lang$ = this._langSvc.onLangChange.pipe(
      startWith(null),
      map(() => this._langSvc.getCurrentLang() ?? this._langSvc.getFallbackLang()),
    );
    this.pdfUrl$ = combineLatest([
      this._track$,
      this._printable$,
      this._store.select(confOPTIONS),
      this._store.select(confGeohubId),
      lang$,
    ]).pipe(
      map(([track, printable, options, geohubId, lang]) =>
        printable
          ? buildTrackPdfUrl({
              isOldShard: this._environmentSvc.isOldShard,
              origin: this._environmentSvc.origin,
              options,
              trackId: track?.properties?.id,
              geohubId,
              lang,
            })
          : null,
      ),
    );
  }

  ngOnInit(): void {
    this.osm = this.track?.properties?.osm_url;
  }

  export(to: string): void {
    let output;
    const g = this.track;
    switch (to) {
      case 'gpx':
        const options = {
          metadata: {
            ...g.properties,
          },
        };
        output = GeoJsonToGpx(g, options);
        output = new XMLSerializer().serializeToString(output);
        break;
      case 'kml':
        const serializedFeature = {
          ...g,
          properties: Object.entries(g.properties).reduce((acc, [key, value]) => {
            acc[key] = typeof value === 'object' ? JSON.stringify(value) : value;
            return acc;
          }, {} as {[key: string]: any}),
        };
        output = tokml(serializedFeature);
        break;
      case 'geojson':
        output = JSON.stringify(g);
        break;
      case 'json':
        output = JSON.stringify(g);
        break;
      default:
        throw new Error('Unsupported format');
    }
    this.save(output, to);
  }

  async mobileSave(data, format): Promise<void> {
    const name = this._getName(this.track.properties?.name);
    const fileName = `${name}.${format}`;
    try {
      const options: WriteFileOptions = {
        path: fileName,
        data,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
        recursive: true,
      };
      const writeResult = await Filesystem.writeFile(options);
      // Prepara il file per la condivisione
      const url = writeResult.uri;
      await Share.share({
        title: `Condividi il file ${fileName}`,
        url,
        dialogTitle: `Condividi il tuo file ${fileName}`,
      });
    } catch (e) {
      console.error("Errore durante l'esportazione e la condivisione:", e);
    }
  }

  save(data, format): void {
    this._deviceSvc.isBrowser ? this.webSave(data, format) : this.mobileSave(data, format);
  }

  webSave(data: string, format: any): void {
    let mimeType: string;

    // Imposta il tipo MIME corretto in base al formato
    switch (format) {
      case 'gpx':
        mimeType = 'application/gpx+xml';
        break;
      case 'kml':
        mimeType = 'application/vnd.google-earth.kml+xml';
        break;
      case 'geojson':
        mimeType = 'application/geo+json';
        break;
      case 'json':
        mimeType = 'application/json';
        break;
      default:
        mimeType = 'text/plain'; // Tipo MIME generico
    }
    const blob = new Blob([data], {type: mimeType});
    const name = this._getName(this.track.properties?.name);
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.${format}`;
    a.click();
    window.URL.revokeObjectURL(url);
  }

  private _getName(name: string | {[keys: string]: string | undefined}): string {
    if (name == null) {
      return 'export';
    }
    if (typeof name === 'string') {
      return name.replace(/\s+/g, ''); // Rimuove tutti gli spazi
    }
    const values = Object.values(name);
    return values[0] ? `${values[0]}`.replace(/\s+/g, '') : 'export'; // Rimuove spazi dal primo valore non undefined
  }
}
