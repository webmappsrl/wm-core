import {OPTIONS} from '@wm-types/config';

import {buildTrackPdfUrl, TrackPdfUrlParams} from './track-pdf-url';

const options = (o: Partial<OPTIONS>): OPTIONS => o as OPTIONS;

const newShard = (overrides: Partial<TrackPdfUrlParams> = {}): TrackPdfUrlParams => ({
  isOldShard: false,
  origin: 'https://forestas.maphub.it',
  options: options({ec_pdf_enabled: true}),
  trackId: 42,
  geohubId: null,
  lang: 'en',
  ...overrides,
});

describe('buildTrackPdfUrl (oc:9094)', () => {
  it('shard vecchio → URL Geohub di oggi', () => {
    expect(
      buildTrackPdfUrl({
        isOldShard: true,
        origin: 'https://geohub.webmapp.it',
        options: options({print_track_enable: true}),
        trackId: 42,
        geohubId: 7,
        lang: 'it',
      }),
    ).toBe('https://geohub.webmapp.it/track/pdf/42/?app_id=7');
  });

  it('shard nuovo → rotta print dello shard', () => {
    expect(buildTrackPdfUrl(newShard())).toBe(
      'https://forestas.maphub.it/print/ec-track/42?lang=en',
    );
  });

  it('origin con barra finale → niente doppia barra', () => {
    expect(buildTrackPdfUrl(newShard({origin: 'http://127.0.0.1:8000/'}))).toBe(
      'http://127.0.0.1:8000/print/ec-track/42?lang=en',
    );
  });

  it('ec_pdf_enabled assente → vale print_track_enable', () => {
    expect(buildTrackPdfUrl(newShard({options: options({print_track_enable: true})}))).toBe(
      'https://forestas.maphub.it/print/ec-track/42?lang=en',
    );
  });

  it('ec_pdf_enabled false vince su print_track_enable true', () => {
    expect(
      buildTrackPdfUrl(
        newShard({options: options({ec_pdf_enabled: false, print_track_enable: true})}),
      ),
    ).toBeNull();
  });

  it('nessun flag → nessun link', () => {
    expect(buildTrackPdfUrl(newShard({options: options({})}))).toBeNull();
  });

  it('options null → nessun link', () => {
    expect(buildTrackPdfUrl(newShard({options: null}))).toBeNull();
  });

  it('id della traccia mancante → nessun link', () => {
    expect(buildTrackPdfUrl(newShard({trackId: undefined}))).toBeNull();
    expect(buildTrackPdfUrl(newShard({trackId: null}))).toBeNull();
  });

  it('lingua vuota su shard nuovo → URL senza lang', () => {
    expect(buildTrackPdfUrl(newShard({lang: null}))).toBe(
      'https://forestas.maphub.it/print/ec-track/42',
    );
  });
});
