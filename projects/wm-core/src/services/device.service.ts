/**
 * Device Service
 *
 * It provides access to all the physical component installed in
 * the device such as compass, gps, camera...
 *
 * */

import {Inject, Injectable} from '@angular/core';
import {Platform} from '@ionic/angular/lazy';
import {from, Observable, of, ReplaySubject} from 'rxjs';
import {catchError, map} from 'rxjs/operators';
import {Device} from '@capacitor/device';
import {APP_VERSION} from '@wm-core/store/conf/conf.token';
import {WmDeviceInfo} from '@wm-types/feature';

@Injectable({
  providedIn: 'root',
})
export class DeviceService {
  private _height: number;
  private _isAndroid: boolean;
  private _isBackground: boolean;
  private _isBrowser: boolean;
  private _isIos: boolean;
  private _isLocalServer: boolean;
  private _onBackground: ReplaySubject<void>;
  private _onForeground: ReplaySubject<void>;
  private _onResize: ReplaySubject<{
    width: number;
    height: number;
  }>;
  private _width: number;

  get height(): number {
    return this._height;
  }

  get isAndroid(): boolean {
    return this._isAndroid;
  }

  get isBackground(): boolean {
    return this._isBackground;
  }

  get isBrowser(): boolean {
    return this._isBrowser;
  }

  get isForeground(): boolean {
    return !this._isBackground;
  }

  get isIos(): boolean {
    return this._isIos;
  }

  get isLocalServer(): boolean {
    return this._isLocalServer;
  }

  get isMobile(): boolean {
    return this.isAndroid || this.isIos;
  }

  get isAppMobile(): boolean {
    return this.isMobile && !this.isBrowser;
  }

  get width(): number {
    return this._width;
  }

  public onBackground: Observable<void>;
  public onForeground: Observable<void>;
  public onResize: Observable<{
    width: number;
    height: number;
  }>;

  constructor(
    private _platform: Platform,
    @Inject(APP_VERSION) public appVersion: string,
  ) {
    this._onResize = new ReplaySubject(1);
    this._onBackground = new ReplaySubject(1);
    this._onForeground = new ReplaySubject(1);
    this._width = window.innerWidth;
    this._height = window.innerHeight;
    this._onResize.next({
      width: this._width,
      height: this._height,
    });
    this.onResize = this._onResize;
    this.onBackground = this._onBackground;
    this.onForeground = this._onForeground;

    this._isBrowser =
      this._platform.is('pwa') || this._platform.is('desktop') || this._platform.is('mobileweb');
    this._isAndroid = this._platform.is('android');
    this._isIos = this._platform.is('ios');
    this._isLocalServer = window.location.href.indexOf('localhost') !== -1;

    window.addEventListener('resize', () => {
      this._width = +window.innerWidth;
      this._height = +window.innerHeight;
      this._onResize.next({
        width: this._width,
        height: this._height,
      });
    });

    this._isBackground = false;

    document.addEventListener(
      'pause',
      () => {
        this._isBackground = true;
        this._onBackground.next();
      },
      false,
    );
    document.addEventListener(
      'resume',
      () => {
        this._isBackground = false;
        this._onForeground.next();
      },
      false,
    );
  }

  async getInfo(): Promise<WmDeviceInfo> {
    const info = await Device.getInfo();
    return {
      ...info,
      appVersion: this.appVersion,
    };
  }

  /**
   * Deprecated: la logica di update è stata spostata in `UpdateService`.
   * Questo metodo è mantenuto solo per retrocompatibilità e verrà rimosso in futuro.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async handleAppUpdateFlow(): Promise<void> {
    return Promise.resolve();
  }

  /**
   * Recupera il codice lingua di default del dispositivo (es. "it", "en")
   * @returns Observable con il codice lingua in formato ISO 639-1
   */
  getLanguageCode$(): Observable<string | null> {
    return from(Device.getLanguageCode()).pipe(
      map(result => result.value || null),
      catchError(() => {
        // Fallback al browser se Capacitor non è disponibile
        return of(navigator.language.split('-')[0] || null);
      }),
    );
  }
}
