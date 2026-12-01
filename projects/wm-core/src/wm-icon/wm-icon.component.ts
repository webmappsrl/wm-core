import {Component, Input, ChangeDetectionStrategy} from '@angular/core';
import {Store} from '@ngrx/store';
import {icons} from '@wm-core/store/icons/icons.selector';
import {ICONS} from '@wm-types/config';
import {Observable} from 'rxjs';

@Component({
  selector: 'wm-icon',
  standalone: false,
  template: `
  @if (icons$ | async; as icons) {
    @if (icons?.[iconData?.icon_name]; as icon) {
      <div
        appBuildSvg
        [svg]="icon"
        [color]="useColor ? $safeNavigationMigration(iconData?.color) : null"
      ></div>
    } @else {
      @if (iconData?.icon != null) {
        <div appBuildSvg [svg]="iconData.icon" [color]="useColor ? $safeNavigationMigration(iconData?.color) : null"></div>
      }
    }
  } @else {
    @if (iconData?.icon != null) {
      <div appBuildSvg [svg]="iconData.icon" [color]="useColor ? $safeNavigationMigration(iconData?.color) : null"></div>
    }
  }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [],
})
export class WmIconComponent {
  @Input() iconData: any;
  @Input() useColor: boolean = true;

  icons$: Observable<ICONS> = this._store.select(icons);

  constructor(private _store: Store) {}
}
