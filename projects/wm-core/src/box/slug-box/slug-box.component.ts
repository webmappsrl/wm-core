import {Component, ViewEncapsulation, ChangeDetectionStrategy} from '@angular/core';

import {BaseBoxComponent as BBaseBoxComponent} from '../box';
import {ISLUGBOX} from '../../types/config';

@Component({
  standalone: false,
  selector: 'wm-slug-box',
  templateUrl: './slug-box.component.html',
  styleUrls: ['./slug-box.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class SlugBoxComponent extends BBaseBoxComponent<ISLUGBOX> {}
