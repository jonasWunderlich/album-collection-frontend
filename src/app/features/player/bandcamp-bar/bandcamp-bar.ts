import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { BandcampDock, BandcampMedia } from '../bandcamp';

/**
 * Shows the BandcampDock's player, fixed in the bottom right corner below the floating video.
 * A new iframe for each album, and for each stop (a reload is the only way to stop it).
 *
 * Clicks inside the cross-origin player can't be seen; the page only notices that its window
 * lost the focus to this iframe. That counts as "Bandcamp starts". When the mouse leaves the
 * player the focus goes back to the page, so the next click is noticed again.
 */
@Component({
  selector: 'app-bandcamp-bar',
  templateUrl: './bandcamp-bar.html',
  styleUrl: './bandcamp-bar.scss',
})
export class BandcampBar {
  protected readonly dock = inject(BandcampDock);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly iframe = viewChild<ElementRef<HTMLIFrameElement>>('iframe');

  protected readonly items = computed(() => {
    const media = this.dock.media();
    return media ? [media] : [];
  });

  private readonly srcCache = new WeakMap<BandcampMedia, SafeResourceUrl>();

  constructor() {
    if (typeof window === 'undefined') return;
    const onBlur = () =>
      setTimeout(() => {
        const iframe = this.iframe()?.nativeElement;
        if (iframe && document.activeElement === iframe) this.dock.activated();
      });
    window.addEventListener('blur', onBlur);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('blur', onBlur));
  }

  protected src(media: BandcampMedia): SafeResourceUrl {
    let src = this.srcCache.get(media);
    if (!src) {
      src = this.sanitizer.bypassSecurityTrustResourceUrl(media.embedUrl);
      this.srcCache.set(media, src);
    }
    return src;
  }

  /** The mouse left the player: take the focus back, so the next click is noticed. */
  protected release(): void {
    const iframe = this.iframe()?.nativeElement;
    if (iframe && document.activeElement === iframe) window.focus();
  }
}
