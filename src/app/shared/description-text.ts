export interface DescriptionText {
  /** Where the text comes from (key in the data, e.g. "wikipedia"); empty when unknown. */
  source: string;
  text: string;
}

/** Text out of a plain string or an object such as { text: "…", lang: "en" }. */
function textOf(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value.trim() || undefined;
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const entry = value as Record<string, unknown>;
    for (const key of ['text', 'content', 'extract', 'summary', 'description', 'value']) {
      const text = entry[key];
      if (typeof text === 'string' && text.trim()) return text.trim();
    }
  }
  return undefined;
}

/** Source name out of an entry like { source: "…", text: "…" }, if it carries one. */
function sourceOf(value: unknown): string | undefined {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const entry = value as Record<string, unknown>;
    for (const key of ['source', 'portal', 'provider']) {
      const source = entry[key];
      if (typeof source === 'string' && source.trim()) return source.trim();
    }
  }
  return undefined;
}

/**
 * All description texts of an artist or label with their source, longest first.
 * Accepts plain text, texts per source ({ "wikipedia": "…", "discogs": { "text": "…" } })
 * and lists of texts ([{ "source": "…", "text": "…" }]). Duplicate texts are dropped.
 */
export function descriptionTexts(description: unknown): DescriptionText[] {
  let entries: [string, unknown][] = [];
  if (typeof description === 'string') {
    entries = [['', description]];
  } else if (Array.isArray(description)) {
    entries = description.map(item => [sourceOf(item) ?? '', item]);
  } else if (description && typeof description === 'object') {
    const ownText = textOf(description);
    entries = ownText
      ? [[sourceOf(description) ?? '', ownText]]
      : Object.entries(description).map(([key, value]) => [
          sourceOf(value) ?? key,
          value,
        ]);
  }
  const seen = new Set<string>();
  return entries
    .map(([source, value]) => ({ source, text: textOf(value) ?? '' }))
    .filter(({ text }) => text !== '' && !seen.has(text) && !!seen.add(text))
    .sort((a, b) => b.text.length - a.text.length);
}

/** Names out of a list that holds plain names or objects with a `name`. */
export function namesOf(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map(item =>
      typeof item === 'string' ? item : (item as { name?: unknown } | null)?.name,
    )
    .filter((name): name is string => typeof name === 'string' && name.trim() !== '');
}

const IMAGE_FIELDS = [
  'imageUrl',
  'urlImage',
  'image',
  'img',
  'thumbnail',
  'thumb',
  'picture',
  'logo',
];

/** URL out of a plain string or an image object (Discogs style: uri / url / resource_url). */
function urlOf(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value.trim() || undefined;
  }
  if (value && typeof value === 'object') {
    const image = value as Record<string, unknown>;
    for (const key of ['uri', 'url', 'resource_url', 'uri150']) {
      const url = image[key];
      if (typeof url === 'string' && url.trim()) return url.trim();
    }
  }
  return undefined;
}

/**
 * Image URL of an artist or label entry. The backend passes the JSON through unchanged, so this
 * accepts the usual field names and a Discogs style `images` list (primary image first).
 */
export function imageUrlOf(
  entry: Record<string, unknown> | undefined,
): string | undefined {
  if (!entry) return undefined;
  for (const field of IMAGE_FIELDS) {
    const url = urlOf(entry[field]);
    if (url) return url;
  }
  const images = entry['images'];
  if (Array.isArray(images) && images.length) {
    const primary = images.find(
      image => (image as { type?: unknown } | null)?.type === 'primary',
    );
    return urlOf(primary ?? images[0]);
  }
  return undefined;
}

/** Fields of an artist or label entry that hold description texts, and the source used for plain text. */
const DESCRIPTION_FIELDS: [field: string, source: string][] = [
  ['description', ''],
  ['descriptions', ''],
  ['profile', 'discogs'],
  ['bio', ''],
];

/** Description texts from all known fields of an entry, longest first, without duplicates. */
export function descriptionTextsOf(
  entry: Record<string, unknown> | undefined,
): DescriptionText[] {
  if (!entry) return [];
  const seen = new Set<string>();
  return DESCRIPTION_FIELDS.flatMap(([field, source]) =>
    descriptionTexts(entry[field]).map(text => ({
      ...text,
      source: text.source || source,
    })),
  )
    .filter(({ text }) => !seen.has(text) && !!seen.add(text))
    .sort((a, b) => b.text.length - a.text.length);
}
