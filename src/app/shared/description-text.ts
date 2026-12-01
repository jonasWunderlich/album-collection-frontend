/** Picks a readable text out of a description from the backend (plain text or texts per source). */
export function descriptionText(description: unknown): string | undefined {
  if (typeof description === 'string') {
    return description.trim() || undefined;
  }
  if (description && typeof description === 'object') {
    const text = Object.values(description).find(
      (value): value is string => typeof value === 'string' && value.trim() !== '',
    );
    return text?.trim();
  }
  return undefined;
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
