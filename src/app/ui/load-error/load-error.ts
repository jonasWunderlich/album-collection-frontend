import { Component, output } from '@angular/core';

/**
 * Shown where data is missing because its request failed (backend down, timeout, 5xx): the
 * album wall, the end of the list and the info boxes. A chip like the ones of the filter bar,
 * the message in red, the button in the control color. See loadState() in shared/query.ts.
 */
@Component({
  selector: 'app-load-error',
  template: `
    <span class="chip-note">Konnte nicht geladen werden</span>
    <button type="button" class="chip-control" (click)="retry.emit()">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 12a8 8 0 1 1-2.34-5.66" />
        <path d="M20 4v5h-5" />
      </svg>
      Nochmal versuchen
    </button>
  `,
  styleUrl: './load-error.scss',
  host: {
    class: 'chip',
    role: 'alert',
  },
})
export class LoadError {
  /** "Nochmal versuchen" was pressed. */
  readonly retry = output<void>();
}
