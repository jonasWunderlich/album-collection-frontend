import { Component } from '@angular/core';

/**
 * Thin, indeterminate loading line for the info boxes: a short blue-to-pink stripe
 * gliding over a faint track. It fades in only after a short delay, so fast
 * responses don't make it flicker.
 */
@Component({
  selector: 'app-loading-bar',
  template: '',
  styleUrl: './loading-bar.scss',
  host: {
    role: 'progressbar',
    'aria-label': 'Loading',
    'aria-busy': 'true',
  },
})
export class LoadingBar {}
