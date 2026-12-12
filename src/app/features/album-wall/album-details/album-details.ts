import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { Album, AlbumDetail } from '../../../api';
import { AlbumDetailLoader } from '../../../shared/album-detail-query';
import {
  albumLinksOf,
  albumVideosOf,
  artistsOf,
  moreAlbumLinksOf,
  youtubeThumbnailUrl,
} from '../../../shared/album-links';
import { hdCoverUrl } from '../../../shared/cover-hd';
import { loadState } from '../../../shared/query';
import { ratingLabel } from '../../../shared/rating-label';
import { showMore } from '../../../shared/show-more';
import { LoadError } from '../../../ui/load-error/load-error';
import { LoadingBar } from '../../../ui/loading-bar/loading-bar';
import { MoreToggle } from '../../../ui/more-toggle/more-toggle';
import { SmoothHeight } from '../../../ui/smooth-height/smooth-height';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { AlbumFilter, FlagKey } from '../../filter/types';
import { BandcampDock, bandcampEmbedUrl } from '../../player/bandcamp';
import { FloatingPlayer } from '../../player/floating-player';
import { AlbumDetailSections } from '../album-detail-sections/album-detail-sections';

/** The yes/no marks of an album, each a link to all albums with that mark. */
const MARKS: [key: FlagKey & keyof Album, label: string][] = [
  ['fan', 'Fan'],
  ['favorite', 'Favorite'],
  ['owned', 'In my collection'],
  ['wishlist', 'Wishlist'],
  ['tino', "Tino's Tip"],
  ['wire', 'The Wire'],
  ['reissue', 'Reissue'],
];

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const MONTH_FORMAT = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
});

/** "12 May 2024" for a full date, "May 2024" for a month, the text as it is otherwise. */
export function formatDate(value: string | undefined): string | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  const full = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (full)
    return DATE_FORMAT.format(new Date(Date.UTC(+full[1], +full[2] - 1, +full[3])));
  const month = /^(\d{4})-(\d{2})$/.exec(text);
  if (month) return MONTH_FORMAT.format(new Date(Date.UTC(+month[1], +month[2] - 1, 1)));
  return text;
}

/** Video length in seconds → "3:05". */
function videoLength(seconds: number | undefined): string | undefined {
  if (typeof seconds !== 'number' || seconds <= 0) return undefined;
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

/**
 * The details of one album, opened with a click on a tile: they fold out in the grid
 * row below the tile. Left the album's infos, linked like on the tile, and links to music
 * portals; right the YouTube video, or the cover when there is none. The video itself plays
 * in the page's one player (FloatingPlayer): here is only its place with a preview image;
 * a started video docks on it and floats on when it scrolls away or the details close.
 *
 * Shows the album of the list at once and loads the rest (GET /albums/{year}/{stem}) in
 * the meantime: type and pressing country join the facts, more links and videos the links
 * and the player (arrows), and the sections (tracklist, credits, texts, reviews, notes)
 * fold out below. What is already there doesn't move.
 */
@Component({
  selector: 'app-album-details',
  imports: [
    AlbumDetailSections,
    FilterLink,
    LoadError,
    LoadingBar,
    MoreToggle,
    SmoothHeight,
  ],
  templateUrl: './album-details.html',
  styleUrl: './album-details.scss',
  host: {
    role: 'region',
    '[attr.aria-label]': '"Details: " + (album().title ?? "")',
  },
})
export class AlbumDetails {
  protected readonly player = inject(FloatingPlayer);
  private readonly bandcamp = inject(BandcampDock);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly loader = inject(AlbumDetailLoader);

  readonly album = input.required<Album>();
  readonly closed = output<void>();

  /** The album with all details; the list's album stands in until they are loaded. */
  private readonly detailQuery = injectQuery(() => ({
    ...this.loader.options(this.album().key),
    placeholderData: this.album() as AlbumDetail,
  }));

  /** The list's album at first, the whole details once loaded. */
  protected readonly detail = computed(
    (): AlbumDetail => this.detailQuery.data() ?? (this.album() as AlbumDetail),
  );
  /** Whether the details (not only the list's album) are there. */
  protected readonly detailLoaded = computed(
    () => this.detailQuery.isSuccess() && !this.detailQuery.isPlaceholderData(),
  );
  private readonly detailState = loadState(this.detailQuery);
  protected readonly loadingDetail = computed(
    () => this.detailQuery.isFetching() && this.detailQuery.isPlaceholderData(),
  );
  protected readonly detailFailed = this.detailState.failed;
  protected retryDetail(): void {
    this.detailState.retry();
  }

  /** Fold-out animation, only the first time (moving to the next album keeps the panel). */
  protected readonly opening = signal(true);
  /** The cover failed to load; starts over for another album. */
  protected readonly coverFailed = linkedSignal({
    source: () => this.album().urlCover,
    computation: () => false,
  });
  /** The high-resolution cover (AVIF on the server), once it has loaded in the background. */
  private readonly hdCover = computed(() => hdCoverUrl(this.album().urlCover));
  private readonly hdCoverReady = signal<string | undefined>(undefined);
  /** The small tile cover first (already cached), swapped for the high-resolution one once loaded. */
  protected readonly coverSrc = computed(() => {
    const hd = this.hdCover();
    return hd && this.hdCoverReady() === hd ? hd : this.album().urlCover;
  });

  protected readonly artists = computed(() => artistsOf(this.detail()));
  protected readonly links = computed(() => albumLinksOf(this.detail()));
  /** The details' other links (AllMusic, Wikidata, …), behind "+N mehr". */
  protected readonly moreLinks = showMore(
    computed(() => (this.detailLoaded() ? moreAlbumLinksOf(this.detail()) : [])),
    () => 0,
    0,
  );
  protected readonly marks = computed(() =>
    MARKS.filter(([key]) => this.album()[key]).map(([key, label]) => ({
      label,
      params: { [key]: true } as Partial<AlbumFilter>,
    })),
  );
  protected readonly releaseDate = computed(() => {
    const { releaseDate, releaseYear } = this.album();
    // Only when it says more than the year
    return releaseDate && releaseDate.trim() !== String(releaseYear ?? '')
      ? formatDate(releaseDate)
      : undefined;
  });
  protected readonly firstRelease = computed(() => {
    const { firstReleaseDate, releaseDate, releaseYear } = this.album();
    const first = firstReleaseDate?.trim();
    if (!first || first === releaseDate?.trim() || first === String(releaseYear ?? '')) {
      return undefined;
    }
    return formatDate(first);
  });
  protected readonly added = computed(() => formatDate(this.album().addedDate));
  protected readonly lastPlayed = computed(() => formatDate(this.album().lastPlayedDate));
  protected readonly ratingText = computed(() => {
    const rating = this.album().rating;
    return typeof rating === 'number' && rating > 0 ? ratingLabel(rating) : undefined;
  });

  /** The list's video first, then the ones the details bring; arrows step through them. */
  protected readonly videos = computed(() => albumVideosOf(this.detail()));
  /**
   * The video shown here: the one the player plays when it is this album's, else the first;
   * kept while the details load more videos.
   */
  protected readonly videoIndex = linkedSignal<{ key?: string; count: number }, number>({
    source: () => ({
      key: this.album().key ?? this.album().urlCover,
      count: this.videos().length,
    }),
    computation: (source, previous) => {
      if (previous && previous.source.key === source.key) return previous.value;
      const media = untracked(this.player.media);
      if (media?.albumKey !== this.album().key) return 0;
      return Math.max(
        0,
        this.videos().findIndex(video => video.embedUrl === media?.embedUrl),
      );
    },
  });
  protected readonly video = computed(() => {
    const videos = this.videos();
    return videos[Math.min(this.videoIndex(), videos.length - 1)];
  });
  /** The player shows this video: it lies on the slot (or floats away from it). */
  protected readonly videoInPlayer = computed(() =>
    this.player.isPlaying(this.album().key, this.video()?.embedUrl),
  );
  protected readonly videoThumbnail = computed(() =>
    youtubeThumbnailUrl(this.video()?.embedUrl),
  );
  private readonly videoSlot = viewChild<ElementRef<HTMLElement>>('videoSlot');

  /** "Title · 3:05" under the player, when there are several videos. */
  protected readonly videoCaption = computed(() => {
    const video = this.video();
    return [video?.title, videoLength(video?.duration)].filter(Boolean).join(' · ');
  });

  /** Bandcamp's player for this album, once the details brought its Bandcamp id. */
  protected readonly bandcampEmbed = computed(() =>
    bandcampEmbedUrl(this.detail().bandcamp),
  );
  protected readonly bandcampLoaded = computed(() =>
    this.bandcamp.isLoaded(this.album().key),
  );

  /**
   * Click on the album title: loads the album into the Bandcamp player (it pauses the video).
   * Cmd/Ctrl/Shift-click keeps opening Bandcamp's page.
   */
  protected playBandcamp(event: MouseEvent): void {
    const embedUrl = this.bandcampEmbed();
    const key = this.album().key;
    if (!embedUrl || !key) return;
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    // Already in the bar: leave it as it is (loading it again would stop it)
    if (!this.bandcamp.isLoaded(key)) {
      this.bandcamp.play({ albumKey: key, title: this.album().title, embedUrl });
    }
  }

  /** Starts the shown video in the player; it replaces whatever plays. */
  protected startVideo(): void {
    const video = this.video();
    const slot = this.videoSlot()?.nativeElement;
    const key = this.album().key;
    if (!video || !slot || !key) return;
    this.player.play(
      {
        kind: 'youtube',
        embedUrl: video.embedUrl,
        albumKey: key,
        title: this.album().title,
      },
      slot,
    );
  }

  protected stepVideo(delta: number): void {
    const count = this.videos().length;
    if (count < 2) return;
    // Playing here: the next one plays right away
    const keepPlaying = this.videoInPlayer() && this.player.playback() === 'playing';
    this.videoIndex.update(index => (Math.min(index, count - 1) + delta + count) % count);
    if (keepPlaying) this.startVideo();
  }

  /** City with its state, e.g. "Los Angeles, CA". */
  protected readonly cityLabel = computed(() => {
    const { city, state } = this.detail();
    return [city?.trim(), state?.trim()].filter(Boolean).join(', ');
  });

  constructor() {
    // Load the high-resolution cover in the background; without one the small cover stays.
    effect(onCleanup => {
      const url = this.hdCover();
      // Only when the cover is shown (not behind a video)
      if (!url || this.video() || typeof Image === 'undefined') return;
      const image = new Image();
      image.onload = () => this.hdCoverReady.set(url);
      image.src = url;
      onCleanup(() => {
        image.onload = null;
      });
    });
    // The player shows this video: dock it on the slot, release it when it goes
    effect(onCleanup => {
      const slot = this.videoSlot()?.nativeElement;
      if (!slot || !this.videoInPlayer()) return;
      untracked(() => this.player.attach(slot));
      onCleanup(() => this.player.detach(slot));
    });
    // Whenever another album opens: bring the panel, and the tile row above it, into view.
    afterRenderEffect(() => {
      this.album();
      untracked(() => this.scrollIntoView());
    });
  }

  protected onAnimationEnd(event: AnimationEvent): void {
    if (event.target === event.currentTarget) this.opening.set(false);
  }

  private scrollIntoView(): void {
    const el = this.host.nativeElement;
    if (typeof window === 'undefined' || typeof window.scrollBy !== 'function') return;
    const top = el.getBoundingClientRect().top;
    // The full height, also while the panel is still folding out
    const height = el.querySelector('.inner')?.scrollHeight ?? el.offsetHeight;
    const tile = el.previousElementSibling as HTMLElement | null;
    const gap = 12;
    const rowHeight = (tile?.offsetHeight ?? 0) + gap;
    // The tile row stays visible above the panel as long as the whole panel still fits below
    const wantedTop = Math.max(
      gap,
      Math.min(rowHeight, window.innerHeight - height - gap),
    );
    const visible = top >= wantedTop - 1 && top + height <= window.innerHeight;
    if (visible) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: top - wantedTop, behavior: reduced ? 'auto' : 'smooth' });
  }
}
