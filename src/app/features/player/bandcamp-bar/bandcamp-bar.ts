import {
  afterRenderEffect,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  untracked,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { BandcampDock, BandcampMedia } from '../bandcamp';

/**
 * Shows the BandcampDock's players: on top of the slot in the album details (absolute, in
 * page coordinates, so it scrolls along), or fixed in the bottom right corner below the
 * floating video. The iframes stay in this element the whole time.
 *
 * Clicks inside a cross-origin player can't be seen; the page only notices that its window
 * lost the focus to one of these iframes. That counts as "this player plays". When the mouse
 * leaves the player the focus goes back to the page, so the next click is noticed again.
 */
@Component({
  selector: 'app-bandcamp-bar',
  templateUrl: './bandcamp-bar.html',
  styleUrl: './bandcamp-bar.scss',
})
export class BandcampBar {
  protected readonly dock = inject(BandcampDock);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly srcCache = new WeakMap<BandcampMedia, SafeResourceUrl>();
  private frameRequest?: number;

  constructor() {
    // Follow the slot while a player is docked
    afterRenderEffect(() => {
      const docked = this.dock.docked();
      const mode = docked ? this.dock.modeOf(docked.media) : undefined;
      this.dock.players().forEach(media => this.dock.modeOf(media));
      untracked(() => {
        if (mode === 'docked') this.follow();
        else this.stopFollowing();
        // Floating ones take their place from CSS
        this.host.nativeElement
          .querySelectorAll<HTMLElement>('.frame.floating')
          .forEach(frame => {
            for (const prop of ['top', 'left', 'width'] as const) frame.style[prop] = '';
          });
      });
    });

    if (typeof window !== 'undefined') {
      const onBlur = () => setTimeout(() => this.noticeFocus());
      window.addEventListener('blur', onBlur);
      inject(DestroyRef).onDestroy(() => {
        window.removeEventListener('blur', onBlur);
        this.stopFollowing();
      });
    }
  }

  protected src(media: BandcampMedia): SafeResourceUrl {
    let src = this.srcCache.get(media);
    if (!src) {
      src = this.sanitizer.bypassSecurityTrustResourceUrl(media.embedUrl);
      this.srcCache.set(media, src);
    }
    return src;
  }

  /** The mouse left a player: take the focus back, so the next click is noticed. */
  protected release(): void {
    if (this.focusedIndex() !== undefined) window.focus();
  }

  private noticeFocus(): void {
    const index = this.focusedIndex();
    const media = index === undefined ? undefined : this.dock.players()[index];
    if (media) this.dock.activated(media);
  }

  /** Index (in dock.players()) of the iframe that has the focus. */
  private focusedIndex(): number | undefined {
    const focused = document.activeElement;
    if (!(focused instanceof HTMLIFrameElement)) return undefined;
    if (!this.host.nativeElement.contains(focused)) return undefined;
    const index = Number(focused.dataset['index']);
    return Number.isInteger(index) ? index : undefined;
  }

  private follow(): void {
    if (this.frameRequest !== undefined || typeof requestAnimationFrame === 'undefined')
      return;
    const step = () => {
      const docked = this.dock.docked();
      const frame = this.host.nativeElement.querySelector<HTMLElement>('.frame.docked');
      if (docked && frame) {
        const rect = docked.slot.getBoundingClientRect();
        const style = frame.style;
        const top = `${rect.top + window.scrollY}px`;
        const left = `${rect.left + window.scrollX}px`;
        if (style.top !== top) style.top = top;
        if (style.left !== left) style.left = left;
        if (style.width !== `${rect.width}px`) style.width = `${rect.width}px`;
      }
      this.frameRequest = requestAnimationFrame(step);
    };
    step();
  }

  private stopFollowing(): void {
    if (this.frameRequest !== undefined) cancelAnimationFrame(this.frameRequest);
    this.frameRequest = undefined;
  }
}
