import {Component, OnInit, ChangeDetectionStrategy} from '@angular/core';

@Component({
  standalone: false,
  selector: 'wm-generic-popover',
  templateUrl: './generic-popover.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./generic-popover.component.scss'],
})
export class GenericPopoverComponent implements OnInit {
  public title: string = '';
  public message: string = '';

  constructor() {}

  ngOnInit() {}
}
