/**
 * Address of the high-resolution cover for the album details.
 *
 * The server keeps them next to the small tile covers, in the subfolder `hd/` of the cover folder,
 * with the same year and name but as AVIF: `/cover/1979/germs--gi.webp` → `/cover/hd/1979/germs--gi.avif`.
 * Undefined when the address has no `<year>/<name>.<ext>` at its end.
 */
export function hdCoverUrl(urlCover: string | undefined | null): string | undefined {
  const match = /^(.*?)([^/]+)\/([^/]+)\.[^./]+$/.exec(urlCover?.trim() ?? '');
  if (!match) return undefined;
  const [, base, year, name] = match;
  return `${base}hd/${year}/${name}.avif`;
}
