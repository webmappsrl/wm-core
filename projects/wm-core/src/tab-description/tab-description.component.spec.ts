import {CommonModule} from '@angular/common';
import {ChangeDetectorRef, CUSTOM_ELEMENTS_SCHEMA, Pipe, PipeTransform} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {getLineBottoms} from './description-clamp.utils';
import {WmTabDescriptionComponent} from './tab-description.component';

/** Dizionario della pipe finta: il test lo modifica per simulare un cambio di lingua. */
let dictionary: Record<string, string> = {};

@Pipe({standalone: false, name: 'wmtrans', pure: false})
class FakeWmTransPipe implements PipeTransform {
  transform(value: unknown): string {
    if (value && typeof value === 'object') {
      return (value as Record<string, string>).it ?? '';
    }
    if (typeof value !== 'string') {
      return '';
    }
    return dictionary[value] ?? value;
  }
}

/** `n` righe separate da `<br>`, ciascuna corta abbastanza da stare in 200px. */
const lines = (n: number): string =>
  Array.from({length: n}, (_, i) => `riga ${i + 1}`).join('<br>');
/** Paragrafo che a 200px va su molte righe e a 2000px su poche. */
const LONG_TEXT = 'parola '.repeat(40).trim();

describe('WmTabDescriptionComponent', () => {
  let fixture: ComponentFixture<WmTabDescriptionComponent>;
  let host: HTMLElement;

  const nextFrames = (): Promise<void> =>
    new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

  /** Rende di nuovo la vista OnPush (necessario per la pipe impura) e attende la misura. */
  const settle = async (): Promise<void> => {
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();
    await nextFrames();
    fixture.detectChanges();
  };

  const setDescription = async (value: unknown): Promise<void> => {
    fixture.componentRef.setInput('description', value);
    await settle();
  };

  const descriptionEl = (): HTMLElement =>
    fixture.nativeElement.querySelector('.webmapp-pageroute-tabdescription-description');
  const button = (): HTMLButtonElement | null =>
    fixture.nativeElement.querySelector('.wm-expand-button');

  beforeEach(async () => {
    TestBed.resetTestingModule();
    dictionary = {};
    host = document.createElement('wm-tab-description');
    host.style.cssText = 'display: block; width: 200px; font: 16px/20px Arial';
    document.body.appendChild(host);
    await TestBed.configureTestingModule({
      declarations: [WmTabDescriptionComponent, FakeWmTransPipe],
      imports: [CommonModule],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();
    fixture = TestBed.createComponent(WmTabDescriptionComponent);
    host.appendChild(fixture.nativeElement);
  });

  afterEach(() => {
    fixture.destroy();
    host.remove();
    TestBed.resetTestingModule();
  });

  it('testo lungo: 5 righe e bottone', async () => {
    await setDescription(lines(9));
    const el = descriptionEl();
    expect(getComputedStyle(el).webkitLineClamp).toBe('5');
    expect(button()).not.toBeNull();
    expect(el.clientHeight).toBe(10 + 100);
  });

  it('testo corto: niente bottone', async () => {
    await setDescription(lines(2));
    expect(descriptionEl()).not.toBeNull();
    expect(button()).toBeNull();
  });

  it('line-height normal: bottone sul testo lungo', async () => {
    host.style.font = '16px Arial';
    await setDescription(lines(9));
    expect(getComputedStyle(descriptionEl()).lineHeight).toBe('normal');
    expect(button()).not.toBeNull();
  });

  it("--wm-description-max-lines: 3 sull'host", async () => {
    host.style.setProperty('--wm-description-max-lines', '3');
    await setDescription(lines(9));
    const el = descriptionEl();
    expect(getComputedStyle(el).webkitLineClamp).toBe('3');
    expect(el.clientHeight).toBe(10 + 60);
    expect(button()).not.toBeNull();
  });

  it('--wm-description-max-height: 70px', async () => {
    host.style.setProperty('--wm-description-max-height', '70px');
    await setDescription(lines(9));
    const el = descriptionEl();
    expect(getComputedStyle(el).webkitLineClamp).toBe('3');
    const bottoms = getLineBottoms(el);
    expect(Math.abs(el.clientHeight - 10 - bottoms[2])).toBeLessThanOrEqual(1);
    expect(button()).not.toBeNull();
  });

  it('HTML a più blocchi', async () => {
    const block = '<p><strong>A</strong>: b<br>c</p>';
    await setDescription(block.repeat(5));
    const el = descriptionEl();
    expect(button()).not.toBeNull();
    expect(getComputedStyle(el).webkitLineClamp).toBe('5');
    const height = el.clientHeight - 10;
    const bottoms = getLineBottoms(el);
    expect(bottoms.length).toBeGreaterThan(5);
    // il clamp conta le righe attraverso i blocchi: se ne vedono 5, non 5 per paragrafo
    expect(bottoms.filter(bottom => bottom <= height + 1).length)
      .withContext(`altezza ${height}, fondi ${bottoms.join(',')}`)
      .toBe(5);
    // il box finisce sul fondo di una riga, mai a metà
    expect(bottoms.some(bottom => Math.abs(bottom - height) <= 1))
      .withContext(`altezza ${height}, fondi ${bottoms.join(',')}`)
      .toBeTrue();
  });

  it('ricalcola dopo il cambio di lingua', async () => {
    dictionary.desc = lines(2);
    await setDescription('desc');
    expect(button()).toBeNull();
    dictionary.desc = lines(9);
    await settle();
    expect(button()).not.toBeNull();
  });

  it('ricalcola dopo il cambio di testo con box della stessa altezza', async () => {
    dictionary.desc = lines(9);
    await setDescription('desc');
    expect(button()).not.toBeNull();
    dictionary.desc = lines(6);
    await settle();
    expect(button()).not.toBeNull();
    dictionary.desc = lines(9);
    await settle();
    dictionary.desc = lines(5);
    await settle();
    expect(descriptionEl().clientHeight).toBe(10 + 100);
    expect(button()).toBeNull();
  });

  it('ricalcola al resize', async () => {
    await setDescription(LONG_TEXT);
    expect(button()).not.toBeNull();
    host.style.width = '2000px';
    fixture.detectChanges();
    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    fixture.detectChanges();
    expect(button()).toBeNull();
  });

  it('cambio descrizione resetta lo stato', async () => {
    await setDescription(lines(9));
    button().click();
    fixture.detectChanges();
    expect(button().getAttribute('aria-expanded')).toBe('true');
    await setDescription(lines(8));
    expect(button()).not.toBeNull();
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(descriptionEl().classList).toContain('wm-description-clamped');
  });

  it('cambio descrizione ricalcola il bottone', async () => {
    await setDescription(lines(9));
    expect(button()).not.toBeNull();
    await setDescription(lines(2));
    expect(button()).withContext('testo corto: il bottone sparisce').toBeNull();
    expect(descriptionEl().clientHeight).toBe(10 + 40);
    await setDescription(lines(9));
    expect(button()).withContext('testo lungo: il bottone torna').not.toBeNull();
    expect(descriptionEl().clientHeight).toBe(10 + 100);
  });

  it('stessa descrizione reimpostata dopo averla aperta: di nuovo chiusa e col bottone', async () => {
    // oggetti diversi con lo stesso testo: `setInput` con lo stesso valore non richiama il setter,
    // ma un nuovo dizionario delle traduzioni sì, e l'HTML renderizzato non cambia
    await setDescription({it: lines(9)});
    button().click();
    fixture.detectChanges();
    await setDescription({it: lines(9)});
    expect(button()).not.toBeNull();
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(descriptionEl().clientHeight).toBe(10 + 100);
  });

  // Invio e Spazio su un `<button>` nativo generano il `click` nel browser, ma un `KeyboardEvent`
  // sintetico non lo fa: qui si prova che il bottone è nativo, prende il focus e lo stato è
  // esposto con `aria-expanded`.
  it('bottone raggiungibile da tastiera', async () => {
    await setDescription(lines(9));
    const toggle = button();
    expect(toggle.tagName).toBe('BUTTON');
    expect(toggle.getAttribute('type')).toBe('button');
    expect(toggle.tabIndex).toBe(0);
    toggle.focus();
    expect(document.activeElement).toBe(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    descriptionEl()
      .getAnimations()
      .forEach(animation => animation.finish());
    fixture.detectChanges();
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(descriptionEl().classList).not.toContain('wm-description-clamped');
  });

  it('immagine caricata dopo la prima misura', async () => {
    // 5 righe esatte a 16px e un'immagine vuota: nessun bottone
    await setDescription(
      Array.from({length: 5}, () => 'parola parola parola').join('<br>') + '<img alt="">',
    );
    expect(button()).toBeNull();
    await settle();
    // il testo va su più righe senza che cambino HTML o box chiuso: lo segnala solo il `load`
    host.style.fontSize = '24px';
    await settle();
    expect(button()).withContext('senza `load` nulla si ricalcola').toBeNull();
    descriptionEl().querySelector('img').dispatchEvent(new Event('load'));
    await settle();
    expect(button()).not.toBeNull();
  });

  it('descrizione assente', async () => {
    await setDescription(null);
    expect(descriptionEl()).toBeNull();
    expect(button()).toBeNull();
  });

  it('ricalcola al caricamento dei font', async () => {
    // 5 righe esatte a 16px, che a 24px vanno a capo: il box chiuso resta alto 5 righe
    await setDescription(Array.from({length: 5}, () => 'parola parola parola').join('<br>'));
    expect(button()).toBeNull();
    expect(descriptionEl().clientHeight).toBe(10 + 100);
    // la prima notifica del ResizeObserver (arriva sempre dopo `observe()`) deve essersi esaurita
    await settle();
    // stessa larghezza e stessa line-height: il box chiuso non cambia, il testo va su più righe
    host.style.fontSize = '24px';
    await settle();
    expect(button()).withContext('senza evento dei font nulla si ricalcola').toBeNull();
    document.fonts.dispatchEvent(new Event('loadingdone'));
    await settle();
    expect(button()).not.toBeNull();
  });

  /** Porta a termine le animazioni della descrizione e attende i loro `finished`. */
  const finishAnimations = async (): Promise<void> => {
    const animations = descriptionEl().getAnimations();
    animations.forEach(animation => animation.finish());
    await Promise.all(animations.map(animation => animation.finished));
    fixture.detectChanges();
  };

  it('apre con animazione', async () => {
    await setDescription(lines(9));
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    expect(el.getAnimations().length).toBe(1);
    const timing = el.getAnimations()[0].effect.getTiming();
    expect(timing.duration).toBe(300);
    expect(timing.easing).toBe('ease-out');
    // inline e non nei keyframe: WebKit può ignorare le proprietà discrete in un'animazione
    expect(el.style.overflow).toBe('hidden');
    await finishAnimations();
    expect(el.style.overflow).toBe('');
    expect(el.clientHeight).toBe(el.scrollHeight);
    expect(button().getAttribute('aria-expanded')).toBe('true');
  });

  it('chiude con animazione', async () => {
    await setDescription(lines(9));
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    await finishAnimations();
    const openHeight = el.clientHeight;
    button().click();
    fixture.detectChanges();
    const animations = el.getAnimations();
    expect(animations.length).toBe(1);
    const timing = animations[0].effect.getTiming();
    expect(timing.duration).toBe(250);
    expect(timing.easing).toBe('ease-in');
    expect(el.style.overflow).toBe('hidden');
    animations[0].currentTime = 125;
    fixture.detectChanges();
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(el.clientHeight).toBeLessThan(openHeight);
    expect(el.clientHeight).toBeGreaterThan(10 + 100);
    await finishAnimations();
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(getComputedStyle(el).webkitLineClamp).toBe('5');
    expect(el.clientHeight).toBe(10 + 100);
  });

  it('reduced motion', async () => {
    spyOn(window, 'matchMedia').and.returnValue({matches: true} as MediaQueryList);
    await setDescription(lines(9));
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    expect(el.getAnimations().length).toBe(0);
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(el.classList).not.toContain('wm-description-clamped');
    button().click();
    fixture.detectChanges();
    expect(el.getAnimations().length).toBe(0);
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(el.classList).toContain('wm-description-clamped');
  });

  it('la chiusura non ricrea il bottone e il focus resta sul bottone', async () => {
    await setDescription(lines(9));
    button().click();
    fixture.detectChanges();
    await finishAnimations();
    const toggle = button();
    toggle.focus();
    const values: boolean[] = [];
    const subscription = fixture.componentInstance.showExpandButton$.subscribe(value =>
      values.push(value),
    );
    toggle.click();
    // la fine dell'animazione senza `detectChanges` del test: con `runCoalescing` la change
    // detection arriva dopo il frame, e la misura non deve girare prima
    const animations = descriptionEl().getAnimations();
    animations.forEach(animation => animation.finish());
    await Promise.all(animations.map(animation => animation.finished));
    await nextFrames();
    fixture.detectChanges();
    await nextFrames();
    subscription.unsubscribe();
    expect(values).toEqual([true]);
    expect(button()).toBe(toggle);
    expect(document.activeElement).toBe(toggle);
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });

  it('la chiusura senza animazione non ricrea il bottone', async () => {
    spyOn(window, 'matchMedia').and.returnValue({matches: true} as MediaQueryList);
    await setDescription(lines(9));
    button().click();
    fixture.detectChanges();
    const toggle = button();
    const values: boolean[] = [];
    const subscription = fixture.componentInstance.showExpandButton$.subscribe(value =>
      values.push(value),
    );
    toggle.click();
    await nextFrames();
    fixture.detectChanges();
    await nextFrames();
    subscription.unsubscribe();
    expect(values).toEqual([true]);
    expect(button()).toBe(toggle);
  });

  it("chiusura dopo un resize a descrizione aperta: l'animazione finisce sull'altezza nuova", async () => {
    await setDescription(LONG_TEXT);
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    await finishAnimations();
    // da aperta il testo passa da molte righe a una: chiusa, la descrizione è alta una riga
    host.style.width = '2000px';
    await settle();
    button().click();
    fixture.detectChanges();
    const keyframes = el.getAnimations()[0].effect as KeyframeEffect;
    const target = keyframes.getKeyframes()[1].height;
    expect(target).toBe(`${10 + 20}px`);
    await finishAnimations();
    expect(el.clientHeight).toBe(10 + 20);
    expect(el.classList).toContain('wm-description-clamped');
  });

  // WebKit, a differenza di Chromium, riporta lo scroll del contenitore entro i limiti a ogni
  // layout forzato: accorciare il box anche solo per una misura fa saltare lo scroll prima
  // dell'animazione. La misura dell'altezza da chiusa non deve toccare classe né altezza del box.
  it('la chiusura misura senza applicare il clamp al box aperto', async () => {
    await setDescription(lines(9));
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    await finishAnimations();
    const observer = new MutationObserver(() => undefined);
    observer.observe(el, {attributes: true, attributeFilter: ['class']});
    const heights: number[] = [];
    const original = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight');
    Object.defineProperty(el, 'clientHeight', {
      configurable: true,
      get(): number {
        const value = original.get.call(this);
        heights.push(value);
        return value;
      },
    });
    const openHeight = original.get.call(el);
    button().click();
    const records = observer.takeRecords();
    observer.disconnect();
    delete (el as unknown as Record<string, unknown>).clientHeight;
    expect(records.length).withContext('classe del box toccata durante la misura').toBe(0);
    expect(heights.every(height => height === openHeight))
      .withContext(`altezze lette: ${heights.join(',')}`)
      .toBeTrue();
    const keyframes = el.getAnimations()[0].effect as KeyframeEffect;
    expect(keyframes.getKeyframes()[1].height).toBe(`${10 + 100}px`);
    await finishAnimations();
    expect(el.clientHeight).toBe(10 + 100);
  });

  it("doppio clic durante l'animazione", async () => {
    await setDescription(lines(9));
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    const opening = el.getAnimations()[0];
    opening.currentTime = 100;
    button().click();
    fixture.detectChanges();
    expect(opening.playState).toBe('idle');
    expect(el.getAnimations().length).withContext('parte la chiusura').toBe(1);
    await finishAnimations();
    expect(el.getAnimations().length).toBe(0);
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(el.classList).toContain('wm-description-clamped');
    expect(el.style.height).toBe('');
    expect(el.style.overflow).toBe('');
  });

  it('clic durante la chiusura riapre', async () => {
    await setDescription(lines(9));
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    await finishAnimations();
    button().click();
    fixture.detectChanges();
    const closing = el.getAnimations()[0];
    closing.currentTime = 100;
    button().click();
    fixture.detectChanges();
    expect(closing.playState).toBe('idle');
    expect(el.getAnimations().length).toBe(1);
    expect(el.getAnimations()[0].effect.getTiming().duration).toBe(300);
    await finishAnimations();
    expect(el.getAnimations().length).toBe(0);
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(el.classList).not.toContain('wm-description-clamped');
    expect(el.clientHeight).toBe(el.scrollHeight);
  });

  it('paragrafi con margini: nessun salto a fine apertura', async () => {
    await setDescription(`<p style="margin:16px 0">${LONG_TEXT}</p>`.repeat(3));
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    const opening = el.getAnimations()[0];
    opening.currentTime = 299.9;
    const animatedHeight = el.getBoundingClientRect().height;
    const animatedButtonTop = button().getBoundingClientRect().top;
    await finishAnimations();
    const restingHeight = el.getBoundingClientRect().height;
    expect(Math.abs(restingHeight - el.scrollHeight)).toBeLessThanOrEqual(1);
    expect(Math.abs(animatedHeight - restingHeight)).toBeLessThanOrEqual(1);
    expect(Math.abs(animatedButtonTop - button().getBoundingClientRect().top))
      .withContext('il bottone non deve saltare a fine animazione')
      .toBeLessThanOrEqual(1);
  });

  it("cambio descrizione durante l'animazione", async () => {
    await setDescription(lines(9));
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    const opening = el.getAnimations()[0];
    expect(opening).toBeDefined();
    await setDescription(lines(8));
    expect(opening.playState).toBe('idle');
    expect(el.getAnimations().length).toBe(0);
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(el.classList).toContain('wm-description-clamped');
  });

  it("ngOnDestroy annulla l'animazione", async () => {
    await setDescription(lines(9));
    const el = descriptionEl();
    button().click();
    fixture.detectChanges();
    const opening = el.getAnimations()[0];
    expect(opening).toBeDefined();
    fixture.destroy();
    expect(opening.playState).toBe('idle');
    await nextFrames();
  });

  it("ngOnDestroy disconnette l'observer", async () => {
    const disconnect = spyOn(ResizeObserver.prototype, 'disconnect').and.callThrough();
    const disconnectMutations = spyOn(MutationObserver.prototype, 'disconnect').and.callThrough();
    const removeListener = spyOn(document.fonts, 'removeEventListener').and.callThrough();
    await setDescription(lines(9));
    disconnect.calls.reset();
    disconnectMutations.calls.reset();
    fixture.destroy();
    expect(disconnect).toHaveBeenCalled();
    expect(disconnectMutations).toHaveBeenCalled();
    expect(removeListener).toHaveBeenCalledWith('loadingdone', jasmine.any(Function));
  });
});
