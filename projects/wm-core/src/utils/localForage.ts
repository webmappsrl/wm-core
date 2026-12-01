import {WmFeature} from '@wm-types/feature';
import {Geometry, GeoJsonProperties, LineString, Point} from 'geojson';
import * as localforage from 'localforage';
import {Location} from '@capacitor-community/background-geolocation';
import {
  downloadTiles,
  getTilesByGeometry,
  removeTiles,
  removeVectorArea,
} from '../../../../../map-core/src/utils';
import {IUser} from '@wm-core/store/auth/auth.model';
import {isValidWmFeature} from '@wm-core/utils/features';
import {AwsVersion, CURRENT_AWS_VERSIONS} from '@wm-types/aws';
import {ICONS} from '@wm-types/config';
import {Taxonomies} from '@wm-types/taxonomy';

/**
 * Copia offline di una traccia EC. `awsVersion` dice in che forma è stata salvata (assente nelle
 * copie salvate prima di oc:8998); `icons` porta gli SVG inline che l'adapter ha tolto dalle
 * tassonomie, perché offline non c'è altro modo di riaverli (GeoHub non ha `icons.json`).
 */
export type StoredEcTrack = WmFeature<LineString> & {awsVersion?: AwsVersion; icons?: ICONS};

export async function clearUgcSynchronizedData(): Promise<void> {
  await Promise.all([
    synchronizedUgcTrack.clear(),
    synchronizedUgcPoi.clear(),
  ]);
}

export async function clearUgcDeviceData(): Promise<void> {
  await Promise.all([
    deviceUgcTrack.clear(),
    deviceUgcPoi.clear(),
    deviceImg.clear(),
    deviceCurrentUgcTrackLocations.clear(),
  ]);
}
/**
 * Scarica una traccia EC per l'uso offline (tile, immagini e copia della traccia).
 * Stessa precondizione di `saveEcTrack`. `icons` può essere l'intero store delle icone: nella
 * copia finiscono solo quelle usate dalle tassonomie della traccia (oc:8998).
 */
export async function downloadEcTrack(
  trackid: string,
  track: WmFeature<LineString>,
  callBackStatusFn = updateStatus,
  tileUrlTemplate?: string,
  icons?: ICONS,
): Promise<number> {
  let totalSize = 0;
  const tiles = getTilesByGeometry(track.geometry);
  totalSize += await downloadTiles(tiles, trackid, callBackStatusFn, tileUrlTemplate);
  totalSize += await saveEcTrack(trackid, track, callBackStatusFn, totalSize, iconsUsedByTrack(track, icons));

  return Promise.resolve(totalSize);
}

export async function downloadFile(url: string): Promise<ArrayBuffer | null> {
  if (!isValidUrl(url)) {
    console.warn(`downloadFile: Invalid URL ${url}`);
    return null;
  }
  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.warn(`downloadFile: Failed to fetch ${url}`);
      return null;
    }
    return response.arrayBuffer();
  } catch (e) {
    console.warn(`downloadFile: Failed to fetch ${url}`);
    return null;
  }
}

export function findImgInsideProperties(
  properties: GeoJsonProperties,
  excludeFolders = ['Resize'],
): string[] {
  let urls: string[] = [];

  function recurse(o: any) {
    if (typeof o === 'object' && o !== null) {
      for (const key in o) {
        if (o.hasOwnProperty(key)) {
          const value = o[key];
          if (typeof value === 'string' && isImageUrl(value) && !containsExcludedFolder(value)) {
            urls.push(value);
          } else if (typeof value === 'object') {
            recurse(value);
          }
        }
      }
    }
  }

  function isImageUrl(url: string): boolean {
    const imagePattern = /\.(jpeg|jpg|gif|png|svg|webp)$/i;
    const urlPattern = /^(https?:\/\/)?([^\s$.?#].[^\s]*)$/i;
    return imagePattern.test(url.toLowerCase()) && urlPattern.test(url);
  }
  function containsExcludedFolder(url: string): boolean {
    for (const folder of excludeFolders) {
      if (url.includes(folder)) {
        return true;
      }
    }
    return false;
  }
  recurse(properties);
  return urls;
}

export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getAuth(): Promise<IUser | null> {
  return deviceAuth.getItem<IUser>('user');
}

export async function getDeviceUgcPoi(uuid: string): Promise<WmFeature<Point> | null> {
  return handleAsync(deviceUgcPoi.getItem<WmFeature<Point>>(`${uuid}`), 'getDeviceUgcPoi: Failed');
}

export async function getDeviceUgcPois(): Promise<WmFeature<Point>[]> {
  const keys = await handleAsync(deviceUgcPoi.keys(), 'getDeviceUgcPois: Failed');
  return keys ? await Promise.all(keys.map(key => getDeviceUgcPoi(key))) : [];
}

export async function getDeviceUgcTrack(uuid: string): Promise<WmFeature<LineString> | null> {
  return handleAsync(
    deviceUgcTrack.getItem<WmFeature<LineString>>(`${uuid}`),
    'getDeviceUgcTrack: Failed',
  );
}

export async function getDeviceUgcTracks(): Promise<WmFeature<LineString>[]> {
  const keys = await handleAsync(deviceUgcTrack.keys(), 'getDeviceUgcTracks: Failed');
  return keys ? await Promise.all(keys.map(key => getDeviceUgcTrack(key))) : [];
}

/**
 * Le icone di `icons` che le tassonomie della traccia (forma v1) citano con `icon_name`.
 */
export function iconsUsedByTrack(track: WmFeature<LineString>, icons: ICONS | null | undefined): ICONS {
  const used: ICONS = {};
  if (icons == null) return used;
  const taxonomies: Taxonomies = track?.properties?.taxonomies ?? {};
  for (const items of Object.values(taxonomies)) {
    for (const item of items ?? []) {
      const iconName = item?.icon_name;
      if (iconName != null && icons[iconName] != null) used[iconName] = icons[iconName];
    }
  }
  return used;
}

/**
 * Copia offline di una traccia EC (vedi `StoredEcTrack`). Una copia senza `awsVersion` è stata
 * salvata prima di oc:8998 e va normalizzata da chi la legge.
 */
export async function getEcTrack(trackId: string): Promise<StoredEcTrack | null> {
  return handleAsync(
    synchronizedEctrack.getItem<StoredEcTrack>(`${trackId}`),
    'getEcTrack: Failed',
  );
}

export async function getEcTracks(): Promise<StoredEcTrack[]> {
  const keys = await handleAsync(synchronizedEctrack.keys(), 'Failed to get track keys');
  return keys ? await Promise.all(keys.map(key => getEcTrack(key))) : [];
}

export async function getImg(url: string): Promise<ArrayBuffer | string> {
  // Se è un blob URL, controlla prima in deviceImg, poi in synchronizedImg
  if (isBlobUrl(url)) {
    const deviceRes = await handleAsync(deviceImg.getItem<ArrayBuffer>(`${url}`), 'getImg: Failed to get from deviceImg');
    if (deviceRes) {
      return deviceRes;
    }
  }

  const res = await handleAsync(synchronizedImg.getItem<ArrayBuffer>(`${url}`), 'getImg: Failed');
  return res ?? url;
}

export async function getLastSynchronizedUgcPoi(): Promise<WmFeature<Point> | null> {
  try {
    const keys = await synchronizedUgcPoi.keys();

    if (keys.length === 0) {
      return null;
    }
    const lastKey = keys[keys.length - 1];
    const lastPoi = await synchronizedUgcPoi.getItem<WmFeature<Point>>(lastKey);

    return lastPoi || null;
  } catch (error) {
    console.error('getLastSynchronizedUgcPoi: Failed to get last synchronized poi', error);
    return null;
  }
}

export async function getLastSynchronizedUgcTrack(): Promise<WmFeature<LineString> | null> {
  try {
    const keys = await synchronizedUgcTrack.keys();

    if (keys.length === 0) {
      return null;
    }
    const lastKey = keys[keys.length - 1];
    const lastTrack = await synchronizedUgcTrack.getItem<WmFeature<LineString>>(lastKey);

    return lastTrack || null;
  } catch (error) {
    console.error('getLastSynchronizedUgcTrack: Failed to get last synchronized track', error);
    return null;
  }
}

export async function getSynchronizedUgcPoi(id: string): Promise<WmFeature<Point> | null> {
  return handleAsync(
    synchronizedUgcPoi.getItem<WmFeature<Point>>(`${id}`),
    'getSynchronizedUgcPoi: Failed',
  );
}

export async function getSynchronizedUgcPois(): Promise<WmFeature<Point>[]> {
  return (await getSynchronizedUgcPoisOrNull()) ?? [];
}

/**
 * Come `getSynchronizedUgcPois`, ma restituisce `null` se la lettura fallisce invece di un
 * elenco vuoto: serve a chi deve distinguere «nessun POI» da «non sono riuscito a leggerli».
 * @returns i POI sincronizzati, oppure `null` se la lettura delle chiavi fallisce
 */
export async function getSynchronizedUgcPoisOrNull(): Promise<WmFeature<Point>[] | null> {
  const keys = await handleAsync(synchronizedUgcPoi.keys(), 'getSynchronizedUgcPois: Failed');
  return keys ? await Promise.all(keys.map(key => getSynchronizedUgcPoi(key))) : null;
}

export async function getSynchronizedUgcTrack(id: string): Promise<WmFeature<LineString> | null> {
  return handleAsync(
    synchronizedUgcTrack.getItem<WmFeature<LineString>>(`${id}`),
    'getSynchronizedUgcTrack: Failed',
  );
}

export async function getSynchronizedUgcTracks(): Promise<WmFeature<LineString>[]> {
  return (await getSynchronizedUgcTracksOrNull()) ?? [];
}

/**
 * Come `getSynchronizedUgcTracks`, ma restituisce `null` se la lettura fallisce invece di un
 * elenco vuoto: serve a chi deve distinguere «nessuna traccia» da «non sono riuscito a leggerle».
 * @returns le tracce sincronizzate, oppure `null` se la lettura delle chiavi fallisce
 */
export async function getSynchronizedUgcTracksOrNull(): Promise<WmFeature<LineString>[] | null> {
  const keys = await handleAsync(synchronizedUgcTrack.keys(), 'getSynchronizedUgcTracks: Failed');
  return keys ? await Promise.all(keys.map(key => getSynchronizedUgcTrack(key))) : null;
}

export async function getUgcPoi(poiId: string | number | null): Promise<WmFeature<Point> | null> {
  if (!poiId || poiId == null) return null;
  poiId = `${poiId}`;

  const a = await getSynchronizedUgcPoi(poiId);
  const b = await getDeviceUgcPoi(poiId);
  const c = await getLastSynchronizedUgcPoi();
  return a ?? b ?? c;
}

export async function getUgcPois(): Promise<WmFeature<Point>[]> {
  const deviceUgcPois = await getDeviceUgcPois();
  const synchronizedUgcPois = await getSynchronizedUgcPois();
  return [...deviceUgcPois, ...synchronizedUgcPois];
}

export async function getUgcTrack(
  trackId: string | number | null,
): Promise<WmFeature<LineString> | null> {
  if (!trackId || trackId == null) return null;
  trackId = `${trackId}`;

  const a = await getSynchronizedUgcTrack(trackId);
  const b = await getDeviceUgcTrack(trackId);
  const c = await getLastSynchronizedUgcTrack();
  return a ?? b ?? c;
}

export async function getCurrentUgcTrackLocations(): Promise<Location[]> {
  return handleAsync(
    deviceCurrentUgcTrackLocations.getItem<Location[]>('current-ugc-track-locations'),
    'getCurrentUgcTrackLocations: Failed',
  );
}

export async function getUgcTracks(): Promise<WmFeature<LineString>[]> {
  const deviceUgcTracks = await getDeviceUgcTracks();
  const synchronizedUgcTracks = await getSynchronizedUgcTracks();
  return [...deviceUgcTracks, ...synchronizedUgcTracks];
}

async function handleAsync<T>(promise: Promise<T>, errorMsg: string): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    console.error(errorMsg, error);
    return null;
  }
}

export async function initTrack(track: WmFeature<LineString>): Promise<void> {
  const properties = track.properties;

  if (properties.meta_data && properties.metadata.locations) {
    track.properties.locations = properties.metadata.locations;
  }
}

export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export function isBlobUrl(url: string): boolean {
  return url.startsWith('blob:');
}

export async function downloadBlobUrl(blobUrl: string): Promise<ArrayBuffer | null> {
  try {
    const response = await fetch(blobUrl);
    if (!response.ok) {
      console.warn(`downloadBlobUrl: Failed to fetch ${blobUrl}`);
      return null;
    }
    return response.arrayBuffer();
  } catch (e) {
    console.warn(`downloadBlobUrl: Failed to fetch blob URL ${blobUrl}`, e);
    return null;
  }
}

export function extractBlobUrlsFromMedia(media: any[] | undefined): string[] {
  if (!media || !Array.isArray(media)) {
    return [];
  }
  return media
    .map(m => m?.webPath)
    .filter((webPath): webPath is string => {
      return typeof webPath === 'string' && isBlobUrl(webPath);
    });
}

export async function saveDeviceImg(url: string, value: ArrayBuffer | null = null): Promise<void> {
  if (!isBlobUrl(url)) {
    return; // Salva solo blob URL in deviceImg
  }

  if (value == null) {
    value = await downloadBlobUrl(url);
  }

  if (value == null) {
    console.warn(`saveDeviceImg: Failed to download ${url}`);
    return;
  }

  try {
    await deviceImg.setItem(url, value);
  } catch (error) {
    console.error(`saveDeviceImg: Failed to save ${url} to deviceImg`, error);
  }
}

export async function removeDeviceImg(url: string): Promise<void> {
  await handleAsync(deviceImg.removeItem(url), 'removeDeviceImg: Failed');
}

export function removeAuth(): Promise<void> {
  return deviceAuth.removeItem('user');
}

export async function removeDeviceUgcPoi(uuid: string): Promise<void> {
  // Prima recupera il POI per rimuovere le immagini blob URL da deviceImg
  const poi = await getDeviceUgcPoi(uuid);
  if (poi && poi.properties.media) {
    const blobUrls = extractBlobUrlsFromMedia(poi.properties.media);
    await Promise.all(blobUrls.map(url => removeDeviceImg(url)));
  }

  await handleAsync(
    deviceUgcPoi.removeItem(uuid),
    'removeDeviceUgcPoi: Failed to remove device UGC POI',
  );
}

export async function removeDeviceUgcTrack(uuid: string): Promise<void> {
  // Prima recupera il Track per rimuovere le immagini blob URL da deviceImg
  const track = await getDeviceUgcTrack(uuid);
  if (track && track.properties.media) {
    const blobUrls = extractBlobUrlsFromMedia(track.properties.media);
    await Promise.all(blobUrls.map(url => removeDeviceImg(url)));
  }

  await handleAsync(
    deviceUgcTrack.removeItem(uuid),
    'removeDeviceUgcTrack: Failed to remove device UGC track',
  );
}

export async function removeEcTrack(trackId: string): Promise<void> {
  const track = await getEcTrack(trackId);
  if (track) {
    await removeSynchronizedImgsInsideProperties(track.properties);
    const tiles = getTilesByGeometry(track.geometry);
    await removeTiles(tiles, trackId);
  }
  // L'area vettoriale ha per areaId l'id della traccia (oc:9085); se la traccia è raster non c'è
  // nulla da togliere. Un errore dello storage non deve bloccare la cancellazione della traccia.
  try {
    await removeVectorArea(trackId);
  } catch (error) {
    console.error('removeEcTrack: Failed to remove vector area', error);
  }
  await handleAsync(
    synchronizedEctrack.removeItem(trackId),
    'removeEcTrack: Failed to remove track',
  );
}

export async function removeImg(url: string): Promise<void> {
  await handleAsync(synchronizedImg.removeItem(url), 'removeImg: Failed to remove img');
}

export async function removeSynchronizedImgsInsideProperties(
  properties: GeoJsonProperties | undefined | null,
): Promise<void> {
  if (!properties) return;
  const urls = findImgInsideProperties(properties);
  if (urls.length === 0) return;
  await Promise.all(urls.map(url => removeImg(url)));
}

/**
 * Toglie un POI dalla memoria `synchronized`.
 * @param id id del POI sul server
 * @returns true se la rimozione è riuscita, false se è fallita (l'errore viene loggato)
 */
export async function removeSynchronizedUgcPoi(id: number): Promise<boolean> {
  return _removeItem(synchronizedUgcPoi, `${id}`, 'removeSynchronizedUgcPoi: Failed');
}

/**
 * Toglie una traccia dalla memoria `synchronized`.
 * @param id id della traccia sul server
 * @returns true se la rimozione è riuscita, false se è fallita (l'errore viene loggato)
 */
export async function removeSynchronizedUgcTrack(id: number): Promise<boolean> {
  return _removeItem(synchronizedUgcTrack, `${id}`, 'removeSynchronizedUgcTrack: Failed');
}

/**
 * Rimuove una chiave da un'istanza localForage dicendo se ci è riuscito.
 * @param instance l'istanza localForage
 * @param key la chiave da rimuovere
 * @param errorMsg messaggio da loggare in caso di errore
 * @returns true se la rimozione è riuscita
 */
async function _removeItem(instance: LocalForage, key: string, errorMsg: string): Promise<boolean> {
  try {
    await instance.removeItem(key);
    return true;
  } catch (error) {
    console.error(errorMsg, error);
    return false;
  }
}

export async function removeUgcPoi(poi: WmFeature<Point>): Promise<void> {
  if(!poi) return;

  const properties = poi.properties;
  const featureId = properties?.id ?? properties?.uuid;
  const storage = properties?.id ? synchronizedUgcPoi : deviceUgcPoi;
  if(storage === synchronizedUgcPoi) {
    await removeSynchronizedImgsInsideProperties(properties);
  }
  await handleAsync(storage.removeItem(`${featureId}`), 'removeUgcPoi: Failed');
}

export async function removeUgcTrack(track: WmFeature<LineString>): Promise<void> {
  if(!track) return;

  const properties = track.properties;
  const featureId = properties?.id ?? properties?.uuid;
  const storage = properties?.id ? synchronizedUgcTrack : deviceUgcTrack;
  if(storage === synchronizedUgcTrack) {
    await removeSynchronizedImgsInsideProperties(properties);
  }
  await handleAsync(storage.removeItem(`${featureId}`), 'removeUgcTrack: Failed');
}

export async function removeCurrentUgcTrackLocations(): Promise<void> {
  await handleAsync(
    deviceCurrentUgcTrackLocations.removeItem('current-ugc-track-locations'),
    'removeCurrentUgcTrack: Failed',
  );
}

export function saveAuth(user: IUser): void {
  deviceAuth.setItem('user', user);
}

export function saveDeviceUgcTrack(feature: WmFeature<LineString>): void {
  const properties = feature.properties;
  const featureId = properties.id ?? properties.rawData?.uuid;

  deviceUgcTrack.setItem(`${featureId}`, feature);
}

/**
 * Salva la copia offline di una traccia EC, con le immagini e le icone inline.
 * Precondizione: la traccia deve essere già nella versione corrente (passata da
 * `adaptTrackToCurrentVersion` o presa dallo store). La copia viene marcata con
 * `CURRENT_AWS_VERSIONS.tracks` e alla lettura non verrà più normalizzata (oc:8998).
 */
export async function saveEcTrack(
  trackId: string,
  track: WmFeature<LineString>,
  callBackStatusFn = updateStatus,
  totalSize: number = 0,
  icons?: ICONS,
): Promise<number> {
  totalSize += await saveImgInsideTrack(track, callBackStatusFn);
  // La copia è sempre in forma v1: chi la salva passa una traccia già adattata
  const trackCopy: StoredEcTrack = {
    ...track,
    awsVersion: CURRENT_AWS_VERSIONS.tracks,
    ...(icons && Object.keys(icons).length > 0 ? {icons} : {}),
    properties: {
      ...track.properties,
      size: totalSize,
    },
  };
  await handleAsync(
    synchronizedEctrack.setItem(trackId, trackCopy),
    'saveEcTrack: Failed to save track',
  );
  return totalSize;
}

export async function saveImg(url: string, value: ArrayBuffer | null = null): Promise<void> {
  if (isValidUrl(url) === false) return;
  if (value == null) {
    value = await downloadFile(url);
  }
  if (value == null) {
    console.warn(`saveImg: Failed to download ${url}`);
    return;
  }
  synchronizedImg.setItem(url, value);
}

/**
 * Restituisce gli URL delle immagini di una UGC, letti da `properties.media[].webPath`: è il
 * criterio con cui `saveUgcImagesByStorage` le salva, e con cui la riconciliazione delle UGC
 * decide quali cancellare (oc:8741). Va cambiato in un punto solo.
 * @param feature la UGC
 * @returns gli URL, `[]` se la UGC non ha media
 */
export function getUgcMediaUrls(feature: WmFeature<Geometry> | null | undefined): string[] {
  const media = feature?.properties?.media;
  if (!Array.isArray(media)) {
    return [];
  }
  return media.map(m => m?.webPath).filter((url): url is string => typeof url === 'string');
}

async function saveUgcImagesByStorage(
  feature: WmFeature<LineString | Point>,
  isSynchronized: boolean,
): Promise<void> {
  const urls = getUgcMediaUrls(feature);
  if (urls.length === 0) {
    return;
  }

  if (!isSynchronized) {
    const blobUrls = urls.filter(url => isBlobUrl(url));
    if (blobUrls.length === 0) return;
    await Promise.all(blobUrls.map(url => saveDeviceImg(url)));
    return;
  }

  await Promise.all(
    urls.map(async url => {
      if (isBlobUrl(url)) {
        const value = await downloadBlobUrl(url);
        if (value != null) {
          await synchronizedImg.setItem(url, value);
        }
        return;
      }
      if (isValidUrl(url)) {
        await saveImg(url);
      }
    }),
  );
}

export async function saveImgInsideTrack(
  track: WmFeature<LineString>,
  callBackStatusFn = updateStatus,
): Promise<number> {
  const properties = track.properties;
  let totalSize = 0;
  if (properties == null) {
    callBackStatusFn({
      finish: false,
      media: 1,
    });
    return Promise.resolve(totalSize);
  }
  const urls = findImgInsideProperties(properties) || [];
  if (urls.length == 0) {
    callBackStatusFn({
      finish: false,
      media: 1,
    });
    return Promise.resolve(totalSize);
  }
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    const d = await downloadFile(url);
    totalSize += (d && d.byteLength) ?? 0;
    await saveImg(url, d);
    callBackStatusFn({
      finish: false,
      media: (i + 1) / urls.length,
    });
  }
  return Promise.resolve(totalSize);
}

export async function saveUgcPoi(feature: WmFeature<Point>): Promise<void> {
  if (!feature) return;
  const properties = feature.properties;

  const featureId = properties.id ?? properties?.uuid;
  const storage = properties.id ? synchronizedUgcPoi : deviceUgcPoi;
  await handleAsync(storage.setItem(`${featureId}`, feature), 'saveUgcPoi: Failed');
  await saveUgcImagesByStorage(feature, !!properties.id);
}

export async function saveUgcTrack(feature: WmFeature<LineString>): Promise<void> {
  const properties = feature.properties;
  const featureId = properties.id ?? properties.uuid;
  const storage = properties.id ? synchronizedUgcTrack : deviceUgcTrack;
  await handleAsync(storage.setItem(`${featureId}`, feature), 'saveUgcTrack: Failed');
  await saveUgcImagesByStorage(feature, !!properties.id);
}

export async function saveUgc(feature: WmFeature<LineString | Point>): Promise<void> {
  if (!isValidWmFeature(feature)) return;

  if (feature.geometry.type == 'LineString') {
    await saveUgcTrack(feature as WmFeature<LineString>);
  } else {
    await saveUgcPoi(feature as WmFeature<Point>);
  }
}

export async function saveCurrentUgcTrackLocations(trackLocations: Location[]): Promise<void> {
  await handleAsync(
    deviceCurrentUgcTrackLocations.setItem('current-ugc-track-locations', trackLocations),
    'saveCurrentUgcTrackLocations: Failed to save current UGC track locations',
  );
}

export function updateStatus(status: {
  finish: boolean;
  map?: number;
  media?: number;
  data?: number;
}): void {
  // DEBUG: console.log('Status update:', status);
}

export const synchronizedEctrack = localforage.createInstance({
  name: 'synchronized',
  storeName: 'ec-tracks',
});
export const synchronizedImg = localforage.createInstance({
  name: 'synchronized',
  storeName: 'img',
});
export const synchronizedUgcTrack = localforage.createInstance({
  name: 'synchronized',
  storeName: 'ugc-tracks',
});
export const synchronizedUgcPoi = localforage.createInstance({
  name: 'synchronized',
  storeName: 'ugc-pois',
});
export const synchronizedApi = localforage.createInstance({
  name: 'synchronized',
  storeName: 'api',
});
export const deviceUgcTrack = localforage.createInstance({
  name: 'device',
  storeName: 'ugc-tracks',
});
export const deviceUgcPoi = localforage.createInstance({
  name: 'device',
  storeName: 'ugc-pois',
});
export const deviceImg = localforage.createInstance({
  name: 'device',
  storeName: 'img',
});
export const deviceAuth = localforage.createInstance({
  name: 'device',
  storeName: 'auth',
});
export const deviceCurrentUgcTrackLocations = localforage.createInstance({
  name: 'device',
  storeName: 'current-ugc-track-locations',
});
/** Bozze del form del diario, una per contesto e utente (oc:8169, ciclo 2). */
export const deviceDiaryDrafts = localforage.createInstance({
  name: 'device',
  storeName: 'diaryDrafts',
});
/** Cammini dove il telefono è stato vicino, con l'ultima volta (ms), per il pulsante del diario (oc:8169). */
export const deviceActiveRoutes = localforage.createInstance({
  name: 'device',
  storeName: 'activeRoutes',
});
/** Cammini completati già notificati dall'avviso del Passaporto, una chiave per utente (oc:8169, ciclo 2). */
export const deviceCompletedRoutesSeen = localforage.createInstance({
  name: 'device',
  storeName: 'completedRoutesSeen',
});
/** Diari nuovi scritti senza rete, in attesa di invio (oc:8169, ciclo 2). */
export const deviceDiaryOutbox = localforage.createInstance({
  name: 'device',
  storeName: 'diaryOutbox',
});
/** Ultima lista delle esperienze dell'utente (oc:8169), una chiave per utente: solo `mine`. */
export const synchronizedDiaries = localforage.createInstance({
  name: 'synchronized',
  storeName: 'diaries',
});

/**
 * Marcatore in localStorage della copia offline delle esperienze: c'è solo dopo la prima
 * scrittura, così il logout non apre (e non crea) lo store `synchronized/diaries` sugli shard
 * e sui prodotti che le esperienze non le usano.
 */
export const DIARIES_CACHE_MARKER = 'wm-diaries-cache';

/** Segna che esiste una copia offline delle esperienze (prima di scriverla). */
export function markDiariesCache(): void {
  try {
    localStorage.setItem(DIARIES_CACHE_MARKER, '1');
  } catch {
    // localStorage non disponibile: al logout la copia non si svuota, ma è per utente
  }
}

/**
 * Indica se esiste una copia offline delle esperienze.
 *
 * @returns `true` se il marcatore è presente.
 */
function hasDiariesCache(): boolean {
  try {
    return localStorage.getItem(DIARIES_CACHE_MARKER) === '1';
  } catch {
    return false;
  }
}

/**
 * Svuota la copia offline delle esperienze (al logout e al cambio d'utente). Senza marcatore
 * esce subito, senza toccare localForage.
 */
export async function clearDiariesCache(): Promise<void> {
  if (!hasDiariesCache()) return;
  await synchronizedDiaries.clear();
  try {
    localStorage.removeItem(DIARIES_CACHE_MARKER);
  } catch {
    // ignorato: il marcatore rimasto costa solo una pulizia in più al prossimo logout
  }
}
