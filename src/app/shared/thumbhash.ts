import { thumbHashToAverageRGBA, thumbHashToDataURL } from 'thumbhash';
import { Album } from '../api';

/** What a tile shows while its cover loads. */
export interface ThumbHashPreview {
  /** Tiny blurred image (PNG data URL). */
  readonly url: string;
  /**
   * Average color of the cover. Painted at once, also in the moment before the browser has
   * decoded the preview image (tiles that scroll into view fast on a phone).
   */
  readonly color: string;
}

/**
 * Decoded previews, per hash: the same album shows up again after "back" or another filter.
 * The image object keeps the decoded preview alive, so it is ready when the tile is painted.
 */
const previews = new Map<
  string,
  { preview?: ThumbHashPreview; image?: HTMLImageElement }
>();
const MAX_CACHED = 2000;

/**
 * The album's `thumbHash` (base64, ~24 bytes) as a blurred preview and its average color,
 * shown until the real cover has loaded. Undefined when the album has no hash or it is broken.
 */
export function thumbHashPreview(album: Album): ThumbHashPreview | undefined {
  const hash = album.thumbHash;
  if (!hash) {
    return undefined;
  }
  const cached = previews.get(hash);
  if (cached) {
    return cached.preview;
  }
  if (previews.size >= MAX_CACHED) {
    previews.clear();
  }
  const preview = decode(hash);
  previews.set(hash, { preview, image: preview && predecode(preview.url) });
  return preview;
}

function decode(hash: string): ThumbHashPreview | undefined {
  try {
    const binary = atob(hash.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    const { r, g, b } = thumbHashToAverageRGBA(bytes);
    const channel = (value: number) => Math.round(value * 255);
    return {
      url: thumbHashToDataURL(bytes),
      color: `rgb(${channel(r)} ${channel(g)} ${channel(b)})`,
    };
  } catch {
    return undefined;
  }
}

/** Decodes the preview image ahead of painting, while the tile is still below the screen. */
function predecode(url: string): HTMLImageElement | undefined {
  if (typeof Image === 'undefined') {
    return undefined;
  }
  const image = new Image();
  image.src = url;
  image.decode?.().catch(() => undefined);
  return image;
}
