import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { AlbumDetail, Credit, Review, Track } from '../../../api';
import { decodeEntities, DescriptionText } from '../../../shared/info-entry';
import { showMore } from '../../../shared/show-more';
import { DescriptionCarousel } from '../../../ui/description-carousel/description-carousel';
import { MoreToggle } from '../../../ui/more-toggle/more-toggle';
import { BandcampDock, bandcampEmbedUrl, BandcampMedia } from '../../player/bandcamp';

/** Tracks shown before "+N mehr". */
const TRACK_LIMIT = 12;
/** Credit roles shown before "+N mehr". */
const CREDIT_LIMIT = 8;
/** Characters of a review shown; the rest is on the review's page. */
const REVIEW_PREVIEW_LENGTH = 400;

/** "2:21" or "1:02:03" → seconds; undefined for anything else. */
export function parseDuration(value: string | undefined): number | undefined {
  const parts = value?.trim().split(':');
  if (!parts || parts.length < 2 || parts.length > 3) return undefined;
  if (!parts.every(part => /^\d+$/.test(part))) return undefined;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

/** Seconds → "31:40" or "1:02:03". */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Credits grouped by role, in the order the roles first appear: "Producer: A, B". */
export function creditsByRole(
  credits: Credit[] | undefined,
): { role: string; names: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const credit of credits ?? []) {
    const name = credit.name?.trim().replace(/\s+\(\d+\)$/, '');
    if (!name) continue;
    const role = credit.role?.trim() || 'Other';
    const names = groups.get(role) ?? [];
    if (!names.includes(name)) names.push(name);
    groups.set(role, names);
  }
  return [...groups].map(([role, names]) => ({ role, names }));
}

/** Cuts a text at a word boundary before `length`. */
function shorten(text: string, length: number): string {
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  const space = cut.lastIndexOf(' ');
  return (
    (space > length * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, '') + '…'
  );
}

interface ShownTrack {
  position: string;
  title: string;
  duration: string;
  credits: string;
}

interface ShownReview {
  source: string;
  url?: string;
  rating?: string;
  byline: string;
  text: string;
}

/**
 * The parts of the album details that only GET /albums/{year}/{stem} brings, below the
 * facts: Bandcamp player, tracklist, credits and pressing notes on the left, texts and reviews on the right
 * (one column on small screens). Each part only shows when it has data.
 */
@Component({
  selector: 'app-album-detail-sections',
  imports: [DescriptionCarousel, MoreToggle],
  templateUrl: './album-detail-sections.html',
  styleUrl: './album-detail-sections.scss',
})
export class AlbumDetailSections {
  readonly detail = input.required<AlbumDetail>();

  private readonly dock = inject(BandcampDock);
  private readonly bandcampSlot = viewChild<ElementRef<HTMLElement>>('bandcampSlot');

  /** This album's Bandcamp player, when it has a Bandcamp id. */
  protected readonly bandcamp = computed((): BandcampMedia | undefined => {
    const detail = this.detail();
    const embedUrl = bandcampEmbedUrl(detail.bandcamp);
    return embedUrl && detail.key
      ? { albumKey: detail.key, title: detail.title, embedUrl }
      : undefined;
  });

  constructor() {
    // The player docks on the slot while these details are open
    effect(onCleanup => {
      const slot = this.bandcampSlot()?.nativeElement;
      const media = this.bandcamp();
      if (!slot || !media) return;
      untracked(() => this.dock.attach(media, slot));
      onCleanup(() => this.dock.detach(slot));
    });
  }

  private readonly allTracks = computed((): ShownTrack[] =>
    (this.detail().tracks ?? [])
      .filter((track: Track) => track.title?.trim())
      .map(track => ({
        position: track.position?.trim() ?? '',
        title: decodeEntities(track.title!.trim()),
        duration: track.duration?.trim() ?? '',
        credits: creditsByRole(track.credits)
          .map(group => `${group.role}: ${group.names.join(', ')}`)
          .join(' · '),
      })),
  );
  protected readonly tracks = showMore(this.allTracks, () => TRACK_LIMIT);

  /** "16 tracks · 31:40"; the length only when every track has one. */
  protected readonly tracksSummary = computed(() => {
    const tracks = this.allTracks();
    const seconds = tracks.map(track => parseDuration(track.duration));
    const total = seconds.every(value => value !== undefined)
      ? seconds.reduce((sum: number, value) => sum + value!, 0)
      : 0;
    const count = `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`;
    return total ? `${count} · ${formatDuration(total)}` : count;
  });

  private readonly allCredits = computed(() => creditsByRole(this.detail().credits));
  protected readonly credits = showMore(this.allCredits, () => CREDIT_LIMIT);

  protected readonly bandcampCredits = computed(() =>
    this.detail().bandcampCredits?.trim(),
  );
  protected readonly notes = computed(() => this.detail().notes?.trim());

  /** Wikipedia (German first) and the Bandcamp text, in the carousel of the info boxes. */
  protected readonly texts = computed((): DescriptionText[] => {
    const detail = this.detail();
    const articles = [...(detail.wikipedia ?? [])].sort(
      (a, b) => Number(b.lang === 'de') - Number(a.lang === 'de'),
    );
    const texts: DescriptionText[] = articles
      .map(article => ({
        text: decodeEntities((article.text || article.summary || '').trim()),
        source: 'wikipedia',
        lang: article.lang,
        url: article.url,
        license: article.license,
      }))
      .filter(text => text.text);
    const about = decodeEntities(detail.bandcamp?.about?.trim() ?? '');
    if (about) texts.push({ text: about, source: 'bandcamp' });
    return texts;
  });

  protected readonly reviews = computed((): ShownReview[] =>
    (this.detail().reviews ?? [])
      .filter((review: Review) => review.text?.trim() || review.url)
      .map(review => ({
        source: review.source?.trim() || review.title?.trim() || 'Review',
        url: review.url,
        rating: review.rating
          ? review.ratingMax
            ? `${review.rating}/${review.ratingMax}`
            : review.rating
          : undefined,
        byline: [review.author?.trim(), review.date?.trim()].filter(Boolean).join(' · '),
        text: shorten(decodeEntities(review.text?.trim() ?? ''), REVIEW_PREVIEW_LENGTH),
      })),
  );

  protected readonly hasLeft = computed(
    () =>
      !!this.bandcamp() ||
      this.allTracks().length > 0 ||
      this.allCredits().length > 0 ||
      !!this.bandcampCredits() ||
      !!this.notes(),
  );
  protected readonly hasRight = computed(
    () => this.texts().length > 0 || this.reviews().length > 0,
  );
}
