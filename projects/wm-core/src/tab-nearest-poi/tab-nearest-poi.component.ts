import {Component, Input, ViewEncapsulation, ChangeDetectionStrategy} from '@angular/core';

@Component({
  standalone: false,
  selector: 'wm-tab-nearest-poi',
  templateUrl: './tab-nearest-poi.component.html',
  styleUrls: ['./tab-nearest-poi.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class WmTabNearestPoiComponent {
  @Input() nearestPoi: any | null;
}
