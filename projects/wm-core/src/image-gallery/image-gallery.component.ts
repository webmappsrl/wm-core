import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  Inject,
  Input,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import {WmSwiperComponent} from '@wm-core/swiper/swiper.component';
import {IonModal, ModalController} from '@ionic/angular/lazy';
import {Store} from '@ngrx/store';
import {ModalImageComponent} from '@wm-core/modal-image/modal-image.component';
import {confIsMobile} from '@wm-core/store/conf/conf.selector';
import {BehaviorSubject, Observable} from 'rxjs';
import {UrlHandlerService} from '@wm-core/services/url-handler.service';
import {
  WM_IMAGE_DETAIL_PRESENTATION,
  WmImageDetailPresentation,
} from '@wm-core/image-detail/image-detail-presentation';
import {confOPTIONSShowMediaName} from '@wm-core/store/conf/conf.selector';
@Component({
  standalone: false,
  selector: 'wm-image-gallery',
  templateUrl: './image-gallery.component.html',
  styleUrls: ['./image-gallery.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageGalleryComponent {
  @Input() set imageGallery(imgGallery: any[]) {
    if (imgGallery && imgGallery.length === 1) {
      this.sliderOptions$.next({
        slidesPerView: 1,
      });
    } else {
      this.sliderOptions$.next({
        slidesPerView: 'auto',
        spaceBetween: 12,
      });
    }
    this.imageGallery$.next(imgGallery);
  }

  @ViewChild(IonModal) modal: IonModal;
  @ViewChild('slider') slider: WmSwiperComponent;

  imageGallery$: BehaviorSubject<null | any[]> = new BehaviorSubject<null | any[]>(null);
  confOPTIONSShowMediaName$: Observable<boolean> = this._store.select(confOPTIONSShowMediaName);
  isMobile$: Observable<boolean> = this._store.select(confIsMobile);
  sliderOptions$: BehaviorSubject<any> = new BehaviorSubject<any>({
    slidesPerView: 1.3,
    centeredSlides: true,
    spaceBetween: 10,
  });
  /** Swiper è sulla prima posizione: la freccia «indietro» è disabilitata (oc:9188). */
  isAtStart$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(true);
  /** Swiper è sull'ultima posizione: la freccia «avanti» è disabilitata (oc:9188). */
  isAtEnd$: BehaviorSubject<boolean> = new BehaviorSubject<boolean>(false);

  // `_elementRef` sta in fondo: lo spec di `showPhoto` crea il componente con `new` e i primi
  // quattro argomenti.
  constructor(
    private _modalCtrl: ModalController,
    private _store: Store,
    private _urlHandlerSvc: UrlHandlerService,
    @Inject(WM_IMAGE_DETAIL_PRESENTATION)
    private _presentation: WmImageDetailPresentation,
    private _elementRef?: ElementRef<HTMLElement>,
  ) {}

  /**
   * Gli eventi di `swiper-container` risalgono fino all'host (`bubbles: true`). All'avvio, e dopo
   * ogni `init()` di `wm-swiper` che ricrea l'istanza, si rimisura la foto e si rilegge lo stato
   * ai bordi.
   */
  @HostListener('swiperafterinit')
  @HostListener('swiperresize')
  onSwiperLayout(): void {
    this.updateArrowTop();
    this.updateEdgeState();
  }

  /** `progress` scatta a ogni spostamento: frecce, trascinamento, ridimensionamento. */
  @HostListener('swiperprogress')
  onSwiperProgress(): void {
    this.updateEdgeState();
  }

  /**
   * Porta il centro verticale delle frecce al centro della prima foto, scrivendo
   * `--wm-image-gallery-arrow-top` sull'host. Si misura la foto vera perché il tema dell'app 75 ne
   * cambia l'altezza e il nome dell'immagine allunga l'host (oc:9188).
   */
  updateArrowTop(): void {
    const host = this._elementRef?.nativeElement;
    const photo = host?.querySelector<HTMLElement>('.webmapp-pagepoi-info-body-photo');
    if (!photo) {
      return;
    }
    const hostRect = host.getBoundingClientRect();
    const photoRect = photo.getBoundingClientRect();
    const arrowTop = photoRect.top - hostRect.top + photoRect.height / 2;
    host.style.setProperty('--wm-image-gallery-arrow-top', `${arrowTop}px`);
  }

  updateEdgeState(): void {
    const swiper = this.slider?.swiper;
    if (!swiper) {
      return;
    }
    if (this.isAtStart$.value !== swiper.isBeginning) {
      this.isAtStart$.next(swiper.isBeginning);
    }
    if (this.isAtEnd$.value !== swiper.isEnd) {
      this.isAtEnd$.next(swiper.isEnd);
    }
  }

  next(): void {
    const swiper = this.slider?.swiper;
    if (swiper) {
      swiper.slideNext();
    }
  }

  prev(): void {
    const swiper = this.slider?.swiper;
    if (swiper) {
      swiper.slidePrev();
    }
  }

  /**
   * Apre il dettaglio dell'immagine. `wm-image-detail` è lo stesso componente su entrambe le
   * piattaforme, cambia solo il contenitore: sul web è avvolto da `ModalImageComponent`
   * (fullscreen, con il proprio pulsante di chiusura), nell'app è montato inline dal pannello
   * dei dettagli, che lo mostra quando `gallery_index` è valorizzato.
   *
   * **Il contenitore lo dichiara il prodotto**, con `WM_IMAGE_DETAIL_PRESENTATION`: dedurlo dal
   * dispositivo non funziona, perché la build web della mobile è `mobileweb` e ci finiva dentro il
   * ramo della webapp, aprendo il modale sopra la vista inline che il pannello monta comunque
   * (oc:8406).
   */
  async showPhoto(idx) {
    this._urlHandlerSvc.updateURL({gallery_index: idx});
    if (this._presentation === 'modal') {
      const modal = await this._modalCtrl.create({
        component: ModalImageComponent
      });
      modal.present();
    }
  }
}
