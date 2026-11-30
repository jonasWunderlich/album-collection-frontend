import { Component, input, output } from '@angular/core';
import { Icon } from '../components/icon/icon';

@Component({
  selector: 'app-nav-active-filter',
  imports: [Icon],
  templateUrl: './nav-active-filter.html',
  styleUrl: './nav-active-filter.scss',
})
export class NavActiveFilter {
  readonly label = input<string>();
  readonly filter = input<string | number>();
  readonly clickRest = output<boolean>();

  reset() {
    this.clickRest.emit(true);
  }
}
