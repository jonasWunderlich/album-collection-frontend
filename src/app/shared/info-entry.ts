// Helpers that read artist, label and category entries from the backend. They read fields by
// name, so they take any entry (AlbumArtist, Publisher, Genre, …) and treat every field as optional.

type Entry = Record<string, unknown>;

/** A longer text about an artist or label, e.g. from Wikipedia or Discogs. */
export interface DescriptionText {
  text: string;
  /** Where the text comes from, e.g. "wikipedia"; empty when unknown. */
  source: string;
  lang?: string;
  /** Page the text was taken from. */
  url?: string;
  license?: string;
}

export interface EntryLink {
  label: string;
  url: string;
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function isObject(value: unknown): value is Entry {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** Names out of a list that holds plain names or objects with a `name`, without Discogs' " (5)" suffix. */
export function namesOf(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map(item => (isObject(item) ? str(item['name']) : str(item)))
    .filter((name): name is string => !!name)
    .map(name => name.replace(/\s+\(\d+\)$/, ''));
}

/**
 * The short description (e.g. { "en": "British rock band", "de": "englische Rockband" }),
 * German first, then English, then any other language.
 */
export function taglineOf(description: unknown): string | undefined {
  if (typeof description === 'string') return str(description);
  if (!isObject(description)) return undefined;
  return (
    str(description['de']) ??
    str(description['en']) ??
    Object.values(description).map(str).find(Boolean)
  );
}

/**
 * The longer texts of an entry, longest first, without duplicates: the `about` list
 * ({ portal, lang, title, url, text, license }) plus a Discogs style `profile` or a `bio`.
 */
export function descriptionTextsOf(source: object | undefined): DescriptionText[] {
  const entry = source as Entry | undefined;
  if (!entry) return [];
  const about = Array.isArray(entry['about']) ? entry['about'] : [];
  const texts: DescriptionText[] = about.filter(isObject).map(item => ({
    text: decodeEntities(str(item['text']) ?? ''),
    source: str(item['portal']) ?? str(item['source']) ?? '',
    lang: str(item['lang']),
    url: str(item['url']),
    license: str(item['license']),
  }));
  const profile = decodeEntities(str(entry['profile']) ?? '');
  if (profile) texts.push({ text: profile, source: 'discogs' });
  const bio = decodeEntities(str(entry['bio']) ?? '');
  if (bio) texts.push({ text: bio, source: '' });

  const seen = new Set<string>();
  return texts
    .filter(({ text }) => text !== '' && !seen.has(text) && !!seen.add(text))
    .sort((a, b) => b.text.length - a.text.length);
}

/** Direct image URL for a Wikimedia Commons file page (".../wiki/File:Name.jpg"). */
function commonsImageUrl(pageUrl: string): string | undefined {
  const match = /commons\.wikimedia\.org\/wiki\/File:(.+)$/.exec(pageUrl);
  return match
    ? `https://commons.wikimedia.org/wiki/Special:FilePath/${match[1]}?width=320`
    : undefined;
}

function linksOf(entry: Entry): { portal: string; url: string }[] {
  const links = Array.isArray(entry['links']) ? entry['links'] : [];
  return links
    .filter(isObject)
    .map(link => ({ portal: str(link['portal']) ?? '', url: str(link['url']) ?? '' }))
    .filter(link => link.url !== '');
}

/**
 * Image of an entry: `imageUrl` (or `image` if it is a full URL), a Discogs style `images` list (primary first),
 * otherwise the Wikimedia Commons file from the links.
 */
export function imageUrlOf(source: object | undefined): string | undefined {
  const entry = source as Entry | undefined;
  if (!entry) return undefined;
  // `image` usually holds a path inside the data pipeline ("entities/…/discogs-2.webp") that the
  // frontend can't load, so it only counts when it is a full URL.
  const imageField = str(entry['image']);
  const direct =
    str(entry['imageUrl']) ??
    (imageField && /^https?:\/\//.test(imageField) ? imageField : undefined);
  if (direct) return direct;

  const images = Array.isArray(entry['images']) ? entry['images'].filter(isObject) : [];
  const image = images.find(i => i['type'] === 'primary') ?? images[0];
  const fromImages = image && (str(image['uri']) ?? str(image['url']));
  if (fromImages) return fromImages;

  return linksOf(entry)
    .filter(link => link.portal === 'wikimedia')
    .map(link => commonsImageUrl(link.url))
    .find(Boolean);
}

/** Portals worth a link in the info box, in this order, with their display name. */
const FEATURED_PORTALS: [portal: string, label: string][] = [
  ['wikipedia', 'Wikipedia'],
  ['discogs', 'Discogs'],
  ['musicbrainz', 'MusicBrainz'],
  ['bandcamp', 'Bandcamp'],
  ['website', 'Website'],
];

/**
 * A handful of links out of the (often long) `links` list: one per featured portal, the German
 * Wikipedia before the English one. Falls back to `website`, `bandcamp` and the Discogs id.
 */
export function featuredLinksOf(
  source: object | undefined,
  discogsPath?: 'artist' | 'label',
): EntryLink[] {
  const entry = source as Entry | undefined;
  if (!entry) return [];
  const links = linksOf(entry);
  const result: EntryLink[] = [];
  for (const [portal, label] of FEATURED_PORTALS) {
    const candidates = links.filter(link => link.portal === portal);
    let url: string | undefined =
      candidates.find(link => link.url.includes('//de.'))?.url ?? candidates[0]?.url;
    if (portal === 'website') url = str(entry['website']) ?? url;
    if (!url && portal === 'bandcamp') url = str(entry['bandcamp']);
    if (!url && portal === 'discogs' && discogsPath && entry['discogsId']) {
      url = `https://www.discogs.com/${discogsPath}/${entry['discogsId']}`;
    }
    if (url) result.push({ label, url });
  }
  return result;
}

/** "born 1987" or "1932–2016" for a person. */
export function lifeOf(born: unknown, died: unknown): string | undefined {
  const start = str(String(born ?? ''));
  const end = str(String(died ?? ''));
  if (start && end) return `${start}–${end}`;
  if (start) return `born ${start}`;
  return end ? `died ${end}` : undefined;
}

/** "since 1962" or "1962–1980"; empty when no year is known. */
export function yearsOf(from: unknown, to: unknown): string | undefined {
  const start = str(String(from ?? ''));
  const end = str(String(to ?? ''));
  if (start && end) return `${start}–${end}`;
  if (start) return `since ${start}`;
  return end ? `until ${end}` : undefined;
}

/** Text blocks for showing a text in full: paragraphs and "== Heading ==" lines (Wikipedia). */
export interface TextBlock {
  heading: boolean;
  text: string;
}

export function textBlocks(text: string): TextBlock[] {
  return text
    .split(/\n/)
    .map(line => line.trim())
    .filter(line => line !== '')
    .map(line => {
      const heading = /^=+\s*(.*?)\s*=+$/.exec(line);
      return heading
        ? { heading: true, text: heading[1] }
        : { heading: false, text: line };
    })
    .filter(block => block.text !== '');
}

/** The text without heading lines, for the short preview. */
export function plainText(text: string): string {
  return textBlocks(text)
    .filter(block => !block.heading)
    .map(block => block.text)
    .join(' ');
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#39': "'",
};

/** Decodes the few HTML entities that appear in the data ("Rock &amp; Roll"). */
export function decodeEntities(text: string): string {
  return text.replace(
    /&(amp|lt|gt|quot|apos|#39);/g,
    (_, name: string) => ENTITIES[name],
  );
}

/** One line of a ranking (top artists, labels, cities, …): filter value, display name and album count. */
export interface RankedItem {
  value: string;
  label: string;
  count?: number;
}

/** Placeholder names in the rankings that aren't worth a filter link. */
export const SKIPPED_ARTISTS = ['Various', 'Various Artists'];
export const SKIPPED_LABELS = ['Not On Label'];

/**
 * Entries of a ranking list ({ name | code, albums }) in their given order, entities decoded and
 * duplicates dropped. Names in `skip` ("Various", "Not On Label") are left out.
 */
export function rankingOf(list: unknown, skip: string[] = []): RankedItem[] {
  if (!Array.isArray(list)) return [];
  const skipped = new Set(skip.map(name => name.toLowerCase()));
  const seen = new Set<string>();
  return list
    .map((item): RankedItem | undefined => {
      const raw = isObject(item)
        ? (str(item['name']) ?? str(item['code']) ?? str(item['nameDe']))
        : str(item);
      if (!raw) return undefined;
      const value = decodeEntities(raw);
      const label = isObject(item) ? (str(item['nameDe']) ?? value) : value;
      const albums = isObject(item) ? item['albums'] : undefined;
      return { value, label, count: typeof albums === 'number' ? albums : undefined };
    })
    .filter((item): item is RankedItem => {
      if (!item) return false;
      const key = item.value.toLowerCase();
      return !skipped.has(key) && !seen.has(key) && !!seen.add(key);
    });
}

/**
 * An artist's or label's genres and styles as two lists for the info box. A style that is
 * also a genre ("Rock" / "rock") only shows up once, as genre.
 */
export function genresAndStylesOf(source: object | undefined): {
  genres: RankedItem[];
  styles: RankedItem[];
} {
  const entry = source as Entry | undefined;
  const seen = new Set<string>();
  // The filter value stays as stored in the data, only the label is decoded
  const list = (field: string): RankedItem[] =>
    (Array.isArray(entry?.[field]) ? (entry[field] as unknown[]) : [])
      .map(str)
      .filter((value): value is string => !!value)
      .map(value => ({ value, label: decodeEntities(value) }))
      .filter(item => {
        const key = item.label.toLowerCase();
        return !seen.has(key) && !!seen.add(key);
      });
  const genres = list('genres');
  return { genres, styles: list('styles') };
}

/** One bar of the albums-per-decade chart. */
export interface DecadeBar {
  /** Start year, the value of the decade filter (1990 for "1990s"). */
  decade: number;
  label: string;
  count: number;
  /** Bar height relative to the biggest decade, 0–1. */
  ratio: number;
}

/** Albums per decade ({ "1990s": 26 }) as bars, oldest first. */
export function decadeBarsOf(decades: unknown): DecadeBar[] {
  if (!isObject(decades)) return [];
  const entries = Object.entries(decades)
    .map(([label, count]) => ({
      label,
      decade: parseInt(label, 10),
      count: Number(count),
    }))
    .filter(
      ({ decade, count }) =>
        Number.isFinite(decade) && Number.isFinite(count) && count > 0,
    )
    .sort((a, b) => a.decade - b.decade);
  const max = Math.max(0, ...entries.map(entry => entry.count));
  return entries.map(entry => ({ ...entry, ratio: max ? entry.count / max : 0 }));
}
