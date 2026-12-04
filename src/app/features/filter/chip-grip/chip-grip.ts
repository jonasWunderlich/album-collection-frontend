import { Component, input } from '@angular/core';

/**
 * The drag handle (⠿) in front of a reorderable filter. It only marks the spot; the filter bar
 * does the dragging (pointer) and the moving with ←/→ keys for every element with `data-grip`.
 */
@Component({
  selector: 'app-chip-grip',
  template: `
    <svg viewBox="0 0 8 12" aria-hidden="true">
      <circle cx="2" cy="2" r="1.2" />
      <circle cx="6" cy="2" r="1.2" />
      <circle cx="2" cy="6" r="1.2" />
      <circle cx="6" cy="6" r="1.2" />
      <circle cx="2" cy="10" r="1.2" />
      <circle cx="6" cy="10" r="1.2" />
    </svg>
  `,
  host: {
    class: 'chip-grip',
    'data-grip': '',
    role: 'button',
    tabindex: '0',
    '[attr.aria-label]': 'label() + " verschieben (Pfeiltasten links/rechts)"',
    '[title]': '"Ziehen, um die Reihenfolge zu ändern"',
  },
})
export class ChipGrip {
  /** What is moved, for screen readers. */
  readonly label = input.required<string>();
}
