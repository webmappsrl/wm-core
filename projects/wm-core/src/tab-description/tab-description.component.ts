import {
  AfterViewChecked,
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
import {DomSanitizer} from '@angular/platform-browser';
import {LangService} from '@wm-core/localization/lang.service';
import {BehaviorSubject} from 'rxjs';
import {computeClampLines, readClampConfig} from './description-clamp.utils';

type TranslationValue = string | Record<string, string | null> | null | undefined;

/** Durata in ms dell'animazione di apertura («mostra altro»). */
const EXPAND_DURATION = 300;
/** Durata in ms dell'animazione di chiusura («mostra meno»). */
const COLLAPSE_DURATION = 250;

@Component({
  standalone: false,
  selector: 'wm-tab-description',
  templateUrl: './tab-description.component.html',
  styleUrls: ['./tab-description.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class WmTabDescriptionComponent implements AfterViewInit, AfterViewChecked, OnDestroy {
  /** Animazione di apertura o chiusura in corso, `null` a riposo. */
  private _animation: Animation | null = null;
  /** Elemento con gli stili inline dell'animazione, da ripulire alla fine o all'annullamento. */
  private _animatedElement: HTMLElement | null = null;
  /** Altezza (`clientHeight`) della descrizione chiusa all'ultima misura; la usa l'animazione. */
  private _closedHeight = 0;
  /** Vero dopo `ngOnDestroy`: le misure in coda non partono più. */
  private _isDestroyed = false;
  /** Vero durante l'animazione di apertura/chiusura: la misura si rimanda alla fine. */
  private _isAnimating = false;
  /** Vero durante l'animazione di chiusura: lo stato resta aperto fino alla fine. */
  private _isCollapsing = false;
  /** `innerHTML` dell'ultima misura: se cambia (lingua, descrizione) si misura di nuovo. */
  private _measuredHtml: string | null = null;
  /** Elemento osservato dal `ResizeObserver`: cambia quando il blocco `@if` viene ricreato. */
  private _observedElement: HTMLElement | null = null;
  private _pendingFrame: number | null = null;
  private _resizeObserver: ResizeObserver | null = null;

  /**
   * Un webfont che arriva dopo la prima misura cambia le righe a parità di box: né il
   * `ResizeObserver` (il box chiuso resta `clamp × line-height`) né `ngAfterViewChecked`
   * (`innerHTML` uguale) se ne accorgono.
   */
  private readonly _onFontsLoaded = (): void => this._scheduleMeasure();

  htmlDescription$: BehaviorSubject<TranslationValue> = new BehaviorSubject<TranslationValue>(null);

  @Input() set description(value: TranslationValue) {
    this.htmlDescription$.next(this._cleanTranslationObject(value));
    this._cancelAnimation();

    // Senza questo reset la descrizione successiva eredita lo stato della precedente: l'istanza
    // viene riusata, non ricreata, quando cambia solo il binding — è quello che accade navigando
    // tra POI correlati, sia sul web sia su mobile (oc:8406). La nuova misura parte da
    // `ngAfterViewChecked`, che trova l'`innerHTML` azzerato qui e quindi misura anche quando il
    // testo nuovo è identico al precedente.
    this.isExpanded$.next(false);
    this.showExpandButton$.next(false);
    this._measuredHtml = null;
  }
  @ViewChild('descriptionElement') descriptionElement: ElementRef<HTMLElement>;

  isExpanded$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);
  showExpandButton$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);

  constructor(
    public domSanitazer: DomSanitizer,
    private _langSvc: LangService,
    private _ngZone: NgZone,
    private _cdr: ChangeDetectorRef,
  ) {}

  /** Prima misura e aggancio del `ResizeObserver` all'elemento della descrizione. */
  ngAfterViewInit(): void {
    this._listenFonts();
    this._checkDescriptionElement();
  }

  /**
   * Ricontrolla la descrizione dopo ogni change detection: copre il cambio di lingua (la pipe
   * `wmtrans` cambia l'HTML senza che cambi l'input) e il cambio di testo a parità di altezza del
   * box, che il `ResizeObserver` da solo non vedrebbe.
   */
  ngAfterViewChecked(): void {
    this._checkDescriptionElement();
  }

  /**
   * Apre o chiude la descrizione animandone l'altezza. Un clic durante un'animazione la annulla e
   * riparte dall'altezza visibile in quel momento. Con `prefers-reduced-motion: reduce` cambia
   * solo lo stato. Alla chiusura il limite viene misurato di nuovo.
   */
  toggleExpand(): void {
    // durante la chiusura lo stato è ancora aperto: il clic la inverte e riapre
    const expand = this._isCollapsing || !this.isExpanded$.value;
    const el = this.descriptionElement?.nativeElement;
    // altezza visibile adesso, animazione in corso compresa, letta prima di annullarla
    const from = el?.clientHeight ?? 0;
    this._cancelAnimation();

    // senza una misura della descrizione chiusa non c'è un'altezza verso cui animare
    const canAnimate =
      !!el && typeof el.animate === 'function' && (expand || this._closedHeight > 0);
    if (!canAnimate || this._prefersReducedMotion()) {
      this.isExpanded$.next(expand);
      if (!expand) {
        // vedi `_animateHeight`: il DOM deve riavere il clamp prima della misura
        this._cdr.detectChanges();
        this._scheduleMeasure();
      }
      return;
    }

    if (expand) {
      this.isExpanded$.next(true);
      // OnPush: senza questo il DOM è ancora troncato e `scrollHeight` non è l'altezza piena
      this._cdr.detectChanges();
      this._animateHeight(el, from, el.scrollHeight, EXPAND_DURATION, 'ease-out', false);
    } else {
      this._animateHeight(el, from, this._closedHeight, COLLAPSE_DURATION, 'ease-in', true);
    }
  }

  /** Disconnette il `ResizeObserver` e cancella la misura in attesa. */
  ngOnDestroy(): void {
    this._isDestroyed = true;
    this._cancelAnimation();
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.removeEventListener('loadingdone', this._onFontsLoaded);
    }
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
    this._observedElement = null;
    if (this._pendingFrame !== null) {
      cancelAnimationFrame(this._pendingFrame);
      this._pendingFrame = null;
    }
  }

  /**
   * Anima l'altezza di `el` da `from` a `to` (valori di `clientHeight`). `overflow: hidden` e
   * `box-sizing: border-box` stanno inline per la durata dell'animazione, non nei keyframe: sono
   * proprietà discrete, e WebKit non garantisce di applicarle per tutta l'animazione. Alla fine
   * gli stili inline si tolgono e l'altezza torna quella data dal CSS. A fine chiusura lo
   * stato passa a chiuso (clamp e «…» tornano solo allora) e il limite si misura di nuovo; il
   * `finished` di un'animazione annullata viene ignorato.
   */
  private _animateHeight(
    el: HTMLElement,
    from: number,
    to: number,
    duration: number,
    easing: string,
    collapse: boolean,
  ): void {
    // `clientHeight` comprende il padding: con `border-box` l'altezza animata coincide, a parte
    // i bordi
    const style = getComputedStyle(el);
    const borders =
      (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    el.style.overflow = 'hidden';
    el.style.boxSizing = 'border-box';
    this._animatedElement = el;
    const frame = (height: number): Keyframe => ({height: `${height + borders}px`});
    const animation = el.animate([frame(from), frame(to)], {duration, easing});
    this._animation = animation;
    this._isAnimating = true;
    this._isCollapsing = collapse;
    animation.finished.then(
      () => {
        if (this._animation !== animation) {
          return;
        }
        this._ngZone.run(() => {
          this._resetAnimationState();
          if (collapse) {
            this.isExpanded$.next(false);
            // con `runCoalescing` la change detection è rimandata: senza questa il clamp non è
            // ancora nel DOM quando parte la misura e il bottone verrebbe ricreato
            this._cdr.detectChanges();
            this._scheduleMeasure();
          }
        });
      },
      // annullata: chi l'ha annullata ha già sistemato lo stato
      () => undefined,
    );
  }

  /** Annulla l'animazione in corso, se c'è; lo stato aperto/chiuso resta quello corrente. */
  private _cancelAnimation(): void {
    const animation = this._animation;
    this._resetAnimationState();
    animation?.cancel();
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
    this._isAnimating = false;
    this._isCollapsing = false;
  }

  /**
   * Osserva l'elemento corrente (il blocco `@if` può ricrearlo) e, se il suo `innerHTML` è
   * diverso dall'ultimo misurato, programma una misura.
   */
  private _checkDescriptionElement(): void {
    const el = this.descriptionElement?.nativeElement;
    if (!el) {
      this._measuredHtml = null;
      this._resizeObserver?.disconnect();
      this._observedElement = null;
      return;
    }
    if (el !== this._observedElement) {
      this._observe(el);
    }
    if (el.innerHTML !== this._measuredHtml) {
      this._measuredHtml = el.innerHTML;
      this._scheduleMeasure();
    }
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

  /** Aggancia il `ResizeObserver`, fuori da Angular, all'elemento della descrizione. */
  private _observe(el: HTMLElement): void {
    this._observedElement = el;
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    this._ngZone.runOutsideAngular(() => {
      if (!this._resizeObserver) {
        this._resizeObserver = new ResizeObserver(() => this._scheduleMeasure());
      }
      this._resizeObserver.disconnect();
      this._resizeObserver.observe(el);
    });
  }

  /**
   * Rimanda la misura al prossimo frame, fuori da Angular: chiamata dagli hook di change
   * detection, una misura sincrona emetterebbe durante il controllo della vista (`NG0100`).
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
   * Calcola le righe intere da mostrare, le scrive in `--wm-description-clamp-lines` e decide se
   * serve «mostra altro» confrontando l'altezza del contenuto con quella del box troncato.
   * Non fa nulla a descrizione aperta o durante l'animazione.
   */
  private _measure(): void {
    const el = this.descriptionElement?.nativeElement;
    if (!el || this.isExpanded$.value || this._isAnimating) {
      return;
    }
    // Stato e DOM non sono ancora allineati (con `runCoalescing` la change detection che rimette
    // la classe può arrivare dopo il frame): senza clamp `scrollHeight == clientHeight` e il
    // bottone sparirebbe. La misura giusta arriva dal `ResizeObserver` quando il clamp si applica.
    if (!el.classList.contains('wm-description-clamped')) {
      return;
    }
    const lines = computeClampLines(el, readClampConfig(el));
    el.style.setProperty('--wm-description-clamp-lines', `${lines}`);
    this._closedHeight = el.clientHeight;
    const showButton = el.scrollHeight > this._closedHeight + 1;
    if (showButton !== this.showExpandButton$.value) {
      this._ngZone.run(() => this.showExpandButton$.next(showButton));
    }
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
}
