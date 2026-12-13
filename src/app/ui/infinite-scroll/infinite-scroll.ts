import {
  afterNextRender,
  afterRenderEffect,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';

/**
 * Put on an empty element after the last entry of a list: reports `nearEnd` while that element
 * is less than `screensAhead` screen heights below the screen, so the next page is there
 * before scrolling reaches it.
 *
 *   <div [appInfiniteScroll]="albums()" (nearEnd)="loadMore()"></div>
 *
 * The browser reports when the end comes near (IntersectionObserver) instead of measuring on
 * every scroll event. The observer only reports changes, so after the list has rendered new
 * entries (the bound value changed) the position is checked once more: if the entries don't
 * fill the screen yet, the next page is asked for right away.
 */
@Directive({ selector: '[appInfiniteScroll]' })
export class InfiniteScroll {
  /** The list's entries; when they change, the end is checked again after rendering. */
  readonly entries = input<unknown>(undefined, { alias: 'appInfiniteScroll' });
  readonly screensAhead = input(3);
  readonly nearEnd = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver(
        entries => {
          if (entries.some(entry => entry.isIntersecting)) this.nearEnd.emit();
        },
        { rootMargin: `0px 0px ${this.screensAhead() * 100}% 0px` },
      );
      observer.observe(this.host);
      destroyRef.onDestroy(() => observer.disconnect());
    });

    afterRenderEffect(() => {
      this.entries();
      untracked(() => {
        const top = this.host.getBoundingClientRect().top;
        if (top <= (this.screensAhead() + 1) * window.innerHeight) this.nearEnd.emit();
      });
    });
  }
}
