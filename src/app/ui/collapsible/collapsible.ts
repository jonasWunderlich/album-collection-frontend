import { Component, input, linkedSignal } from '@angular/core';

/**
 * A small pill ("Sublabels 12 ›") that folds its content in and out with a short slide.
 * Starts closed (or as `startOpen` says) and closes again whenever `resetKey` changes,
 * e.g. when the box switches to another label.
 */
@Component({
  selector: 'app-collapsible',
  templateUrl: './collapsible.html',
  styleUrl: './collapsible.scss',
  host: { '[class.open]': 'open()' },
})
export class Collapsible {
  readonly label = input.required<string>();
  readonly count = input<number>();
  readonly startOpen = input(false);
  readonly resetKey = input<unknown>();

  readonly open = linkedSignal({
    source: () => [this.startOpen(), this.resetKey()] as const,
    computation: ([startOpen]) => startOpen,
  });

  toggle(): void {
    this.open.update(open => !open);
  }
}
