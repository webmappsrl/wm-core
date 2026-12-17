import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  NgZone,
  OnDestroy,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import {BehaviorSubject} from 'rxjs';
import {computeClampLines, getLineBottoms, readClampConfig} from './description-clamp.utils';

type TranslationValue = string | Record<string, string | null> | null | undefined;

/** Durata in ms dell'animazione di apertura («mostra altro»). */
const EXPAND_DURATION = 300;
/** Durata in ms dell'animazione di chiusura («mostra meno»). */
const COLLAPSE_DURATION = 250;
/** Classe che tronca la descrizione chiusa (`-webkit-line-clamp`). */
const CLAMPED_CLASS = 'wm-description-clamped';
/**
 * Tolleranza in px fra `scrollHeight` e `clientHeight`: sono interi arrotondati in modo
 * indipendente, e un testo che entra esattamente nel box può risultare più alto di 1px.
 */
const OVERFLOW_TOLERANCE_PX = 1;
/** Cosa osserva il `MutationObserver`: il contenuto dell'HTML, non gli attributi del box. */
const MUTATION_OPTIONS: MutationObserverInit = {
  childList: true,
  subtree: true,
  characterData: true,
};

@Component({
  standalone: false,
  selector: 'wm-tab-description',
  templateUrl: './tab-description.component.html',
  styleUrls: ['./tab-description.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class WmTabDescriptionComponent implements AfterViewInit, OnDestroy {
  /** Animazione di apertura o chiusura in corso, `null` a riposo. */
  private _animation: Animation | null = null;
  /** Elemento con gli stili inline dell'animazione, da ripulire alla fine o all'annullamento. */
  private _animatedElement: HTMLElement | null = null;
  /** Elemento della descrizione osservato: cambia quando il blocco `@if` viene ricreato. */
  private _descriptionElement: HTMLElement | null = null;
  /** Vero durante l'animazione di chiusura: lo stato resta aperto fino alla fine. */
  private _isCollapsing = false;
  /** Vero dopo `ngOnDestroy`: le misure in coda non partono più. */
  private _isDestroyed = false;
  /** Rimisura quando cambia l'HTML renderizzato: nuova descrizione o cambio di lingua. */
  private _mutationObserver: MutationObserver | null = null;
  /** Id del `requestAnimationFrame` della misura in attesa, `null` se non ce n'è una. */
  private _pendingFrame: number | null = null;
  /** Rimisura quando cambiano le dimensioni del box: rotazione, resize, clamp applicato. */
  private _resizeObserver: ResizeObserver | null = null;

  /**
   * Un webfont che arriva dopo la prima misura cambia le righe a parità di box: né il
   * `ResizeObserver` (il box chiuso resta `clamp × line-height`) né il `MutationObserver`
   * (stesso HTML) se ne accorgono.
   */
  private readonly _onFontsLoaded = (): void => this._scheduleMeasure();
  /**
   * Un'immagine dentro la descrizione che finisce di caricare cambia le righe senza cambiare
   * l'HTML, e a volte nemmeno l'altezza del box chiuso. `load` non risale il DOM: si ascolta in
   * fase di cattura.
   */
  private readonly _onMediaLoaded = (): void => this._scheduleMeasure();

  htmlDescription$: BehaviorSubject<TranslationValue> = new BehaviorSubject<TranslationValue>(null);
  isExpanded$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);
  showExpandButton$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);

  @Input() set description(value: TranslationValue) {
    this.htmlDescription$.next(this._cleanTranslationObject(value));
    this._cancelAnimation();

    // Senza questo reset la descrizione successiva eredita lo stato della precedente: l'istanza
    // viene riusata, non ricreata, quando cambia solo il binding — è quello che accade navigando
    // tra POI correlati, sia sul web sia su mobile (oc:8406). La misura serve anche quando il
    // testo nuovo è identico al precedente, che il `MutationObserver` non vedrebbe.
    this.isExpanded$.next(false);
    this.showExpandButton$.next(false);
    this._scheduleMeasure();
  }

  /** Riceve l'elemento della descrizione a ogni ricreazione del blocco `@if` e lo osserva. */
  @ViewChild('descriptionElement') set descriptionElement(
    ref: ElementRef<HTMLElement> | undefined,
  ) {
    const el = ref?.nativeElement ?? null;
    if (el !== this._descriptionElement) {
      this._observe(el);
    }
  }

  constructor(private _ngZone: NgZone, private _cdr: ChangeDetectorRef) {}

  /** Ascolta il caricamento dei font, che cambia le righe senza cambiare il box. */
  ngAfterViewInit(): void {
    this._listenFonts();
  }

  /**
   * Apre o chiude la descrizione animandone l'altezza. Un clic durante un'animazione la annulla e
   * riparte dall'altezza visibile in quel momento. Con `prefers-reduced-motion: reduce` cambia
   * solo lo stato.
   */
  toggleExpand(): void {
    // durante la chiusura lo stato è ancora aperto: il clic la inverte e riapre
    const expand = this._isCollapsing || !this.isExpanded$.value;
    const el = this._descriptionElement;
    // altezza visibile adesso, animazione in corso compresa, letta prima di annullarla
    const from = el?.clientHeight ?? 0;
    this._cancelAnimation();

    if (!el || typeof el.animate !== 'function' || this._prefersReducedMotion()) {
      this._setExpanded(expand);
      return;
    }
    if (expand) {
      this.isExpanded$.next(true);
      // OnPush: senza questo il DOM è ancora troncato e `scrollHeight` non è l'altezza piena
      this._cdr.detectChanges();
      this._animateHeight(el, from, el.scrollHeight, false);
      return;
    }
    // misurata adesso e non all'apertura: a descrizione aperta possono cambiare larghezza
    // (rotazione) o lingua, e l'animazione finirebbe su un'altezza vecchia, con un salto
    const to = this._measureClosedHeight(el);
    if (to <= 0) {
      this._setExpanded(false);
      return;
    }
    this._animateHeight(el, from, to, true);
  }

  /** Disconnette gli observer, annulla l'animazione e cancella la misura in attesa. */
  ngOnDestroy(): void {
    this._isDestroyed = true;
    this._cancelAnimation();
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.removeEventListener('loadingdone', this._onFontsLoaded);
    }
    this._observe(null);
    this._resizeObserver = null;
    this._mutationObserver = null;
    if (this._pendingFrame !== null) {
      cancelAnimationFrame(this._pendingFrame);
      this._pendingFrame = null;
    }
  }

  /**
   * Anima l'altezza di `el` da `from` a `to` (valori di `clientHeight`), in apertura o in
   * chiusura. `overflow: hidden` e `box-sizing: border-box` stanno inline per la durata
   * dell'animazione, non nei keyframe: sono proprietà discrete, e WebKit non garantisce di
   * applicarle per tutta l'animazione. Alla fine gli stili inline si tolgono e l'altezza torna
   * quella data dal CSS. A fine chiusura lo stato passa a chiuso (clamp e «…» tornano solo
   * allora); il `finished` di un'animazione annullata viene ignorato.
   */
  private _animateHeight(el: HTMLElement, from: number, to: number, collapse: boolean): void {
    // `clientHeight` comprende il padding: con `border-box` l'altezza animata coincide, a parte
    // i bordi
    const style = getComputedStyle(el);
    const borders =
      (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    el.style.overflow = 'hidden';
    el.style.boxSizing = 'border-box';
    this._animatedElement = el;
    const frame = (height: number): Keyframe => ({height: `${height + borders}px`});
    const animation = el.animate([frame(from), frame(to)], {
      duration: collapse ? COLLAPSE_DURATION : EXPAND_DURATION,
      easing: collapse ? 'ease-in' : 'ease-out',
    });
    this._animation = animation;
    this._isCollapsing = collapse;
    animation.finished.then(
      () => {
        if (this._animation !== animation) {
          return;
        }
        this._ngZone.run(() => {
          this._resetAnimationState();
          if (collapse) {
            this._setExpanded(false);
          }
        });
      },
      // annullata: chi l'ha annullata ha già sistemato lo stato
      () => undefined,
    );
  }

  /** Scrive in `--wm-description-clamp-lines` le righe intere da mostrare a descrizione chiusa. */
  private _applyClampLines(el: HTMLElement): void {
    const lines = computeClampLines(el, readClampConfig(el));
    el.style.setProperty('--wm-description-clamp-lines', `${lines}`);
  }

  /** Annulla l'animazione in corso, se c'è; lo stato aperto/chiuso resta quello corrente. */
  private _cancelAnimation(): void {
    const animation = this._animation;
    this._resetAnimationState();
    animation?.cancel();
  }

  /** Toglie dal dizionario delle traduzioni le lingue con valore `null`. */
  private _cleanTranslationObject(value: TranslationValue): TranslationValue {
    // Se value è un oggetto (dizionario), rimuovi le chiavi con valori null
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const cleanedObject = Object.keys(value).reduce((acc, key) => {
        if (value[key] !== null) {
          acc[key] = value[key];
        }
        return acc;
      }, {} as Record<string, string>);

      // Se l'oggetto è vuoto dopo la pulizia, assegna undefined
      return Object.keys(cleanedObject).length === 0 ? undefined : cleanedObject;
    }

    return value;
  }

  /** Rimisura quando i font finiscono di caricare (`document.fonts`), fuori da Angular. */
  private _listenFonts(): void {
    if (typeof document === 'undefined' || !document.fonts) {
      return;
    }
    this._ngZone.runOutsideAngular(() => {
      document.fonts.addEventListener('loadingdone', this._onFontsLoaded);
      document.fonts.ready.then(() => {
        if (!this._isDestroyed) {
          this._scheduleMeasure();
        }
      });
    });
  }

  /**
   * Calcola le righe intere da mostrare e decide se serve «mostra altro» confrontando l'altezza
   * del contenuto con quella del box troncato. Non fa nulla a descrizione aperta o durante
   * l'animazione.
   */
  private _measure(): void {
    const el = this._descriptionElement;
    if (!el || this.isExpanded$.value || this._animation !== null) {
      return;
    }
    // Stato e DOM non sono ancora allineati (con `runCoalescing` la change detection che rimette
    // la classe può arrivare dopo il frame): senza clamp `scrollHeight == clientHeight` e il
    // bottone sparirebbe. La misura giusta arriva dal `ResizeObserver` quando il clamp si applica.
    if (!el.classList.contains(CLAMPED_CLASS)) {
      return;
    }
    this._applyClampLines(el);
    const showButton = el.scrollHeight > el.clientHeight + OVERFLOW_TOLERANCE_PX;
    if (showButton !== this.showExpandButton$.value) {
      this._ngZone.run(() => this.showExpandButton$.next(showButton));
    }
  }

  /**
   * Altezza (`clientHeight`) che avrebbe adesso la descrizione chiusa, ricavata dalle righe del
   * box aperto: padding più il fondo dell'ultima riga visibile, oppure l'altezza attuale se il
   * testo sta tutto nel limite. Il box non si tocca: applicare il clamp anche solo per leggerne
   * l'altezza lo accorcia, e WebKit riporta subito lo scroll del contenitore entro i limiti, che
   * salta verso l'alto prima dell'animazione (Chromium rimanda quel controllo e non salta).
   */
  private _measureClosedHeight(el: HTMLElement): number {
    const lines = computeClampLines(el, readClampConfig(el));
    // scritto adesso perché a fine chiusura il clamp mostri le stesse righe misurate qui
    el.style.setProperty('--wm-description-clamp-lines', `${lines}`);
    const bottoms = getLineBottoms(el);
    if (bottoms.length <= lines) {
      return el.clientHeight;
    }
    const style = getComputedStyle(el);
    const padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
    return Math.round(padding + bottoms[lines - 1]);
  }

  /**
   * Smette di osservare l'elemento precedente e osserva `el` (se non è `null`) con il
   * `ResizeObserver`, il `MutationObserver` e il `load` delle immagini, tutti fuori da Angular.
   * Su un elemento nuovo programma una misura.
   */
  private _observe(el: HTMLElement | null): void {
    this._resizeObserver?.disconnect();
    this._mutationObserver?.disconnect();
    this._descriptionElement?.removeEventListener('load', this._onMediaLoaded, true);
    this._descriptionElement = el;
    if (!el) {
      return;
    }
    this._ngZone.runOutsideAngular(() => {
      if (typeof ResizeObserver !== 'undefined') {
        if (!this._resizeObserver) {
          this._resizeObserver = new ResizeObserver(() => this._scheduleMeasure());
        }
        this._resizeObserver.observe(el);
      }
      if (typeof MutationObserver !== 'undefined') {
        if (!this._mutationObserver) {
          this._mutationObserver = new MutationObserver(() => this._scheduleMeasure());
        }
        this._mutationObserver.observe(el, MUTATION_OPTIONS);
      }
      el.addEventListener('load', this._onMediaLoaded, true);
    });
    this._scheduleMeasure();
  }

  /** Vero se il sistema chiede di ridurre le animazioni; letto a ogni clic. */
  private _prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  /** Dimentica l'animazione corrente, toglie i suoi stili inline e sblocca la misura. */
  private _resetAnimationState(): void {
    if (this._animatedElement) {
      this._animatedElement.style.removeProperty('overflow');
      this._animatedElement.style.removeProperty('box-sizing');
      this._animatedElement = null;
    }
    this._animation = null;
    this._isCollapsing = false;
  }

  /**
   * Rimanda la misura al prossimo frame, fuori da Angular: chiamata durante la change detection
   * (setter dell'input e della `ViewChild`), una misura sincrona emetterebbe durante il controllo
   * della vista (`NG0100`).
   */
  private _scheduleMeasure(): void {
    if (this._pendingFrame !== null || this._isDestroyed) {
      return;
    }
    this._ngZone.runOutsideAngular(() => {
      this._pendingFrame = requestAnimationFrame(() => {
        this._pendingFrame = null;
        this._measure();
      });
    });
  }

  /**
   * Imposta lo stato senza animazione. In chiusura aggiorna subito il DOM e rimisura: con
   * `runCoalescing` la change detection è rimandata, e senza `detectChanges` il clamp non sarebbe
   * ancora nel DOM quando parte la misura, che toglierebbe il bottone per poi ricrearlo (e il
   * focus andrebbe perso).
   */
  private _setExpanded(expand: boolean): void {
    this.isExpanded$.next(expand);
    if (!expand) {
      this._cdr.detectChanges();
      this._scheduleMeasure();
    }
  }
}
