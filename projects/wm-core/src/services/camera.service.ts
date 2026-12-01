import {IRegisterItem} from '../types/track';
import {DeviceService} from './device.service';
import {GeolocationService} from './geolocation.service';
import {HttpClient} from '@angular/common/http';
import {Injectable} from '@angular/core';
import {
  Camera,
  CameraDirection,
  CameraResultType,
  CameraSource,
  GalleryImageOptions,
  GalleryPhotos,
  Photo,
} from '@capacitor/camera';
import {Capacitor} from '@capacitor/core';
import {Directory, Filesystem, GetUriResult} from '@capacitor/filesystem';
import {ActionSheetController} from '@ionic/angular/lazy';
import {LangService} from '@wm-core/localization/lang.service';
import {Location} from '@wm-core/types/location';
import {saveImg} from '@wm-core/utils/localForage';

export interface IPhotoItem extends IRegisterItem {
  blob?: Blob;
  datasrc: string;
  description?: string;
  exif?: any;
  id: string;
  photoURL: string;
  position: Location;
  rawData?: string;
}

/** Opzioni di `shotPhoto()`; i default riproducono il comportamento precedente a oc:8166. */
export interface ShotPhotoOptions {
  quality?: number;
  /** Se `false` lo scatto non avvia la geolocalizzazione. Default `true`. */
  startNavigation?: boolean;
  saveToGallery?: boolean;
}

/**
 * Opzioni di acquisizione di un picker di foto (oc:8166): larghezza e qualità valgono per
 * fotocamera e galleria, `startNavigation` solo per lo scatto.
 */
export interface CaptureOptions extends Pick<ShotPhotoOptions, 'quality' | 'startNavigation'> {
  maxWidth?: number;
}

@Injectable({
  providedIn: 'root',
})
export class CameraService {
  constructor(
    private _deviceSvc: DeviceService,
    private _http: HttpClient, // private file: File, // private filePath: FilePath,
    private _geoLocationSvc: GeolocationService,
    private _lanSvc: LangService,
    private _actionSheetCtrl: ActionSheetController,
  ) {}

  async addPhotos(): Promise<Photo[]> {
    let retProm = new Promise<Photo[]>((resolve, reject) => {
      this._actionSheetCtrl
        .create({
          header: this._lanSvc.instant("Origine dell'immagine"),
          buttons: [
            {
              text: this._lanSvc.instant('Scatta una foto'),
              handler: () => {
                this.shotPhoto()
                  .then(photo => resolve([photo]))
                  .catch(() => reject());
              },
            },
            {
              text: this._lanSvc.instant('Dalla libreria'),
              handler: () => {
                this.getPhotos(null)
                  .then(photos => resolve(photos))
                  .catch(() => reject());
              },
            },
            {
              text: this._lanSvc.instant('Annulla'),
              role: 'cancel',
              handler: () => {
                reject();
              },
            },
          ],
        })
        .then(actionSheet => {
          actionSheet.present();
        });
    });

    return retProm;
  }

  /**
   * Same action sheet as addPhotos() (Scatta una foto / Dalla libreria / Annulla)
   * but returns a single Photo — used for profile avatar upload. Does not touch
   * addPhotos(), which is shared by the UGC flows and returns Photo[]. Caps both
   * branches at 1600px/quality 80: the camera branch via an explicit options
   * override passed to shotPhoto(), the gallery branch via the same values
   * passed directly to Camera.getPhoto({source: CameraSource.Photos, ...})
   * (guarantees a single result on every platform — the shared UGC gallery
   * picker, getPhotos()/Camera.pickImages(), stays untouched for addPhotos()).
   */
  async addProfilePhoto(): Promise<Photo> {
    return new Promise<Photo>((resolve, reject) => {
      this._actionSheetCtrl
        .create({
          header: this._lanSvc.instant("Origine dell'immagine"),
          buttons: [
            {
              text: this._lanSvc.instant('Scatta una foto'),
              handler: () => {
                this.shotPhoto(1600)
                  .then(photo => resolve(photo))
                  .catch(() => reject());
              },
            },
            {
              text: this._lanSvc.instant('Dalla libreria'),
              handler: () => {
                Camera.getPhoto({
                  quality: 80,
                  width: 1600,
                  resultType: CameraResultType.Uri,
                  source: CameraSource.Photos,
                  webUseInput: this._deviceSvc.isBrowser ? undefined : true,
                })
                  .then(photo => {
                    photo.exif = this._sanitizeObjectValues(photo.exif);
                    resolve(photo);
                  })
                  .catch(() => reject());
              },
            },
            {
              text: this._lanSvc.instant('Annulla'),
              role: 'cancel',
              handler: () => {
                reject();
              },
            },
          ],
        })
        .then(actionSheet => {
          actionSheet.present();
        });
    });
  }

  public async getBlob(url: string) {
    let blob: Blob, arrayBuffer: ArrayBuffer, blobType: string;
    const rawData = JSON.parse(await this.getPhotoData(url)) ?? null;
    if (rawData) {
      if (rawData.arrayBuffer) arrayBuffer = new Uint8Array(rawData.arrayBuffer).buffer;
      if (rawData.blobType) blobType = rawData.blobType;
    }

    if (!!arrayBuffer) {
      blob = new Blob([arrayBuffer]);
      blob = blob.slice(0, blob.size, blobType);
    }
    return blob;
  }

  public async getPhotoData(photoUrl: string): Promise<string> {
    const blob = await this._http
      .get(Capacitor.convertFileSrc(photoUrl), {responseType: 'blob'})
      .toPromise();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsArrayBuffer(blob);
      reader.onloadend = () => {
        resolve(
          JSON.stringify({
            arrayBuffer: Array.from(new Uint8Array(<ArrayBuffer>reader.result)),
            blobType: blob.type,
          }),
        );
      };
      reader.onerror = reject;
    });
  }

  /**
   * Return the photo blob to send
   *
   * @param {IPhotoItem} photo
   *
   * @returns {Blob} the blob
   */
  public async getPhotoFile(photo: IPhotoItem): Promise<Blob> {
    let blob: Blob, arrayBuffer: ArrayBuffer, blobType: string;
    if (photo === null) return null;
    if (photo.rawData) {
      let rawData = JSON.parse(photo.rawData);
      if (rawData.arrayBuffer) arrayBuffer = new Uint8Array(rawData.arrayBuffer).buffer;
      if (rawData.blobType) blobType = rawData.blobType;
    }

    if (!!arrayBuffer) {
      blob = new Blob([arrayBuffer]);
      blob = blob.slice(0, blob.size, blobType);
    } else {
      try {
        blob = await this._http.get(photo.photoURL, {responseType: 'blob'}).toPromise();
      } catch (err) {
        throw err;
      }
    }
    return blob;
  }
  private _sanitizeObjectValues(input: any): any {
    if (input === null || input === undefined) {
      return input;
    }

    if (typeof input === 'object') {
      if (Array.isArray(input)) {
        return input.map(this._sanitizeObjectValues);
      } else {
        const sanitizedObject: Record<string, any> = {};
        for (const [key, value] of Object.entries(input)) {
          sanitizedObject[key] = this._sanitizeObjectValues(value);
        }
        return sanitizedObject;
      }
    }

    if (typeof input === 'string') {
      // Sostituisce tutti i caratteri di controllo Unicode (U+0000 - U+001F) eccetto tab, newline e carriage return
      return input.replace(/[\u0000-\u001F]/g, '?');
    }

    return String(input);
  }
  /**
   * @param options optional overrides merged into the default gallery options.
   * Used by the UGC multi-photo flows (`addPhotos()` in this service,
   * `WmImagePickerComponent.addPhotosFromLibrary()`) — the avatar/profile flow
   * no longer calls this method, see `addProfilePhoto()` (uses
   * `Camera.getPhoto()` directly for a guaranteed single result).
   */
  async getPhotos(dateLimit: Date = null, options?: Partial<GalleryImageOptions>): Promise<Photo[]> {
    if (!(await Camera.checkPermissions())) {
      await Camera.requestPermissions();
      if (!(await Camera.checkPermissions())) return [];
    }
    const galleryOptions: GalleryImageOptions = {
      quality: 100,
      ...options,
    };
    const gallery: GalleryPhotos = await Camera.pickImages(galleryOptions);
    const photos = (gallery.photos as Photo[]).map(photo => {
      photo.exif = this._sanitizeObjectValues(photo.exif);
      return photo;
    });

    return photos;
  }

  /**
   * Copy the photo to a local stable directory
   *
   * @param photo the photo to save
   *
   * @returns {Promise<string>} with the new photo location
   */
  public async savePhotoToDataDirectory(photo: IPhotoItem): Promise<string> {
    let split: Array<string> = photo.photoURL.split('/'),
      filename: string = split.pop(),
      directoryExists: boolean = false;
    // TODO: Understand how to copy the file from a http url
    if (photo.photoURL.substring(0, 4) !== 'file' && photo.photoURL[0] !== '/')
      return photo.photoURL;

    if (this._deviceSvc.isIos && photo.photoURL[0] === '/')
      photo.photoURL = 'file://' + photo.photoURL;

    try {
      await Filesystem.readdir({
        path: UGC_MEDIA_DIRECTORY,
        directory: Directory.Data,
      });
      directoryExists = true;
    } catch (e) {
      directoryExists = false;
    }

    if (!directoryExists) {
      await Filesystem.mkdir({
        path: UGC_MEDIA_DIRECTORY,
        directory: Directory.Data,
        recursive: true,
      });
    }

    await Filesystem.copy({
      from: photo.photoURL,
      to: UGC_MEDIA_DIRECTORY + '/' + filename,
      toDirectory: Directory.Data,
    });

    const uriResult: GetUriResult = await Filesystem.getUri({
      path: UGC_MEDIA_DIRECTORY + '/' + filename,
      directory: Directory.Data,
    });

    return Capacitor.convertFileSrc(uriResult.uri);
  }

  public async setPhotoData(photo: IPhotoItem): Promise<void> {
    if (photo == null) return;
    if (!photo.rawData) photo.rawData = JSON.stringify({});
    try {
      let rawData = JSON.parse(photo.rawData);
      if (!rawData?.arrayBuffer)
        photo.rawData = await this.getPhotoData(photo.photoURL ? photo.photoURL : photo.datasrc);
      photo.blob = await this.getPhotoFile(photo);
    } catch (e) {
      console.log('Error setting photo blob', e);
    }
  }

  /**
   * @param maxWidth optional max width (px) forwarded to `Camera.getPhoto()`'s `width`
   * option. Left unset (the default) for `addPhotos()`'s UGC callers, where full
   * resolution may be intentional/acceptable; `addProfilePhoto()` passes 1600 to cap
   * the avatar capture at the same size already used for the gallery path.
   * @param options qualità, avvio della geolocalizzazione e salvataggio in galleria
   * (oc:8166); senza opzioni: `quality` 90, GPS avviato, salvataggio in galleria.
   */
  async shotPhoto(maxWidth?: number, options: ShotPhotoOptions = {}): Promise<Photo> {
    const {quality = 90, startNavigation = true, saveToGallery = true} = options;
    if (startNavigation && !this._geoLocationSvc.active) await this._geoLocationSvc.startNavigation();
    const photo: Photo = await Camera.getPhoto({
      quality,
      // allowEditing: true,
      resultType: CameraResultType.Uri,
      saveToGallery, //boolean	Whether to save the photo to the gallery. If the photo was picked from the gallery, it will only be saved if edited. Default: false
      ...(maxWidth != null && {width: maxWidth}), //	number	The width of the saved image
      // height: 10000,//	number	The height of the saved image
      // preserveAspectRatio: true, //	boolean	Whether to preserve the aspect ratio of the image.If this flag is true, the width and height will be used as max values and the aspect ratio will be preserved.This is only relevant when both a width and height are passed.When only width or height is provided the aspect ratio is always preserved(and this option is a no- op).A future major version will change this behavior to be default, and may also remove this option altogether.Default: false
      // correctOrientation: true,	//boolean	Whether to automatically rotate the image “up” to correct for orientation in portrait mode Default: true
      source: CameraSource.Camera, //CameraSource	The source to get the photo from.By default this prompts the user to select either the photo album or take a photo.Default: CameraSource.Prompt
      direction: CameraDirection.Rear, //CameraDirection	iOS and Web only: The camera direction.Default: CameraDirection.Rear
      // presentationStyle: 'fullscreen',	//"fullscreen" | "popover"	iOS only: The presentation style of the Camera.Defaults to fullscreen.
      webUseInput: this._deviceSvc.isBrowser ? null : true, //boolean	Web only: Whether to use the PWA Element experience or file input.The default is to use PWA Elements if installed and fall back to file input.To always use file input, set this to true.Learn more about PWA Elements: https://capacitorjs.com/docs/pwa-elements
      promptLabelHeader: this._lanSvc.instant("Origine dell'immagine"), //string	If use CameraSource.Prompt only, can change Prompt label.default: promptLabelHeader: ‘Photo’ // iOS only promptLabelCancel : ‘Cancel’ // iOS only promptLabelPhoto : ‘From Photos’ promptLabelPicture : ‘Take Picture’
      promptLabelCancel: this._lanSvc.instant('Annulla'), //string
      promptLabelPhoto: this._lanSvc.instant('Dalla libreria'), //string
      promptLabelPicture: this._lanSvc.instant('Scatta una foto'), //string
    });
    if (photo.webPath) {
      await saveImg(photo.webPath);
    }

    return photo;
  }
}

export const UGC_MEDIA_DIRECTORY: string = 'ugc_media';
