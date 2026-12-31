import { Album, AlbumDetail } from '../api';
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
export function albumLinksOf(album: Album | AlbumDetail): AlbumLink[] {
  const own = [album.urlAlbum, album.urlWikipedia].filter((url): url is string => !!url);
  // The details bring more links (Rate Your Music, Spotify, …): a search link becomes direct.
  const detailUrls = detailLinksOf(album).map(link => link.url);
  const term = searchTermOf(album);
  const links: AlbumLink[] = [];

  for (const portal of PORTALS) {
    const direct = [...own, ...detailUrls].find(url =>
      portal.host.test(hostOf(url) ?? ''),
    );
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

/** Preview image of a YouTube embed address (one video, not a playlist), or undefined. */
export function youtubeThumbnailUrl(embedUrl: string | undefined): string | undefined {
  const id = embedUrl && /\/embed\/([\w-]{6,})(?:[?#]|$)/.exec(embedUrl)?.[1];
  return id && id !== 'videoseries'
    ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
    : undefined;
}

/** Display names of the portals in the album details' `links` list. */
const LINK_PORTAL_NAMES: Record<string, string> = {
  rateyourmusic: 'Rate Your Music',
  allmusic: 'AllMusic',
  wikidata: 'Wikidata',
  wikipedia: 'Wikipedia',
  discogs: 'Discogs',
  discogsMaster: 'Discogs Master',
  musicbrainz: 'MusicBrainz',
  bandcamp: 'Bandcamp',
  youtube: 'YouTube',
  spotify: 'Spotify',
  appleMusic: 'Apple Music',
  lastfm: 'Last.fm',
};

/** The details' `links` with a usable address, each with a display label ("Wikipedia (de)"). */
function detailLinksOf(album: Album | AlbumDetail): { label: string; url: string }[] {
  const links = 'links' in album && Array.isArray(album.links) ? album.links : [];
  return links
    .filter(link => !!link.url && /^https?:\/\//.test(link.url))
    .map(link => {
      const portal = link.portal ?? '';
      const name = LINK_PORTAL_NAMES[portal] ?? (portal || hostOf(link.url) || 'Link');
      return { label: link.lang ? `${name} (${link.lang})` : name, url: link.url! };
    });
}

/**
 * The details' links that the portal pills (albumLinksOf) don't show yet, sorted by label;
 * shown behind "+N mehr".
 */
export function moreAlbumLinksOf(album: AlbumDetail): AlbumLink[] {
  const shown = new Set(albumLinksOf(album).map(link => link.url));
  const seen = new Set<string>();
  return detailLinksOf(album)
    .filter(link => !shown.has(link.url) && !seen.has(link.url) && seen.add(link.url))
    .sort((a, b) => a.label.localeCompare(b.label))
    .map(link => ({ ...link, direct: true }));
}

/** A video the player can show: its embed address with title and length, if known. */
export interface AlbumVideo {
  embedUrl: string;
  url: string;
  title?: string;
  /** Seconds. */
  duration?: number;
}

/**
 * The album's videos for the player: the list's `urlVideo` first, then the details' `videos`;
 * only YouTube, each video once.
 */
export function albumVideosOf(album: Album | AlbumDetail): AlbumVideo[] {
  const candidates: { url?: string; title?: string; duration?: number }[] = [
    { url: album.urlVideo },
    ...('videos' in album && Array.isArray(album.videos) ? album.videos : []),
  ];
  const videos: AlbumVideo[] = [];
  for (const candidate of candidates) {
    const embedUrl = youtubeEmbedUrl(candidate.url);
    if (!embedUrl) continue;
    const known = videos.find(video => video.embedUrl === embedUrl);
    if (known) {
      // The list only knows the address; title and length come with the details
      known.title ??= candidate.title?.trim() || undefined;
      known.duration ??= candidate.duration;
      continue;
    }
    videos.push({
      embedUrl,
      url: candidate.url!,
      title: candidate.title?.trim() || undefined,
      duration: candidate.duration,
    });
  }
  return videos;
}
