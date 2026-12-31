import { AlbumDetail } from '../../api';
import { albumVideosOf } from '../../shared/album-links';
import { parseDuration } from '../../shared/format';
import { bandcampEmbedUrl } from '../player/bandcamp';
import { youtubeCovers } from './youtube-coverage';

/** One thing a player can play: a YouTube video or a whole Bandcamp release. */
export interface AlbumMedia {
  kind: 'youtube' | 'bandcamp';
  embedUrl: string;
  title?: string;
  /**
   * Seconds, when known. Bandcamp doesn't report its end, so the queue moves on after this
   * time; without it only by hand.
   */
  duration?: number;
}

/**
 * What the queue plays for an album: all its YouTube videos or its Bandcamp player. With both,
 * YouTube when its videos cover (nearly) the whole album, else Bandcamp (youtube-coverage.ts).
 */
export function albumMediaOf(detail: AlbumDetail): AlbumMedia[] {
  const youtube = youtubeOf(detail);
  const bandcamp = bandcampOf(detail);
  if (!youtube.length || !bandcamp.length) return youtube.length ? youtube : bandcamp;
  return youtubeCovers(detail) ? youtube : bandcamp;
}

function youtubeOf(detail: AlbumDetail): AlbumMedia[] {
  return albumVideosOf(detail).map(({ embedUrl, title, duration }) => ({
    kind: 'youtube',
    embedUrl,
    title,
    duration,
  }));
}

function bandcampOf(detail: AlbumDetail): AlbumMedia[] {
  const embedUrl = bandcampEmbedUrl(detail.bandcamp);
  if (!embedUrl) return [];
  return [{ kind: 'bandcamp', embedUrl, title: 'Bandcamp', duration: totalOf(detail) }];
}

/** Length of all tracks; undefined when one is missing, half a sum would cut the album off. */
function totalOf(detail: AlbumDetail): number | undefined {
  const lengths = (detail.tracks ?? [])
    .filter(track => track.title?.trim())
    .map(track => parseDuration(track.duration));
  if (!lengths.length || lengths.some(length => !length)) return undefined;
  return lengths.reduce((sum: number, length) => sum + length!, 0);
}

/**
 * Whether an address read back from the browser's storage is one the players may load: they
 * trust it (trusted-src.ts), so only the addresses built in this app pass.
 */
export function isPlayerUrl(kind: unknown, url: unknown): url is string {
  if (typeof url !== 'string') return false;
  if (kind === 'youtube') {
    return /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]+(\?list=[\w-]+)?$/.test(
      url,
    );
  }
  return (
    kind === 'bandcamp' &&
    /^https:\/\/bandcamp\.com\/EmbeddedPlayer\/(album|track)=\d+\/[\w=/]*$/.test(url)
  );
}
