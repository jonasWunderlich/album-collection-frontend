import { Album } from '../../api';
import { columnCount, neighbourIndex, rowEndIndex, wallCells } from './details-row';

const albums: Album[] = ['a', 'b', 'c', 'd', 'e'].map(title => ({
  title,
  urlCover: title,
}));

describe('details row', () => {
  it('finds the last tile of a row, also with the back button in front', () => {
    expect(rowEndIndex(0, 3, 0, 5)).toBe(2);
    expect(rowEndIndex(3, 3, 0, 5)).toBe(4); // last row is short
    expect(rowEndIndex(1, 3, 1, 5)).toBe(1); // back button takes the first cell
    expect(rowEndIndex(2, 3, 1, 5)).toBe(4);
  });

  it('puts the details right after the row of the open album', () => {
    const kinds = wallCells(albums, 1, 2, 0).map(cell =>
      cell.kind === 'tile' ? cell.album.title : `[${cell.album.title}]`,
    );
    expect(kinds).toEqual(['a', 'b', '[b]', 'c', 'd', 'e']);
    expect(wallCells(albums, -1, 2, 0).length).toBe(5);
  });

  it('counts the columns of a grid', () => {
    expect(columnCount('260px 260px 260px')).toBe(3);
    expect(columnCount('')).toBe(1);
  });

  it('steps to the neighbour and stops at the ends', () => {
    expect(neighbourIndex(0, 5, 1)).toBe(1);
    expect(neighbourIndex(0, 5, -1)).toBe(-1);
    expect(neighbourIndex(4, 5, 1)).toBe(-1);
  });
});
