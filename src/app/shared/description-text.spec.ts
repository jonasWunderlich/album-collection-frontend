import { descriptionTexts, descriptionTextsOf } from './description-text';

describe('descriptionTexts', () => {
  it('reads plain text without a source', () => {
    expect(descriptionTexts(' Band from Cologne. ')).toEqual([
      { source: '', text: 'Band from Cologne.' },
    ]);
  });

  it('reads texts per source, longest first, and skips empty ones', () => {
    expect(
      descriptionTexts({
        discogs: 'Short.',
        wikipedia: { text: 'A much longer text.', lang: 'en' },
        lastfm: '',
      }),
    ).toEqual([
      { source: 'wikipedia', text: 'A much longer text.' },
      { source: 'discogs', text: 'Short.' },
    ]);
  });

  it('reads lists of texts with their source and drops duplicates', () => {
    expect(
      descriptionTexts([
        { source: 'allmusic', text: 'Same text' },
        { source: 'discogs', text: 'Same text' },
        { portal: 'wikipedia', content: 'Other, longer text' },
      ]),
    ).toEqual([
      { source: 'wikipedia', text: 'Other, longer text' },
      { source: 'allmusic', text: 'Same text' },
    ]);
  });

  it('returns nothing for an empty description', () => {
    expect(descriptionTexts({})).toEqual([]);
    expect(descriptionTexts(null)).toEqual([]);
  });
});

describe('descriptionTextsOf', () => {
  it('combines description and Discogs profile', () => {
    expect(
      descriptionTextsOf({
        description: { wikipedia: 'Long wikipedia text.' },
        profile: 'Profile.',
      }),
    ).toEqual([
      { source: 'wikipedia', text: 'Long wikipedia text.' },
      { source: 'discogs', text: 'Profile.' },
    ]);
  });
});
