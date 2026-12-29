import {ChangeDetectionStrategy, Component, Input, ViewEncapsulation} from '@angular/core';

/**
 * Bandierina bianca e rossa con il codice breve del sentiero, per esempio `C-450` (oc:9244).
 * La grafica è quella di `.wm-flag` del sito WordPress di Forestas. La usano il titolo di
 * `wm-track-properties` e, nell'app, il titolo del pannello in `map.page.html`.
 */
@Component({
  standalone: false,
  selector: 'wm-trail-flag',
  templateUrl: './trail-flag.component.html',
  styleUrls: ['./trail-flag.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class WmTrailFlagComponent {
  /** Codice da mostrare così com'è; senza, la bandierina non compare. */
  @Input() code: string | null = null;
}
