import { Album } from '../api';
import { EntryLink } from './info-entry';

/** Artist names of an album: the album artists, or the plain artist field when there are none. */
export function artistsOf(album: Album): string[] {
  const artists = (album.albumArtist ?? []).map(name => name.trim()).filter(Boolean);
  if (artists.length) return artists;
  const artist = album.artist?.trim();
  return artist ? [artist] : [];
}

/** "Artist Title", what a search on a music portal needs to find the album. */
export function searchTermOf(album: Album): string {
  return [...artistsOf(album), album.title?.trim() ?? ''].filter(Boolean).join(' ');
}

interface Portal {
  label: string;
  /** Recognises a link that points straight to this portal. */
  host: RegExp;
  /** Search page for the album, used when the data has no direct link. */
  search: (term: string) => string;
}

/** The portals of the album details, in this order. */
const PORTALS: Portal[] = [
  {
    label: 'Discogs',
    host: /(^|\.)discogs\.com$/,
    search: term =>
      `https://www.discogs.com/search/?q=${encodeURIComponent(term)}&type=all`,
  },
  {
    label: 'Rate Your Music',
    host: /(^|\.)rateyourmusic\.com$/,
    search: term =>
      `https://rateyourmusic.com/search?searchterm=${encodeURIComponent(term)}&searchtype=l`,
  },
  {
    label: 'Spotify',
    host: /(^|\.)spotify\.com$/,
    search: term => `https://open.spotify.com/search/${encodeURIComponent(term)}/albums`,
  },
  {
    label: 'Apple Music',
    host: /(^|\.)music\.apple\.com$/,
    search: term => `https://music.apple.com/search?term=${encodeURIComponent(term)}`,
  },
];

function hostOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return undefined;
  }
}

/** An external album link with whether it goes straight to the album or only to a search. */
export interface AlbumLink extends EntryLink {
  direct: boolean;
}

/**
 * Links to the album on Discogs, Rate Your Music, Spotify and Apple Music: straight to the
 * album when one of the album's links points there, otherwise to the portal's search for
 * "Artist Title". Followed by the album's own links that go elsewhere (Bandcamp, Wikipedia).
 */
export function albumLinksOf(album: Album): AlbumLink[] {
  const own = [album.urlAlbum, album.urlWikipedia].filter((url): url is string => !!url);
  const term = searchTermOf(album);
  const links: AlbumLink[] = [];

  for (const portal of PORTALS) {
    const direct = own.find(url => portal.host.test(hostOf(url) ?? ''));
    if (direct) {
      links.push({ label: portal.label, url: direct, direct: true });
    } else if (term) {
      links.push({ label: portal.label, url: portal.search(term), direct: false });
    }
  }

  const others = own.filter(
    url => !PORTALS.some(portal => portal.host.test(hostOf(url) ?? '')),
  );
  for (const url of others) {
    links.push({ label: ownLinkLabel(url), url, direct: true });
  }
  return links;
}

function ownLinkLabel(url: string): string {
  const host = hostOf(url) ?? '';
  if (host.endsWith('bandcamp.com')) return 'Bandcamp';
  if (host.endsWith('wikipedia.org')) return 'Wikipedia';
  return host.replace(/^www\./, '') || 'Link';
}

/**
 * Embed address of a YouTube link (watch, youtu.be, shorts, embed, playlist), or undefined
 * for anything that isn't YouTube. Uses youtube-nocookie.com.
 */
export function youtubeEmbedUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  const host = parsed.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id: string | null;
  if (host === 'youtu.be') {
    id = parsed.pathname.split('/')[1] ?? null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, first, second] = parsed.pathname.split('/');
    id =
      first === 'watch'
        ? parsed.searchParams.get('v')
        : ['embed', 'shorts', 'live', 'v'].includes(first ?? '')
          ? (second ?? null)
          : null;
  } else {
    return undefined;
  }

  const list = parsed.searchParams.get('list');
  const validId = id && /^[\w-]{6,}$/.test(id) ? id : undefined;
  const validList = list && /^[\w-]+$/.test(list) ? list : undefined;
  if (validId) {
    const query = validList ? `?list=${validList}` : '';
    return `https://www.youtube-nocookie.com/embed/${validId}${query}`;
  }
  if (validList) {
    return `https://www.youtube-nocookie.com/embed/videoseries?list=${validList}`;
  }
  return undefined;
}
