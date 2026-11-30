import { Album } from '../app/backend';

/** A complete album for component tests. */
export function testAlbum(overrides: Partial<Album> = {}): Album {
  return {
    albumArtist: ['Test Artist'],
    artist: 'Test Artist',
    title: 'Test Album',
    releaseYear: 2024,
    publisher: ['Test Label'],
    genre: ['Electronic'],
    style: ['Ambient'],
    country: 'Germany',
    city: 'Leipzig',
    rating: 8,
    urlCover: '/cover/test.jpg',
    ...overrides,
  };
}
