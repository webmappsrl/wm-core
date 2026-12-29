import {Pipe, PipeTransform} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {WmTrailFlagComponent} from './trail-flag.component';

/** Al posto della pipe vera, che chiede `APP_TRANSLATION`: restituisce la chiave. */
@Pipe({standalone: false, name: 'wmtrans'})
class WmTransStubPipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

describe('WmTrailFlagComponent (oc:9244)', () => {
  let fixture: ComponentFixture<WmTrailFlagComponent>;

  const render = (code: string | null): HTMLElement => {
    fixture.componentRef.setInput('code', code);
    fixture.detectChanges();
    return fixture.nativeElement;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({declarations: [WmTrailFlagComponent, WmTransStubPipe]});
    fixture = TestBed.createComponent(WmTrailFlagComponent);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('con un codice lo mostra intero', () => {
    expect(render('C-450A').querySelector('.wm-trail-flag-code')?.textContent).toBe('C-450A');
  });

  it('senza codice non rende nulla', () => {
    expect(render(null).querySelector('.wm-trail-flag')).toBeNull();
    expect(render('').querySelector('.wm-trail-flag')).toBeNull();
  });

  it("il codice ha un'etichetta per screen reader", () => {
    expect(render('C-450').querySelector('.wm-trail-flag-label')?.textContent).toContain(
      'Numero del sentiero',
    );
  });
});
