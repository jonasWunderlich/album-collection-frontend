import { Component, input } from '@angular/core';
import { ShowMore } from '../../shared/show-more';

/** The "+N mehr" / "weniger" button behind a list cut with showMore(). */
@Component({
  selector: 'app-more-toggle',
  template: `
    @if (list().hiddenCount() > 0) {
      <button
        type="button"
        class="link-btn control-link toggle"
        (click)="list().showAll.set(true)"
      >
        +{{ list().hiddenCount() }} mehr
      </button>
    } @else if (list().showAll() && list().isCut()) {
      <button
        type="button"
        class="link-btn control-link toggle"
        (click)="list().showAll.set(false)"
      >
        weniger
      </button>
    }
  `,
  styleUrl: './more-toggle.scss',
})
export class MoreToggle {
  readonly list = input.required<ShowMore<unknown>>();
}
