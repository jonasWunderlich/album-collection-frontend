import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Album } from '../../../api';
import { albumLinksOf, artistsOf, youtubeEmbedUrl } from '../../../shared/album-links';
import { ratingLabel } from '../../../shared/rating-label';
import { FilterLink } from '../../filter/filter-link/filter-link';
import { AlbumFilter, FlagKey } from '../../filter/types';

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

/**
 * The details of one album, opened with Cmd/Ctrl-click on a tile: they fold out in the grid
 * row below the tile. Left the album's infos, linked like on the tile, and links to music
 * portals; right the YouTube video, or the cover when there is none.
 */
@Component({
  selector: 'app-album-details',
  imports: [FilterLink],
  templateUrl: './album-details.html',
  styleUrl: './album-details.scss',
  host: {
    role: 'region',
    '[attr.aria-label]': '"Details: " + (album().title ?? "")',
  },
})
export class AlbumDetails {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly album = input.required<Album>();
  readonly closed = output<void>();

  /** Fold-out animation, only the first time (moving to the next album keeps the panel). */
  protected readonly opening = signal(true);
  /** The cover failed to load; starts over for another album. */
  protected readonly coverFailed = linkedSignal({
    source: () => this.album().urlCover,
    computation: () => false,
  });

  protected readonly artists = computed(() => artistsOf(this.album()));
  protected readonly links = computed(() => albumLinksOf(this.album()));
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
    const { dateFirstRelease, releaseDate, releaseYear } = this.album();
    const first = dateFirstRelease?.trim();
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

  /** Embed address of the video; built from the video id only, never the raw link. */
  protected readonly videoEmbed = computed<SafeResourceUrl | undefined>(() => {
    const url = youtubeEmbedUrl(this.album().urlVideo);
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : undefined;
  });

  constructor() {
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
