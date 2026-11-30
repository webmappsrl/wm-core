import {ChangeDetectionStrategy, Component, Input, ViewEncapsulation} from '@angular/core';
import {DomSanitizer} from '@angular/platform-browser';

@Component({
  standalone: false,
  selector: 'wm-poi-types-badges',
  template: `
    @if (poiTypes; as poiTypes) {
      @for (poiType of poiTypes; track poiType) {
        <div>
          <wm-icon [iconData]="poiType"></wm-icon>
          <span>{{poiType.name | wmtrans}}</span>
        </div>
      }
    }
    `,
  styles: [
    `
      wm-poi-types-badges {
        position: relative;
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 8px;
        margin: var(--wm-feature-details-margin);

        > div {
          display: flex;
          flex-direction: row;
          border: 1px solid var(--wm-color-medium);
          border-radius: 24px;
          padding: 4px 8px;
          color: var(--wm-color-medium);
          align-items: center;

          div {
            display: flex;
          }

          svg {
            width: 20px;
            height: 20px;
            margin-right: 8px;

            circle {
              fill: var(--wm-color-medium);
            }
          }

          span {
            color: var(--wm-color-medium);
            font-size: 14px;
            font-weight: 600;
          }
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class PoiTypesBadgesComponent {
  @Input() poiTypes: any;

  constructor(private _sanitizer: DomSanitizer) {}

  sanitize(html: string) {
    return this._sanitizer.bypassSecurityTrustHtml(html);
  }
}
