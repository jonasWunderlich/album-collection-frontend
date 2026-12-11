import { Album } from '../../api';

/** One cell of the album grid: a tile, or the details that open below a row. */
export type WallCell =
  { kind: 'tile'; album: Album; index: number } | { kind: 'details'; album: Album };

/**
 * Index of the last tile in the row of the tile at `index`. `offset` counts the cells in front
 * of the first tile (the back button).
 */
export function rowEndIndex(
  index: number,
  columns: number,
  offset: number,
  count: number,
): number {
  const cols = Number.isFinite(columns) && columns >= 1 ? Math.floor(columns) : 1;
  const row = Math.floor((index + offset) / cols);
  return Math.min((row + 1) * cols - 1 - offset, count - 1);
}

/** The tiles in their order, with the details of `open` right after the end of its row. */
export function wallCells(
  albums: readonly Album[],
  openIndex: number,
  columns: number,
  offset: number,
): WallCell[] {
  const cells: WallCell[] = [];
  const open = openIndex >= 0 ? albums[openIndex] : undefined;
  const end = open ? rowEndIndex(openIndex, columns, offset, albums.length) : -1;
  albums.forEach((album, index) => {
    cells.push({ kind: 'tile', album, index });
    if (open && index === end) cells.push({ kind: 'details', album: open });
  });
  return cells;
}

/** Number of columns of a grid, from its computed `grid-template-columns` ("260px 260px …"). */
export function columnCount(templateColumns: string): number {
  const count = templateColumns.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, count);
}

/** Neighbour of `index` in a list of `count`, or -1 at either end. */
export function neighbourIndex(index: number, count: number, step: 1 | -1): number {
  const next = index + step;
  return index < 0 || next < 0 || next >= count ? -1 : next;
}
