import {ILAYER} from '@wm-core/types/config';
import {Bucket} from '@wm-types/elastic';
import {LayerFeaturesCount, WmFeature} from '@wm-types/feature';
import {Feature, Geometry, LineString, Point} from 'geojson';

export const filterFeatures = (
  features: WmFeature<Point | LineString>[],
  filters: string[],
): WmFeature<Point | LineString>[] => {
  if (filters == null || filters.length === 0 || features == null) {
    return features;
  }
  try {
    const filteredFeatures = features.filter(feature => {
      const taxonomyIdentifiers = feature?.properties?.taxonomyIdentifiers || [];
      return isArrayContained(filters, taxonomyIdentifiers);
    });
    return filteredFeatures;
  } catch (e) {
    return features;
  }
};
export const isArrayContained = (needle: any[], haystack: any[]): boolean => {
  if (needle.length > haystack.length) return false;
  return needle.every(element => haystack.includes(element));
};
export const buildStats = (
  features: Feature<
    Geometry,
    {
      [name: string]: {[identifier: string]: any};
    }
  >[],
) => {
  if (features == null) return {};
  const stats: {[identifier: string]: any} = {};
  features.forEach(feature => {
    // @ts-ignore
    const taxonomyIdentifiers = feature?.properties?.taxonomyIdentifiers || [];
    taxonomyIdentifiers.forEach((taxonomyIdentifier: any) => {
      // @ts-ignore
      stats[taxonomyIdentifier] =
        stats[taxonomyIdentifier] != null ? stats[taxonomyIdentifier] + 1 : 1;
    });
  });
  return stats;
};
/**
 * Aggiunge `poi_type_<identifier>` a `taxonomyIdentifiers` dei POI che ne sono privi, ricavandolo
 * da `taxonomy.poi_type.identifier`. I `related_pois` di una track non portano
 * `taxonomyIdentifiers`, che i POI globali ricevono altrove. È la stessa regola che esiste in
 * `map-core` (che non può importare da qui). Non modifica i POI in ingresso: copia solo dove serve.
 */
export const withPoiTypeIdentifiers = (pois: WmFeature<Point>[]): WmFeature<Point>[] => {
  if (pois == null) return pois;
  return pois.map(poi => {
    const existing = poi?.properties?.taxonomyIdentifiers;
    if (existing != null && existing.length > 0) return poi;
    const identifier = (poi?.properties as any)?.taxonomy?.poi_type?.identifier;
    if (identifier == null) return poi;
    return {
      ...poi,
      properties: {...poi.properties, taxonomyIdentifiers: [`poi_type_${identifier}`]},
    } as WmFeature<Point>;
  });
};
/**
 * Applica ai POI di una track le tipologie selezionate e il testo digitato.
 * Lo stage "where" (filterTaxonomies) non si applica ai POI della track.
 */
export const filterTrackPois = (
  pois: WmFeature<Point>[],
  filters: string[],
  inputTyped: string,
): WmFeature<Point>[] =>
  filterFeaturesByInputTyped(
    filterFeatures(withPoiTypeIdentifiers(pois ?? []), filters),
    inputTyped,
  ) as WmFeature<Point>[];
export const filterFeaturesByInputTyped = (
  features: WmFeature<Point | LineString>[],
  inputTyped: string,
): WmFeature<Point | LineString>[] => {
  if (inputTyped == null || inputTyped == '' || features == null) {
    return features;
  }
  const filteredFeaturesByInputTyped = features.filter(feature => {
    const p = feature?.properties;
    const searchable = `${JSON.stringify(p?.name ?? '')}${p?.searchable ?? ''}`;
    return searchable.toLowerCase().indexOf(inputTyped.toLocaleLowerCase()) >= 0;
  });
  return filteredFeaturesByInputTyped;
};

export const hasLayerIdData = (features: WmFeature<Point | LineString>[]): boolean => {
  if (!features?.length) return false;
  return features.some(
    f => Array.isArray(f?.properties?.layers) && f.properties.layers.length > 0,
  );
};

export const filterFeaturesByLayerId = (
  features: WmFeature<Point | LineString>[],
  layerId: number,
): WmFeature<Point | LineString>[] => {
  if (isNaN(layerId)) {
    console.warn('[filterFeaturesByLayerId] layerId is NaN — skipping layer ID filter');
    return features;
  }
  return features.filter(f => {
    const layers: number[] = f?.properties?.layers ?? [];
    return layers.includes(layerId);
  });
};

export const calculateLayerFeaturesCount = (
  layers: ILAYER[],
  pois: WmFeature<Point>[],
  aggregationBucketsLayers: Bucket[],
) => {
  const layerFeaturesCount: LayerFeaturesCount = {};
  const useLayerIds = hasLayerIdData(pois);

  if (layers?.length > 0 && (pois?.length > 0 || aggregationBucketsLayers?.length > 0)) {
    layers.forEach(layer => {
      const layerId = layer.id;
      layerFeaturesCount[layerId] = {pois: 0, tracks: 0};

      let poisForLayer: WmFeature<Point>[];

      const layerTaxonomies = layer.taxonomy_themes;
      const taxonomyFilter = (p: WmFeature<Point>) => {
        const poiTaxonomies = p.properties?.taxonomy?.theme ?? [];
        return layerTaxonomies?.some(taxonomy => poiTaxonomies.includes(taxonomy?.id)) ?? false;
      };

      if (useLayerIds) {
        const numericId = +layerId;
        if (!layerId || isNaN(numericId)) {
          console.warn(`[calculateLayerFeaturesCount] layer.id "${layerId}" is not numeric — falling back to taxonomy`);
          poisForLayer = pois.filter(taxonomyFilter);
        } else {
          poisForLayer = pois.filter(poi => {
            const poiLayers: number[] = poi.properties?.layers ?? [];
            return poiLayers.includes(numericId);
          });
        }
      } else {
        poisForLayer = pois.filter(taxonomyFilter);
      }

      layerFeaturesCount[layerId].pois = poisForLayer.length;

      const layerBucket = aggregationBucketsLayers.find(bucket => bucket.key == layerId);
      if (layerBucket) {
        layerFeaturesCount[layerId].tracks = layerBucket.doc_count;
      }
    });
  }

  return layerFeaturesCount;
};

/**
 * Confronto per contenuto degli id delle tracce: vero se entrambi null, oppure se hanno la stessa
 * lunghezza e gli stessi id nello stesso ordine.
 */
export const sameTrackIds = (a: number[] | null, b: number[] | null): boolean => {
  if (a == null || b == null) return a == null && b == null;
  return a.length === b.length && a.every((id, index) => id === b[index]);
};

/**
 * Normalizza il testo della ricerca: vuoto, solo spazi, null e undefined diventano tutti `null`,
 * mentre un testo non vuoto resta identico (spazi compresi), perché è quello che mappa e POI
 * confrontano. Si sceglie `null` e non `''` perché `wmMapPois` mostra tutti i POI solo quando il
 * testo non è `''` (`_updatePois` in pois.directive.ts), e il valore iniziale dello store è `null`.
 * Serve a evitare il doppio ricaricamento delle tracce quando si cancella la ricerca: la X
 * dispatcha `''` e, dopo l'aggiornamento dell'URL, `undefined`, che per Angular è un cambio
 * (oc:9196).
 */
export const normalizeInputTyped = (value: string | null | undefined): string | null =>
  (value ?? '').trim() === '' ? null : value;
