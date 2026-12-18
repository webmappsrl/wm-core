import {mapTrackIds, poisStats, trackPanelPois} from './ec.selector';
import {poisFiltersPanelCount} from '../features.selector';

const poi = (id: number, type: string) => ({
  type: 'Feature',
  geometry: {type: 'Point', coordinates: [0, 0]},
  properties: {id, name: {it: `poi ${id}`}, taxonomy: {poi_type: {identifier: type}}},
});
const track: any = {properties: {id: 1}};
const related: any[] = [poi(1, 'accomodation'), poi(2, 'accomodation'), poi(3, 'catering')];
const global = {poi_type_hotel: 9};
const ids = (pois: any[]) => pois.map(p => p.properties.id);

describe('trackPanelPois', () => {
  it('senza track restituisce null', () => {
    expect(trackPanelPois.projector(null, related, [], '')).toBeNull();
  });

  it('con una track aperta restituisce i POI della track', () => {
    expect(ids(trackPanelPois.projector(track, related, [], ''))).toEqual([1, 2, 3]);
  });

  it('con una track aperta senza related_pois restituisce una lista vuota', () => {
    expect(trackPanelPois.projector(track, null, [], '')).toEqual([]);
  });

  it('applica le tipologie selezionate', () => {
    const res = trackPanelPois.projector(track, related, ['poi_type_catering'], '');
    expect(ids(res)).toEqual([3]);
  });
});

describe('poisStats', () => {
  it('con una track aperta conta i POI della track', () => {
    const trackPois = trackPanelPois.projector(track, related, [], '');
    const res = poisStats.projector(global, trackPois);
    expect(res).toEqual({poi_type_accomodation: 2, poi_type_catering: 1});
  });

  it('con una track aperta senza POI la sezione è vuota', () => {
    expect(poisStats.projector(global, [])).toEqual({});
  });

  it('con una track aperta applica le tipologie selezionate', () => {
    const trackPois = trackPanelPois.projector(track, related, ['poi_type_catering'], '');
    expect(poisStats.projector(global, trackPois)).toEqual({poi_type_catering: 1});
  });

  it('senza track restituisce le statistiche globali di oggi', () => {
    expect(poisStats.projector(global, null)).toBe(global);
  });
});

describe('poisFiltersPanelCount', () => {
  it('con una track aperta conta i POI della track filtrati', () => {
    const trackPois = trackPanelPois.projector(track, related, ['poi_type_accomodation'], '');
    expect(poisFiltersPanelCount.projector(trackPois, 7, 5, false)).toBe(2);
  });

  it('con una track aperta senza POI conta zero', () => {
    expect(poisFiltersPanelCount.projector([], 7, 5, false)).toBe(0);
  });

  it('senza track restituisce countEcPois', () => {
    expect(poisFiltersPanelCount.projector(null, 7, 5, false)).toBe(7);
  });

  it('con UGC aperto restituisce countUgcPois', () => {
    expect(poisFiltersPanelCount.projector(related, 7, 5, true)).toBe(5);
  });
});

describe('mapTrackIds (oc:9196)', () => {
  const hiking: any = {taxonomy: 'taxonomyActivities', identifier: 'hiking'};

  it('senza search né filtri restituisce null', () => {
    expect(mapTrackIds.projector('', [], [{id: 1}] as any, false, true)).toBeNull();
  });

  it('una search di soli spazi non è attiva: null', () => {
    expect(mapTrackIds.projector('   ', [], [{id: 1}] as any, false, true)).toBeNull();
  });

  it('con una search attiva restituisce gli id numerici delle hit', () => {
    expect(mapTrackIds.projector('nuoro', [], [{id: 169}, {id: '170'}] as any, false, true)).toEqual([
      169, 170,
    ]);
  });

  it('con soli filtri attivi restituisce gli id delle hit', () => {
    expect(mapTrackIds.projector('', [hiking], [{id: 3}] as any, false, true)).toEqual([3]);
  });

  it('con search attiva e nessuna hit restituisce [] (la mappa nasconde tutto)', () => {
    expect(mapTrackIds.projector('nuoro', [], [], false, true)).toEqual([]);
  });

  it('con la query fallita restituisce null anche se la search è attiva', () => {
    expect(mapTrackIds.projector('nuoro', [], [{id: 169}] as any, true, true)).toBeNull();
  });

  it('scarta le hit con id null o non numerico', () => {
    expect(
      mapTrackIds.projector('nuoro', [], [{id: null}, {id: 'abc'}, {id: 5}] as any, false, true),
    ).toEqual([5]);
  });

  it('prima della prima risposta (hit mai arrivate) restituisce null', () => {
    expect(mapTrackIds.projector('nuoro', [], [], false, false)).toBeNull();
  });

  it('un id vuoto non diventa 0', () => {
    expect(mapTrackIds.projector('nuoro', [], [{id: ''}, {id: 7}] as any, false, true)).toEqual([7]);
  });
});
