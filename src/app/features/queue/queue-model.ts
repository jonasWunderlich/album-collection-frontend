import { Album, AlbumDetail } from '../../api';
import { artistsOf } from '../../shared/album-links';
import { AlbumMedia } from './album-media';

/** What the lists need to show an album without asking the backend. */
export interface AlbumRef {
  key: string;
  title: string;
  artist: string;
  year?: number;
  cover?: string;
}

/** One entry of the queue: a video, a Bandcamp release, or an album not looked up yet. */
export interface QueueItem {
  id: string;
  /** Shared by all entries that came in with one click; the album view joins them. */
  batch: string;
  album: AlbumRef;
  /** Missing until the album's details are loaded. */
  media?: AlbumMedia;
  /** "2 of 8" within the album. */
  index: number;
  total: number;
}

/** An album the queue has played to its end. */
export interface PlayedAlbum extends AlbumRef {
  /** When, in ms since 1970. */
  playedAt: number;
}

/** Neighbouring entries of one album, shown as one row in the album view. */
export interface QueueGroup {
  batch: string;
  album: AlbumRef;
  items: QueueItem[];
}

export function albumRefOf(album: Album | AlbumDetail): AlbumRef | undefined {
  if (!album.key) return undefined;
  return {
    key: album.key,
    title: album.title?.trim() ?? '',
    artist: artistsOf(album).join(', '),
    year: album.releaseYear,
    cover: album.urlCover,
  };
}

let count = 0;
/** crypto.randomUUID only exists on https; the app also runs on plain http at home. */
export function newId(): string {
  return `${Date.now().toString(36)}-${(count++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** An album before its media are known. */
export function pendingItem(album: AlbumRef): QueueItem {
  const id = newId();
  return { id, batch: id, album, index: 0, total: 1 };
}

/** The entries of an album once its media are known, in place of the pending one. */
export function expandItem(item: QueueItem, media: AlbumMedia[]): QueueItem[] {
  return media.map((entry, index) => ({
    ...item,
    id: index ? newId() : item.id,
    media: entry,
    index,
    total: media.length,
  }));
}

export function groupItems(items: QueueItem[]): QueueGroup[] {
  const groups: QueueGroup[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last?.batch === item.batch) last.items.push(item);
    else groups.push({ batch: item.batch, album: item.album, items: [item] });
  }
  return groups;
}
