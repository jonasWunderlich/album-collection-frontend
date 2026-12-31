import { AlbumDetail } from '../../api';
import { albumVideosOf } from '../../shared/album-links';
import { parseDuration } from '../../shared/format';

/** Share of the tracks that must have a video for "nearly complete". */
export const COVERED = 0.8;
/**
 * The same for albums from before Bandcamp existed: their Bandcamp links are often wrong
 * (another release, a reissue), so half the tracks are enough.
 */
export const COVERED_OLD = 0.5;
const BANDCAMP_SINCE = 2008;
/** Without a tracklist: this many videos, or this much music, count as an album. */
const ENOUGH_VIDEOS = 6;
const ENOUGH_SECONDS = 25 * 60;

const FULL_ALBUM =
  /\bfull (album|lp|ep|record|stream)\b|\b(complete|entire|whole) album\b/i;

/** Whether the album's YouTube videos cover it (nearly) completely. */
export function youtubeCovers(detail: AlbumDetail): boolean {
  const videos = albumVideosOf(detail);
  if (!videos.length) return false;
  // A playlist address stands for the whole album
  if (videos.some(video => video.embedUrl.includes('list='))) return true;
  if (videos.some(video => FULL_ALBUM.test(video.title ?? ''))) return true;

  const year = yearOf(detail);
  const needed = year !== undefined && year < BANDCAMP_SINCE ? COVERED_OLD : COVERED;
  const tracks = (detail.tracks ?? []).filter(track => track.title?.trim());
  const total = videos.reduce((sum, video) => sum + (video.duration ?? 0), 0);
  if (!tracks.length) return videos.length >= ENOUGH_VIDEOS || total >= ENOUGH_SECONDS;

  const lengths = tracks.map(track => parseDuration(track.duration));
  // One video as long as the album: the whole album in one piece
  if (tracks.length > 1 && lengths.every(length => !!length)) {
    const album = lengths.reduce((sum: number, length) => sum + length!, 0);
    if (videos.some(video => (video.duration ?? 0) >= album * COVERED)) return true;
  }

  // Each video counts for one track: by its title, or by its length when it has no title
  const left = videos.map(video => ({ ...video, words: normalized(video.title) }));
  let covered = 0;
  // Long titles first, so "Love" doesn't take the video of "Love Song"
  const order = tracks
    .map((track, index) => ({ words: normalized(track.title), length: lengths[index] }))
    .sort((a, b) => b.words.length - a.words.length);
  for (const track of order) {
    const match = left.findIndex(video =>
      video.words.trim()
        ? !!track.words.trim() && video.words.includes(track.words)
        : !!track.length &&
          !!video.duration &&
          Math.abs(track.length - video.duration) <= 3,
    );
    if (match < 0) continue;
    left.splice(match, 1);
    covered++;
  }
  return covered / tracks.length >= needed;
}

function yearOf(detail: AlbumDetail): number | undefined {
  const first = /^\d{4}/.exec(detail.firstReleaseDate?.trim() ?? '')?.[0];
  return first ? Number(first) : detail.releaseYear;
}

/** " lexicon devil ": lower case, no accents, brackets or signs, for whole-word search. */
function normalized(title: string | undefined): string {
  const words = (title ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&(amp;)?/g, ' and ')
    .replace(/['’`]/g, '')
    // "Song (Remastered 2009)" is still the song
    .replace(/[([][^)\]]*[)\]]/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return ` ${words} `;
}
