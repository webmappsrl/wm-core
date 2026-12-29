import {BehaviorSubject, of} from 'rxjs';
import {TrackPropertiesBaseComponent} from './track-properties-base.component';
import {TrackPropertiesComponent} from './track-properties.component';
import {TrackPropertiesComponent as TrackPropertiesCamminiditaliaComponent} from './track-properties.component.camminiditalia';
import {TrackPropertiesComponent as TrackPropertiesForestasComponent} from './track-properties.component.forestas';
import {NO_ERRORS_SCHEMA, Pipe, PipeTransform, Type} from '@angular/core';
import {Store} from '@ngrx/store';
import {LangService} from '@wm-core/localization/lang.service';
import {UrlHandlerService} from '@wm-core/services/url-handler.service';
import {TestBed} from '@angular/core/testing';
import {ActiveRouteService} from '@wm-core/diaries/active-route.service';

/**
 * Base e varianti di `wm-track-properties` (oc:8169): la sezione delle esperienze è accesa solo
 * dalla variante camminiditalia, sostituita con `fileReplacements`.
 */
describe('TrackPropertiesBaseComponent — varianti (oc:8169)', () => {
  const store = {select: () => of(null)} as any;
  /** La variante legge ActiveRouteService con `inject()`: si crea in un contesto di iniezione. */
  const variant = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{provide: ActiveRouteService, useValue: {canWrite$: () => of(true), evaluateTrack: async () => {}, lastPositionAt$: of(null)}}],
    });
    return TestBed.runInInjectionContext(
      () => new TrackPropertiesCamminiditaliaComponent(store, null as any, null as any),
    );
  };

  afterEach(() => TestBed.resetTestingModule());

  /**
   * Guardia di regressione, come per `WmHomeLayerBaseComponent`: senza decorator Angular sulla
   * base non c'è la factory DI da cui le sottoclassi ereditano i parametri del costruttore, e
   * l'errore `NG0202` compare solo a runtime, mai negli spec che istanziano con `new`.
   */
  it('genera la factory DI Angular (richiede il decorator sulla classe)', () => {
    expect((TrackPropertiesBaseComponent as any).ɵfac).toBeDefined();
  });

  it('il default non mostra le esperienze', () => {
    const component = new TrackPropertiesComponent(store, null as any, null as any);
    expect(component.showDiaries).toBeFalse();
  });

  it('nel default il pulsante del diario c\'è sempre (oc:8169, ciclo 2)', done => {
    const component = new TrackPropertiesComponent(store, null as any, null as any);
    component.diaryCanWrite$.subscribe(v => {
      expect(v).toBeTrue();
      done();
    });
  });

  it('la variante camminiditalia mostra le esperienze', () => {
    const component = variant();
    expect(component.showDiaries).toBeTrue();
    expect(component.showRegistryCode).toBeFalse();
  });

  it('la variante camminiditalia eredita diaryContextLabel', () => {
    const component = variant();
    expect(component.diaryContextLabel('Tappa 05', 'Cammino X')).toBe('Tappa 05 · Cammino X');
  });

  it('default e variante dichiarano lo stesso selettore', () => {
    const selectorOf = (cls: any) => cls.ɵcmp?.selectors?.[0]?.[0];
    expect(selectorOf(TrackPropertiesComponent)).toBe('wm-track-properties');
    expect(selectorOf(TrackPropertiesCamminiditaliaComponent)).toBe('wm-track-properties');
  });
});

/** Al posto della pipe vera, che chiede `APP_TRANSLATION`: restituisce la chiave. */
@Pipe({standalone: false, name: 'wmtrans'})
class WmTransStubPipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

/** Codice del sentiero (oc:9244): lo mostra solo la variante forestas, con lo stesso template. */
describe('TrackPropertiesBaseComponent — variante forestas (oc:9244)', () => {
  const store = {select: () => of(null)} as any;

  /** Rende un componente con una traccia che si può cambiare, come passando da una all'altra. */
  const render = (component: Type<TrackPropertiesBaseComponent>, properties: unknown) => {
    TestBed.configureTestingModule({
      declarations: [component, WmTransStubPipe],
      providers: [
        {provide: Store, useValue: store},
        {provide: UrlHandlerService, useValue: {}},
        {provide: LangService, useValue: {}},
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    const properties$ = new BehaviorSubject<any>(properties);
    const fixture = TestBed.createComponent(component);
    fixture.componentInstance.ecTrackProperties$ = properties$;
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    return {
      flag: () => host.querySelector('wm-trail-flag') as any,
      tabDetail: () => host.querySelector('wm-tab-detail') as any,
      header: () => host.querySelector('.wm-track-details-header'),
      show: (next: unknown) => {
        properties$.next(next);
        fixture.detectChanges();
      },
    };
  };

  beforeEach(() => TestBed.resetTestingModule());
  afterEach(() => TestBed.resetTestingModule());

  it('la variante forestas accende il codice e non le esperienze', () => {
    const component = new TrackPropertiesForestasComponent(store, null as any, null as any);
    expect(component.showRegistryCode).toBeTrue();
    expect(component.showDiaries).toBeFalse();
    expect((TrackPropertiesForestasComponent as any).ɵcmp.selectors[0][0]).toBe(
      'wm-track-properties',
    );
  });

  it('con la variante la bandierina ha il ref intero e il codice arriva ai dettagli tecnici', () => {
    const view = render(TrackPropertiesForestasComponent, {name: 'Pran\'e Murtas', ref: 'C-450A'});
    expect(view.flag().code).toBe('C-450A');
    expect(view.tabDetail().showRegistryCode).toBeTrue();
  });

  it('con la variante la bandierina sparisce passando a una traccia senza ref', () => {
    const view = render(TrackPropertiesForestasComponent, {name: 'Con codice', ref: 'C-450'});
    view.show({name: 'C100T - Via Catalana'});
    expect(view.header()?.innerHTML).toBe('C100T - Via Catalana');
    expect(view.flag()).toBeNull();
  });

  it('il default non mostra la bandierina anche se la traccia ha ref', () => {
    const view = render(TrackPropertiesComponent, {name: 'Con codice', ref: 'C-450'});
    expect(view.header()?.innerHTML).toBe('Con codice');
    expect(view.flag()).toBeNull();
    expect(view.tabDetail().showRegistryCode).toBeFalse();
  });
});
