import { Component } from '@angular/core';

/**
 * The grip dots (⠿) inside a value that can be dragged. Only the look: the value itself
 * carries `data-grip`, and the filter bar drags it (pointer) or moves it (←/→ keys).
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
  host: { class: 'chip-grip', 'aria-hidden': 'true' },
})
export class ChipGrip {}
