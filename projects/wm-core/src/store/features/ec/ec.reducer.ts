import {WmFeature} from '@wm-types/feature';
import {Point} from 'geojson';
import {createReducer, on} from '@ngrx/store';
import {
  loadEcPoisSuccess,
  loadEcPoisFailure,
  ecTracksFailure,
  ecTracksSuccess,
  ecTracksInitAggregationsSuccess,
  loadCurrentEcTrackSuccess,
  loadCurrentEcTrackFailure,
  ecTracks,
  currentEcRelatedPoiId,
  currentEcPoiId,
  currentEcImageGalleryIndex,
} from '@wm-core/store/features/ec/ec.actions';

import {Hit} from '@wm-types/elastic';
import {LineString} from 'geojson';
import {Aggregations} from '@wm-types/elastic';

export const searchKey = 'search';
export interface Ec {
  ecPoiFeatures?: WmFeature<Point>[];
  hits?: Hit[];
  ecTracksLoading: boolean;
  /** L'ultima query delle tracce è fallita; torna false alla prossima riuscita (oc:9196). */
  ecTracksFailed: boolean;
  /** Almeno una query delle tracce è riuscita; non torna mai false (oc:9196). */
  ecTracksLoaded: boolean;
  /** Il caricamento dei POI è finito, con successo o con errore (oc:8933). */
  ecPoisLoaded: boolean;
  aggregations?: Aggregations;
  initialAggregations?: Aggregations;
  currentEcTrack?: WmFeature<LineString>;
  currentEcPoiId?: number;
  currentEcPoi?: WmFeature<Point>;
  currentEcRelatedPoiId?: string;
  currentEcImageGalleryIndex?: number;
}
export interface ApiRootState {
  [searchKey]: Ec;
}

const initialConfState: Ec = {
  ecPoiFeatures: [],
  hits: [],
  ecTracksLoading: false,
  ecTracksFailed: false,
  ecTracksLoaded: false,
  ecPoisLoaded: false,
};

export const ecReducer = createReducer(
  initialConfState,
  on(ecTracks, state => {
    return {
      ...state,
      ecTracksLoading: true,
    };
  }),
  on(ecTracksSuccess, (state, {response}) => {
    return {
      ...state,
      hits: response?.hits ?? [],
      aggregations: response?.aggregations ?? null,
      ecTracksLoading: false,
      ecTracksFailed: false,
      ecTracksLoaded: true,
    };
  }),
  on(ecTracksInitAggregationsSuccess, (state, {response}) => {
    return {
      ...state,
      initialAggregations: response?.aggregations ?? null,
    };
  }),
  on(ecTracksFailure, state => {
    return {
      ...state,
      ecTracksLoading: false,
      ecTracksFailed: true,
    };
  }),
  on(loadEcPoisSuccess, (state, {featureCollection}) => {
    const ecPoiFeatures = featureCollection.features as WmFeature<Point>[];
    const newState: Ec = {
      ...state,
      ecPoiFeatures,
      ecPoisLoaded: true,
    };
    return newState;
  }),
  on(loadEcPoisFailure, state => ({...state, ecPoisLoaded: true})),
  on(loadCurrentEcTrackSuccess, (state, {ecTrack}) => {
    const newState: Ec = {
      ...state,
      currentEcTrack: ecTrack,
    };
    return newState;
  }),
  on(loadCurrentEcTrackFailure, state => {
    const newState: Ec = {
      ...state,
      currentEcTrack: null,
    };
    return newState;
  }),
  on(currentEcRelatedPoiId, (state, {currentRelatedPoiId}) => {
    const newState: Ec = {
      ...state,
      currentEcRelatedPoiId: currentRelatedPoiId,
    };
    return newState;
  }),
  on(currentEcPoiId, (state, {currentEcPoiId}) => {
    const newState: Ec = {
      ...state,
      currentEcPoiId: +currentEcPoiId,
    };
    return newState;
  }),
  on(currentEcImageGalleryIndex, (state, {currentEcImageGalleryIndex}) => {
    const newState: Ec = {
      ...state,
      currentEcImageGalleryIndex: currentEcImageGalleryIndex,
    };
    return newState;
  }),
  on(currentEcImageGalleryIndex, (state, {currentEcImageGalleryIndex}) => {
    const newState: Ec = {
      ...state,
      currentEcImageGalleryIndex: currentEcImageGalleryIndex,
    };
    return newState;
  }),
);
