import { Component, input, model, signal } from '@angular/core';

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
  readonly isVisible = signal(false);
  readonly showInfos = model(true);
  readonly showList = input(false);

  protected onWindowScroll(): void {
    const scrollPosition =
      window.scrollY ||
      document.documentElement.scrollTop ||
      document.body.scrollTop ||
      0;
    this.isVisible.set(scrollPosition > 2000);
  }

  scrollToTop(): void {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }
}
