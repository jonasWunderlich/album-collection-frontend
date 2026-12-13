import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { mediaQuery, REDUCED_MOTION_QUERY } from '../../shared/media-query';

const DURATION_MS = 280;
const EASING = 'cubic-bezier(0.25, 0.8, 0.25, 1)';

/**
 * Wraps content whose height changes (the info boxes when switching from one filter to
 * another) and glides its height to the new one instead of jumping.
 *
 * - The content is laid out at its own height the whole time; only this frame grows or shrinks
 *   around it. So a map inside never changes size during the animation and doesn't refit.
 * - While the content shows nothing but its loading bar, the frame keeps the old height: the
 *   page doesn't collapse to the bar and open up again a moment later.
 * - Content appearing in the empty frame (e.g. a box straight from the cache after "back") comes
 *   without animation, so the router can restore the scroll position.
 * - `crossfade()` (called right before the content changes, e.g. another album in the details)
 *   lays a still copy of the old content over the new one and blends the two by opacity.
 * - Reduced motion: no animation, the frame only holds its height while loading.
 */
@Component({
  selector: 'app-smooth-height',
  template: '<div #content class="content"><ng-content /></div>',
  styleUrl: './smooth-height.scss',
})
export class SmoothHeight {
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  private readonly reducedMotion = mediaQuery(REDUCED_MOTION_QUERY);
  /** The height the frame shows when it follows its content. */
  private height = 0;
  /** The running height animation, if any. */
  private animation?: Animation;
  /** The still copy of the old content while it fades out. */
  private ghost?: HTMLElement;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver !== 'function') return;
      const observer = new ResizeObserver(() => this.update());
      observer.observe(this.content().nativeElement);
      destroyRef.onDestroy(() => {
        observer.disconnect();
        this.animation?.cancel();
        this.ghost?.remove();
      });
    });
  }

  /**
   * Runs after layout and before paint, so the frame is back at its old height before the new
   * one is ever painted.
   */
  private update(): void {
    const content = this.content().nativeElement;
    const target = content.getBoundingClientRect().height;
    // Animating or holding: where the frame is right now; otherwise it was at the last height.
    const from =
      this.animation || this.host.style.height
        ? this.host.getBoundingClientRect().height
        : this.height;

    // The first content (e.g. a box straight from the cache after "back") is just there
    if (this.height <= 0 && !this.host.style.height) {
      this.height = target;
      return;
    }
    this.stop();
    if (isWaiting(content) && target < from) {
      this.host.classList.add('clipped');
      this.host.style.height = `${from}px`;
      return;
    }
    this.height = target;
    this.release();
    if (
      this.reducedMotion() ||
      Math.abs(target - from) < 1 ||
      typeof this.host.animate !== 'function'
    ) {
      return;
    }
    this.host.classList.add('clipped');
    const animation = this.host.animate(
      [{ height: `${from}px` }, { height: `${target}px` }],
      {
        duration: DURATION_MS,
        easing: EASING,
      },
    );
    animation.onfinish = () => {
      if (this.animation !== animation) return;
      this.animation = undefined;
      this.release();
    };
    this.animation = animation;
  }

  /**
   * Blends the content as it is now over into whatever comes next: call it right before the
   * content changes. The old content stays as a still copy on top (no iframes, not focusable,
   * hidden from screen readers) and fades out while the new one fades in; the height glides
   * as usual.
   */
  crossfade(): void {
    if (this.reducedMotion() || typeof this.host.animate !== 'function') return;
    const content = this.content().nativeElement;
    if (content.getBoundingClientRect().height <= 0) return;
    // Mid-fade: the copy starts where the content is now
    const opacity = Number(getComputedStyle(content).opacity) || 1;
    this.ghost?.remove();
    const ghost = content.cloneNode(true) as HTMLElement;
    // Never load a player (or any other embed) a second time
    ghost
      .querySelectorAll('iframe, video, audio, object, embed')
      .forEach(node => node.remove());
    ghost.classList.add('ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    this.host.appendChild(ghost);
    this.ghost = ghost;

    const fadeOut = ghost.animate([{ opacity }, { opacity: 0 }], {
      duration: DURATION_MS,
      easing: 'ease-out',
      fill: 'forwards',
    });
    fadeOut.onfinish = fadeOut.oncancel = () => {
      ghost.remove();
      if (this.ghost === ghost) this.ghost = undefined;
    };
    content.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: DURATION_MS,
      easing: 'ease-in',
    });
  }

  private stop(): void {
    this.animation?.cancel();
    this.animation = undefined;
  }

  /** The frame follows its content again. */
  private release(): void {
    this.host.classList.remove('clipped');
    this.host.style.height = '';
  }
}

/** The content shows its loading bar and nothing else yet. */
function isWaiting(content: HTMLElement): boolean {
  return !!content.querySelector('app-loading-bar') && !content.querySelector('section');
}
