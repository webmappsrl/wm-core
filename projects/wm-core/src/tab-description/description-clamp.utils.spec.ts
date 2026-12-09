import {
  computeClampLines,
  DEFAULT_MAX_LINES,
  getLineBottoms,
  readClampConfig,
} from './description-clamp.utils';

describe('description-clamp.utils', () => {
  let element: HTMLElement;

  beforeEach(() => {
    element = document.createElement('div');
    element.style.cssText = 'width: 200px; font: 16px/20px Arial; padding-top: 10px';
    document.body.appendChild(element);
  });

  afterEach(() => {
    element.remove();
  });

  it('readClampConfig senza variabili', () => {
    expect(readClampConfig(element)).toEqual({maxLines: DEFAULT_MAX_LINES, maxHeight: null});
    expect(DEFAULT_MAX_LINES).toBe(5);
  });

  it('readClampConfig con variabili', () => {
    element.style.setProperty('--wm-description-max-lines', '3');
    element.style.setProperty('--wm-description-max-height', '70px');
    expect(readClampConfig(element)).toEqual({maxLines: 3, maxHeight: 70});
  });

  it('readClampConfig con valori non validi', () => {
    element.style.setProperty('--wm-description-max-lines', 'abc');
    element.style.setProperty('--wm-description-max-height', '-2');
    expect(readClampConfig(element)).toEqual({maxLines: DEFAULT_MAX_LINES, maxHeight: null});
    element.style.setProperty('--wm-description-max-lines', '-2');
    element.style.setProperty('--wm-description-max-height', 'abc');
    expect(readClampConfig(element)).toEqual({maxLines: DEFAULT_MAX_LINES, maxHeight: null});
  });

  it('getLineBottoms su 3 righe', () => {
    element.innerHTML = 'riga uno<br>riga due<br>riga tre';
    const bottoms = getLineBottoms(element);
    expect(bottoms.length).toBe(3);
    [20, 40, 60].forEach((expected, i) =>
      expect(Math.abs(bottoms[i] - expected)).toBeLessThanOrEqual(1),
    );
  });

  it('computeClampLines per altezza', () => {
    element.innerHTML = 'riga uno<br>riga due<br>riga tre<br>riga quattro';
    expect(computeClampLines(element, {maxLines: 5, maxHeight: 70})).toBe(3);
  });

  it('computeClampLines senza altezza restituisce maxLines', () => {
    element.innerHTML = 'riga uno<br>riga due';
    expect(computeClampLines(element, {maxLines: 4, maxHeight: null})).toBe(4);
  });

  it('conta le righe con i margini fra paragrafi', () => {
    element.innerHTML =
      '<p style="margin:0 0 15px">uno<br>due</p><p style="margin:0 0 15px">tre<br>quattro<br>cinque</p>';
    // fondi attesi: 20, 40, 75, 95, 115
    const bottoms = getLineBottoms(element);
    expect(bottoms.length).toBe(5);
    expect(Math.abs(bottoms[2] - 75)).toBeLessThanOrEqual(1);
    expect(computeClampLines(element, {maxLines: 5, maxHeight: 80})).toBe(3);
  });

  it('line-height normal', () => {
    element.style.font = '16px Arial';
    element.innerHTML = 'riga uno<br>riga due<br>riga tre';
    const bottoms = getLineBottoms(element);
    expect(computeClampLines(element, {maxLines: 5, maxHeight: bottoms[1]})).toBe(2);
  });

  it('conta una sola riga con font diversi nella stessa riga', () => {
    element.style.width = '400px';
    element.innerHTML =
      '<p style="margin:0">uno <strong style="font-size:24px">grande</strong> <em style="font-family: Courier">corsivo</em> ' +
      '<span style="color:red">rosso</span><sup>2</sup><br>due</p><style>p{color:blue}</style>';
    const bottoms = getLineBottoms(element);
    expect(bottoms.length).toBe(2);
    // la seconda riga sta sotto il fondo della prima: due righe intere in 2 * 20 + margine
    expect(computeClampLines(element, {maxLines: 5, maxHeight: bottoms[1]})).toBe(2);
    expect(computeClampLines(element, {maxLines: 5, maxHeight: bottoms[0]})).toBe(1);
  });

  it('elemento non renderizzato: nessuna riga, minimo 1', () => {
    element.innerHTML = 'uno<br>due';
    element.style.display = 'none';
    expect(getLineBottoms(element)).toEqual([]);
    expect(computeClampLines(element, {maxLines: 5, maxHeight: 70})).toBe(1);
  });

  ['16px', '1.1'].forEach(lineHeight => {
    it(`line-height ${lineHeight} minore dell'area del font: 3 righe restano 3`, () => {
      element.innerHTML = `<p style="margin:0;font:16px/${lineHeight} Arial">uno<br>due<br>tre</p>`;
      expect(getLineBottoms(element).length).toBe(3);
    });
  });
});
