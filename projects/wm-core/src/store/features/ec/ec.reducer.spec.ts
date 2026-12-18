import {ecReducer} from './ec.reducer';
import {ecTracksFailure, ecTracksSuccess, loadEcPoisFailure, loadEcPoisSuccess} from './ec.actions';

describe('ecReducer — ecPoisLoaded (oc:8933)', () => {
  const initial = ecReducer(undefined, {type: '@@init'} as any);

  it('stato iniziale → POI non ancora caricati', () => {
    expect(initial.ecPoisLoaded).toBe(false);
  });

  it('loadEcPoisSuccess → POI caricati', () => {
    const state = ecReducer(
      initial,
      loadEcPoisSuccess({featureCollection: {type: 'FeatureCollection', features: []}}),
    );
    expect(state.ecPoisLoaded).toBe(true);
  });

  it('loadEcPoisFailure → caricamento finito anche se fallito', () => {
    expect(ecReducer(initial, loadEcPoisFailure()).ecPoisLoaded).toBe(true);
  });
});

describe('ecReducer — ecTracksFailed (oc:9196)', () => {
  const initial = ecReducer(undefined, {type: '@@init'} as any);

  it('stato iniziale → nessun errore', () => {
    expect(initial.ecTracksFailed).toBe(false);
  });

  it('ecTracksFailure → flag acceso e hit precedenti conservate', () => {
    const hits = [{id: 1}] as any;
    const state = ecReducer({...initial, hits}, ecTracksFailure());
    expect(state.ecTracksFailed).toBe(true);
    expect(state.hits).toBe(hits);
  });

  it('ecTracksSuccess dopo un fallimento → flag spento', () => {
    const failed = ecReducer(initial, ecTracksFailure());
    const state = ecReducer(failed, ecTracksSuccess({response: {hits: [], aggregations: null} as any}));
    expect(state.ecTracksFailed).toBe(false);
  });
});

describe('ecReducer — ecTracksLoaded (oc:9196)', () => {
  const initial = ecReducer(undefined, {type: '@@init'} as any);

  it('stato iniziale → nessuna risposta ancora', () => {
    expect(initial.ecTracksLoaded).toBe(false);
  });

  it('ecTracksSuccess → true', () => {
    const state = ecReducer(initial, ecTracksSuccess({response: {hits: [], aggregations: null} as any}));
    expect(state.ecTracksLoaded).toBe(true);
  });

  it('ecTracksFailure dopo una riuscita → resta true', () => {
    const ok = ecReducer(initial, ecTracksSuccess({response: {hits: [], aggregations: null} as any}));
    expect(ecReducer(ok, ecTracksFailure()).ecTracksLoaded).toBe(true);
  });
});
