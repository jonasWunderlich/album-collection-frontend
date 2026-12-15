import { inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

/**
 * The iframe address of a player medium, marked as trusted once per medium object: the same
 * object keeps the same value, so the iframe isn't reloaded; a new object gets a new iframe.
 * Only for addresses built here from ids (youtube-nocookie.com, bandcamp.com), never for
 * links from the data. Call it in an injection context.
 */
export function injectTrustedSrc<T extends object>(
  url: (media: T) => string,
): (media: T) => SafeResourceUrl {
  const sanitizer = inject(DomSanitizer);
  const cache = new WeakMap<T, SafeResourceUrl>();
  return media => {
    let src = cache.get(media);
    if (!src) {
      src = sanitizer.bypassSecurityTrustResourceUrl(url(media));
      cache.set(media, src);
    }
    return src;
  };
}
