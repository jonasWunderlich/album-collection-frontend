import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { IframeFocus } from '../../player/iframe-focus';
import { playerSrc } from '../../player/player-host/player-host';
import { injectTrustedSrc } from '../../player/trusted-src';
import {
  YoutubeApiLoader,
  YoutubePlayer,
  YT_STATE,
  YT_UNPLAYABLE,
} from '../../player/youtube-api';
import { AlbumMedia } from '../album-media';
import { QueuePlayer } from '../queue-player';

/** Without an answer from the YouTube API by then, a started video counts as playing. */
const API_TIMEOUT_MS = 5000;

/** The id of a single video; undefined for a playlist, which needs its own iframe. */
export function singleVideoId(media: AlbumMedia | undefined): string | undefined {
  if (media?.kind !== 'youtube') return undefined;
  return /\/embed\/([\w-]{6,})$/.exec(media.embedUrl)?.[1];
}

/**
 * The address that starts by itself. For Bandcamp with a switch that is not documented, found
 * in its player's code (checked 2026-12-30; `autoplay=1` does nothing). If it goes away, the
 * player waits for a click.
 */
export function autoplaySrc(media: AlbumMedia, origin: string | undefined): string {
  return media.kind === 'youtube'
    ? playerSrc({ embedUrl: media.embedUrl }, origin)
    : `${media.embedUrl}facebook.com=1/`;
}

/**
 * The player of the queue: one iframe, a YouTube video or Bandcamp's player. Stays in place
 * while the queue window grows and shrinks; moving the iframe would reload it.
 *
 * A video that follows another one loads in the same iframe: browsers that only allow sound
 * after a click, Safari above all, let a player that already played go on.
 */
@Component({
  selector: 'app-media-player',
  templateUrl: './media-player.html',
  styleUrl: './media-player.scss',
  host: {
    '[class.bandcamp]': "media().kind === 'bandcamp'",
    '(window:message)': 'onMessage($event)',
  },
})
export class MediaPlayer {
  private readonly queue = inject(QueuePlayer);
  private readonly api = inject(YoutubeApiLoader);
  private readonly iframe = viewChild<ElementRef<HTMLIFrameElement>>('iframe');

  readonly media = input.required<AlbumMedia>();
  readonly label = input('');

  private youtube?: YoutubePlayer;
  /** The player in the iframe has reported something: it takes orders. */
  private heard = false;
  /** What the iframe shows now. */
  private loaded?: AlbumMedia;

  /** What the iframe was made for: the first of the videos it has shown. */
  private readonly framed = linkedSignal<AlbumMedia, AlbumMedia>({
    source: this.media,
    computation: (media, previous) =>
      previous && this.heard && singleVideoId(media) && singleVideoId(previous.value)
        ? previous.value
        : media,
  });
  /** One entry, so that a new iframe replaces the old one. */
  protected readonly frames = computed(() => [this.framed()]);
  protected readonly src = injectTrustedSrc((media: AlbumMedia) =>
    autoplaySrc(media, typeof location === 'undefined' ? undefined : location.origin),
  );

  constructor() {
    this.queue.connect({
      play: () => this.youtube?.playVideo?.(),
      pause: () => this.youtube?.pauseVideo?.(),
    });

    // A new iframe with a video: listen to it
    afterRenderEffect(onCleanup => {
      const media = this.framed();
      const iframe = this.iframe()?.nativeElement;
      if (!iframe) return;
      this.loaded = media;
      this.heard = false;
      if (media.kind !== 'youtube') return;
      let done = false;
      const timer = setTimeout(() => {
        if (!this.heard) this.queue.setPlayback('playing');
      }, API_TIMEOUT_MS);
      void this.api.load().then(api => {
        if (done || !api) return;
        this.youtube = new api.Player(iframe, {
          events: {
            onStateChange: event => this.onState(event.data),
            onError: event => {
              if (YT_UNPLAYABLE.includes(event.data)) this.queue.failed();
            },
          },
        });
      });
      onCleanup(() => {
        done = true;
        clearTimeout(timer);
        this.youtube?.destroy?.();
        this.youtube = undefined;
      });
    });

    // The next video in the same iframe
    afterRenderEffect(() => {
      const media = this.media();
      if (media === this.loaded || media === this.framed()) return;
      this.loaded = media;
      this.youtube?.loadVideoById?.(singleVideoId(media)!);
    });

    // A click into Bandcamp's player: it may be a pause
    inject(IframeFocus).onClick(iframe => {
      if (iframe === this.iframe()?.nativeElement && this.media().kind === 'bandcamp') {
        this.queue.setPlayback('unknown');
      }
    });
  }

  /** The only thing Bandcamp's player tells: it has loaded. */
  protected onMessage(event: MessageEvent): void {
    if (
      event.origin === 'https://bandcamp.com' &&
      event.data === 'playerinited' &&
      event.source === this.iframe()?.nativeElement.contentWindow
    ) {
      this.queue.setPlayback('playing');
    }
  }

  private onState(state: number): void {
    this.heard = true;
    if (state === YT_STATE.PLAYING) this.queue.setPlayback('playing');
    else if (state === YT_STATE.PAUSED) this.queue.setPlayback('paused');
    else if (state === YT_STATE.ENDED && this.isOver()) this.queue.ended();
  }

  /** Not the end of the video before, reported while this one loads, nor within a playlist. */
  private isOver(): boolean {
    if (this.queue.playback() === 'loading') return false;
    const last = (this.youtube?.getPlaylist?.()?.length ?? 0) - 1;
    return (this.youtube?.getPlaylistIndex?.() ?? last) >= last;
  }
}
