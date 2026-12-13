import {
  afterRenderEffect,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  untracked,
} from '@angular/core';
import { BandcampDock, BandcampMedia } from '../bandcamp';
import { clearPlacement, followSlot } from '../follow-slot';
import { IframeFocus } from '../iframe-focus';
import { injectTrustedSrc } from '../trusted-src';

/**
 * Shows the BandcampDock's players: on top of the slot in the album details (absolute, in
 * page coordinates, so it scrolls along), or fixed in the bottom right corner below the
 * floating video. The iframes stay in this element the whole time.
 *
 * Clicks inside a cross-origin player can't be seen; the page only notices that its window
 * lost the focus to one of these iframes (IframeFocus). That counts as "this player plays".
 */
@Component({
  selector: 'app-bandcamp-bar',
  templateUrl: './bandcamp-bar.html',
  styleUrl: './bandcamp-bar.scss',
})
export class BandcampBar {
  protected readonly dock = inject(BandcampDock);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly src = injectTrustedSrc((media: BandcampMedia) => media.embedUrl);
  private stopFollowing: () => void = () => undefined;

  constructor() {
    // Follow the slot while a player is docked
    afterRenderEffect(() => {
      const docked = this.dock.docked();
      const mode = docked ? this.dock.modeOf(docked.media) : undefined;
      this.dock.players().forEach(media => this.dock.modeOf(media));
      untracked(() => {
        this.stopFollowing();
        this.stopFollowing = () => undefined;
        if (mode === 'docked') {
          this.stopFollowing = followSlot(
            () => this.host.nativeElement.querySelector<HTMLElement>('.frame.docked'),
            () => this.dock.docked()?.slot,
          );
        }
        // Floating ones take their place from CSS
        this.host.nativeElement
          .querySelectorAll<HTMLElement>('.frame.floating')
          .forEach(clearPlacement);
      });
    });

    // A click into one of these players: it becomes the active one
    inject(IframeFocus).onClick(iframe => {
      if (!this.host.nativeElement.contains(iframe)) return;
      const index = Number(iframe.dataset['index']);
      const media = Number.isInteger(index) ? this.dock.players()[index] : undefined;
      if (media) this.dock.activated(media);
    });
    inject(DestroyRef).onDestroy(() => this.stopFollowing());
  }
}
