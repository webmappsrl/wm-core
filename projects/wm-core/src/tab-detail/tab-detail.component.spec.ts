import {NO_ERRORS_SCHEMA, Pipe, PipeTransform} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {Store} from '@ngrx/store';
import {of} from 'rxjs';
import {WmTabDetailComponent} from './tab-detail.component';

/** Al posto della pipe vera, che chiede `APP_TRANSLATION`: restituisce la chiave. */
@Pipe({standalone: false, name: 'wmtrans'})
class WmTransStubPipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

@Pipe({standalone: false, name: 'duration'})
class DurationStubPipe implements PipeTransform {
  transform(value: unknown): unknown {
    return value;
  }
}

describe('WmTabDetailComponent — codice catastale (oc:9244)', () => {
  let fixture: ComponentFixture<WmTabDetailComponent>;

  const render = (properties: unknown, showRegistryCode?: boolean): HTMLElement => {
    fixture.componentRef.setInput('properties', properties);
    if (showRegistryCode !== undefined) {
      fixture.componentRef.setInput('showRegistryCode', showRegistryCode);
    }
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const registryRow = (host: HTMLElement) =>
    host.querySelector('wm-detail-row[label="Codice catastale"]');

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [WmTabDetailComponent, WmTransStubPipe, DurationStubPipe],
      providers: [{provide: Store, useValue: {select: () => of({})}}],
      schemas: [NO_ERRORS_SCHEMA],
    });
    fixture = TestBed.createComponent(WmTabDetailComponent);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('spento per default non mostra il codice', () => {
    const host = render({from: 'Sinnai', forestas: {registry_code: 'Z-SU-C-450'}});
    expect(host.querySelector('ion-list')).not.toBeNull();
    expect(registryRow(host)).toBeNull();
  });

  it('acceso mostra il codice come prima riga', () => {
    const host = render({from: 'Sinnai', forestas: {registry_code: 'Z-SU-C-450'}}, true);
    const row = registryRow(host);
    expect(row?.textContent?.trim()).toBe('Z-SU-C-450');
    expect(host.querySelector('ion-list')?.firstElementChild).toBe(row);
  });

  it('acceso ma senza codice non mostra la riga', () => {
    for (const properties of [{}, {forestas: {}}, {forestas: {registry_code: null}}]) {
      expect(registryRow(render(properties, true))).toBeNull();
    }
  });
});
