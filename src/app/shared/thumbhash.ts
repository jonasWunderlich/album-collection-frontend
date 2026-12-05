import { thumbHashToDataURL } from 'thumbhash';
import { Album } from '../api';

/** Decoded previews, per hash: the same album shows up again after "back" or another filter. */
const previews = new Map<string, string | undefined>();
const MAX_CACHED = 2000;

/**
 * The album's `thumbHash` (base64, from the crawler) as a tiny blurred image (PNG data URL),
 * shown until the real cover has loaded. Undefined when the album has no hash or it is broken.
 */
export function thumbHashPreview(album: Album): string | undefined {
  const hash = album.thumbHash;
  if (!hash) {
    return undefined;
  }
  if (previews.has(hash)) {
    return previews.get(hash);
  }
  if (previews.size >= MAX_CACHED) {
    previews.clear();
  }
  const preview = decode(hash);
  previews.set(hash, preview);
  return preview;
}

function decode(hash: string): string | undefined {
  try {
    const binary = atob(hash.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return thumbHashToDataURL(bytes);
  } catch {
    return undefined;
  }
}
