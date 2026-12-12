import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { BandcampDock } from '../bandcamp';
import { FloatingPlayer, Playback, PlayerMedia, PlayerMode } from '../floating-player';
import { YoutubeApiLoader, YoutubePlayer, YT_STATE } from '../youtube-api';

/** Without an answer from the YouTube API by then, a started video counts as playing. */
const API_TIMEOUT_MS = 5000;
const MOVE_MS = 280;

/** The embed address with the API switched on, started at once (the click was the start). */
export function playerSrc(media: PlayerMedia, origin: string | undefined): string {
  const params = new URLSearchParams({
    enablejsapi: '1',
    autoplay: '1',
    playsinline: '1',
  });
  if (origin) params.set('origin', origin);
  return `${media.embedUrl}${media.embedUrl.includes('?') ? '&' : '?'}${params}`;
}

/**
 * Shows the FloatingPlayer: over the video slot of the album details (absolute, in page
 * coordinates, so it scrolls along without lag), or fixed in the bottom right corner above
 * the view buttons. The iframe stays in this element the whole time; between the two places
 * it moves with a short animation (FLIP: jump to the new place, start from the old one).
 */
@Component({
  selector: 'app-player-host',
  host: { '[class.above-bandcamp]': 'bandcamp.floating()' },
  templateUrl: './player-host.html',
  styleUrl: './player-host.scss',
})
export class PlayerHost {
  protected readonly player = inject(FloatingPlayer);
  protected readonly bandcamp = inject(BandcampDock);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly api = inject(YoutubeApiLoader);

  private readonly frame = viewChild<ElementRef<HTMLElement>>('frame');
  private readonly iframe = viewChild<ElementRef<HTMLIFrameElement>>('iframe');

  /** One entry, a new one for each video started: a new video gets a new iframe. */
  protected readonly items = computed(() => {
    const media = this.player.media();
    return media ? [media] : [];
  });
  protected readonly mode = this.player.mode;

  private readonly srcCache = new WeakMap<PlayerMedia, SafeResourceUrl>();
  private youtube?: YoutubePlayer;
  private lastMode: PlayerMode = 'hidden';
  /** Where the player was on screen in the last frame, start of the move animation. */
  private lastRect?: DOMRect;
  private frameRequest?: number;

  constructor() {
    // A new iframe: listen to its play state
    afterRenderEffect(onCleanup => {
      const iframe = this.iframe()?.nativeElement;
      const media = this.player.media();
      if (!iframe || !media) return;
      let done = false;
      const timer = setTimeout(() => {
        if (!done && untracked(this.player.playback) === 'loading') {
          this.player.setPlayback('playing');
        }
      }, API_TIMEOUT_MS);
      void this.api.load().then(api => {
        if (done) return;
        if (!api) {
          clearTimeout(timer);
          this.player.setPlayback('playing');
          return;
        }
        this.youtube = new api.Player(iframe, {
          events: { onStateChange: event => this.onState(event.data) },
        });
      });
      onCleanup(() => {
        done = true;
        clearTimeout(timer);
        this.youtube?.destroy?.();
        this.youtube = undefined;
      });
    });

    // The Bandcamp player started: pause the video
    let pauses = untracked(this.player.pauseRequest);
    afterRenderEffect(() => {
      const count = this.player.pauseRequest();
      if (count === pauses) return;
      pauses = count;
      untracked(() => this.youtube?.pauseVideo?.());
    });

    // Place it whenever the mode changes; follow the slot while docked
    afterRenderEffect(() => {
      const mode = this.mode();
      const frame = this.frame()?.nativeElement;
      untracked(() => this.place(mode, frame));
    });

    inject(DestroyRef).onDestroy(() => this.stopFollowing());
  }

  protected src(media: PlayerMedia): SafeResourceUrl {
    let src = this.srcCache.get(media);
    if (!src) {
      const origin = typeof location === 'undefined' ? undefined : location.origin;
      src = this.sanitizer.bypassSecurityTrustResourceUrl(playerSrc(media, origin));
      this.srcCache.set(media, src);
    }
    return src;
  }

  private onState(state: number): void {
    const map: Partial<Record<number, Playback>> = {
      [YT_STATE.PLAYING]: 'playing',
      [YT_STATE.PAUSED]: 'paused',
      [YT_STATE.ENDED]: 'ended',
    };
    const playback = map[state];
    if (playback) this.player.setPlayback(playback);
  }

  private place(mode: PlayerMode, frame: HTMLElement | undefined): void {
    const previous = this.lastMode;
    this.lastMode = mode;
    if (!frame || mode === 'hidden') {
      this.stopFollowing();
      this.lastRect = undefined;
      return;
    }
    if (mode === 'docked') {
      this.follow(frame);
    } else {
      this.stopFollowing();
      for (const prop of ['top', 'left', 'width', 'height'] as const)
        frame.style[prop] = '';
    }
    const rect = frame.getBoundingClientRect();
    if (previous !== mode && previous !== 'hidden' && this.lastRect) {
      this.animateFrom(frame, this.lastRect, rect);
    }
    this.lastRect = rect;
  }

  /** Keeps the frame on top of the slot, also when the layout around it changes. */
  private follow(frame: HTMLElement): void {
    this.stopFollowing();
    const step = () => {
      const slot = this.player.slot();
      if (slot) {
        const rect = slot.getBoundingClientRect();
        const style = frame.style;
        const top = `${rect.top + window.scrollY}px`;
        const left = `${rect.left + window.scrollX}px`;
        if (style.top !== top) style.top = top;
        if (style.left !== left) style.left = left;
        if (style.width !== `${rect.width}px`) style.width = `${rect.width}px`;
        if (style.height !== `${rect.height}px`) style.height = `${rect.height}px`;
        this.lastRect = rect;
      }
      this.frameRequest = requestAnimationFrame(step);
    };
    if (typeof requestAnimationFrame === 'undefined') return;
    step();
  }

  private stopFollowing(): void {
    if (this.frameRequest !== undefined) cancelAnimationFrame(this.frameRequest);
    this.frameRequest = undefined;
  }

  private animateFrom(frame: HTMLElement, from: DOMRect, to: DOMRect): void {
    if (typeof frame.animate !== 'function' || !to.width || !to.height) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    frame.animate(
      [
        {
          transformOrigin: 'top left',
          transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
        },
        { transformOrigin: 'top left', transform: 'none' },
      ],
      { duration: MOVE_MS, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    );
  }
}
