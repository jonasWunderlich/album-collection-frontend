import { Component, input, signal } from '@angular/core';

/**
 * Round "back to top" button. It keeps its space but stays hidden until the page
 * has been scrolled down by `threshold` (default: one screen height).
 */
@Component({
  selector: 'app-scroll-top-button',
  imports: [],
  templateUrl: './scroll-top-button.html',
  styleUrl: './scroll-top-button.scss',
  host: {
    '(window:scroll)': 'onWindowScroll()',
  },
})
export class ScrollTopButton {
  /** Scroll distance in px after which the button appears; screen height when unset. */
  readonly threshold = input<number>();
  readonly isVisible = signal(false);

  protected onWindowScroll(): void {
    const threshold = this.threshold() ?? window.innerHeight;
    this.isVisible.set(window.scrollY > threshold);
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
