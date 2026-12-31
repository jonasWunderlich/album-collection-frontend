import { Injectable } from '@angular/core';
import { isPlayerUrl } from './album-media';
import { AlbumRef, PlayedAlbum, QueueItem } from './queue-model';

/** What survives a reload. */
export interface StoredLibrary {
  saved: AlbumRef[];
  queue: QueueItem[];
  played: PlayedAlbum[];
  /** Queue shown per album (true) or per video. */
  byAlbum: boolean;
}

const STORAGE_KEY = 'album_library';

/**
 * Keeps the saved albums, the queue and the played albums in this browser. The only place that knows where:
 * localStorage, because a cookie holds about 4 KB and is sent with every request.
 */
@Injectable({ providedIn: 'root' })
export class LibraryStorage {
  read(): StoredLibrary {
    try {
      return parse(localStorage.getItem(STORAGE_KEY));
    } catch {
      return parse(null);
    }
  }

  write(library: StoredLibrary): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    } catch {
      // Full or switched off (private window): the lists work until the page closes
    }
  }

  /** Calls `changed` when another tab saved something; returns the function that stops it. */
  watch(changed: (library: StoredLibrary) => void): () => void {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) changed(parse(event.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }
}

/** Reads the stored text and drops whatever isn't usable. */
export function parse(text: string | null): StoredLibrary {
  let data: Partial<StoredLibrary> | null = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Damaged: start over
  }
  const list = <T>(value: unknown): T[] => (Array.isArray(value) ? value : []);
  return {
    saved: list<AlbumRef>(data?.saved).filter(isAlbum),
    queue: list<QueueItem>(data?.queue).filter(
      item =>
        typeof item?.id === 'string' &&
        typeof item.batch === 'string' &&
        isAlbum(item.album) &&
        (!item.media || isPlayerUrl(item.media.kind, item.media.embedUrl)),
    ),
    played: list<PlayedAlbum>(data?.played).filter(
      album => isAlbum(album) && typeof album.playedAt === 'number',
    ),
    byAlbum: data?.byAlbum !== false,
  };
}

function isAlbum(album: AlbumRef | undefined): album is AlbumRef {
  return (
    typeof album?.key === 'string' &&
    typeof album.title === 'string' &&
    typeof album.artist === 'string'
  );
}
