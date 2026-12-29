// Variante forestas di wm-track-properties (oc:9244), attivata con `fileReplacements`: stesso
// template del default, accende il codice del sentiero e tiene fermo il titolo nella webapp. Non
// importa nulla da `track-properties.component.ts`, che `fileReplacements` sostituisce con questo.
import {ChangeDetectionStrategy, Component, ViewEncapsulation} from '@angular/core';
import {TrackPropertiesBaseComponent} from './track-properties-base.component';

@Component({
  standalone: false,
  selector: 'wm-track-properties',
  templateUrl: './track-properties.component.html',
  styleUrls: ['./track-properties.component.scss', './track-properties.component.forestas.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class TrackPropertiesComponent extends TrackPropertiesBaseComponent {
  override readonly showRegistryCode: boolean = true;
}
