import {
  decadeBarsOf,
  descriptionTextsOf,
  featuredLinksOf,
  imageUrlOf,
  plainText,
  rankingOf,
  taglineOf,
  tagsOf,
  textBlocks,
  yearsOf,
} from './info-entry';

describe('info-entry helpers', () => {
  it('reads the about texts with source, longest first, decoding entities', () => {
    const texts = descriptionTextsOf({
      about: [
        { portal: 'discogs', lang: 'en', url: 'https://d/634', text: 'A&amp;R short' },
        {
          portal: 'wikipedia',
          lang: 'de',
          url: 'https://de.w/4AD',
          license: 'CC BY-SA 4.0',
          text: 'Much longer German text.',
        },
        { portal: 'wikipedia', lang: 'en', text: '' },
      ],
      profile: 'A&amp;R short',
    });
    expect(texts).toEqual([
      {
        source: 'wikipedia',
        lang: 'de',
        url: 'https://de.w/4AD',
        license: 'CC BY-SA 4.0',
        text: 'Much longer German text.',
      },
      {
        source: 'discogs',
        lang: 'en',
        url: 'https://d/634',
        license: undefined,
        text: 'A&R short',
      },
    ]);
  });

  it('prefers the German tagline', () => {
    expect(taglineOf({ en: 'British rock band', de: 'englische Rockband' })).toBe(
      'englische Rockband',
    );
    expect(taglineOf({ en: 'British rock band' })).toBe('British rock band');
    expect(taglineOf({})).toBeUndefined();
  });

  it('takes imageUrl, then image, then the Wikimedia Commons file', () => {
    expect(
      imageUrlOf({ imageUrl: 'https://img/a.jpg', image: 'https://img/b.jpg' }),
    ).toBe('https://img/a.jpg');
    expect(imageUrlOf({ imageUrl: '', image: 'https://img/b.jpg' })).toBe(
      'https://img/b.jpg',
    );
    expect(
      imageUrlOf({
        imageUrl: '',
        links: [
          {
            portal: 'wikimedia',
            url: 'https://commons.wikimedia.org/wiki/File:Stones_montage.jpg',
          },
        ],
      }),
    ).toBe(
      'https://commons.wikimedia.org/wiki/Special:FilePath/Stones_montage.jpg?width=320',
    );
    expect(imageUrlOf({ imageUrl: '', image: '' })).toBeUndefined();
    expect(
      imageUrlOf({
        image: 'entities/publisher/0-9/4a/4ad/images/discogs-2.webp',
        imageUrl: 'https://i.discogs.com/2xCf/L-634.jpeg',
      }),
    ).toBe('https://i.discogs.com/2xCf/L-634.jpeg');
    expect(
      imageUrlOf({
        image: 'entities/albumArtist/s/sa/sarah-davachi/images/wikidata-1.webp',
      }),
    ).toBeUndefined();
  });

  it('picks one link per featured portal, German Wikipedia first', () => {
    const links = featuredLinksOf(
      {
        discogsId: 634,
        website: 'http://www.4ad.com/',
        bandcamp: 'https://4ad.bandcamp.com/',
        links: [
          { portal: 'discogs', url: 'https://www.discogs.com/label/634-4AD' },
          { portal: 'discogs', url: 'https://www.discogs.com/label/273745' },
          { portal: 'wikipedia', url: 'https://en.wikipedia.org/wiki/4AD' },
          { portal: 'wikipedia', url: 'https://de.wikipedia.org/wiki/4AD' },
          { portal: 'twitter', url: 'https://twitter.com/4AD' },
          { portal: 'website', url: 'https://tumblr.4ad.com/' },
        ],
      },
      'label',
    );
    expect(links).toEqual([
      { label: 'Wikipedia', url: 'https://de.wikipedia.org/wiki/4AD' },
      { label: 'Discogs', url: 'https://www.discogs.com/label/634-4AD' },
      { label: 'Bandcamp', url: 'https://4ad.bandcamp.com/' },
      { label: 'Website', url: 'http://www.4ad.com/' },
    ]);
    expect(featuredLinksOf({ discogsId: 20991 }, 'artist')).toEqual([
      { label: 'Discogs', url: 'https://www.discogs.com/artist/20991' },
    ]);
  });

  it('formats the years', () => {
    expect(yearsOf('1962', '')).toBe('since 1962');
    expect(yearsOf('1968', '1979')).toBe('1968–1979');
    expect(yearsOf('', null)).toBeUndefined();
  });

  it('builds genre and style tags without duplicates and with decoded labels', () => {
    expect(
      tagsOf({
        genres: ['Rock', 'Folk, World, &amp; Country'],
        styles: ['rock', 'Shoegaze'],
      }),
    ).toEqual([
      { value: 'Rock', label: 'Rock', genre: true },
      {
        value: 'Folk, World, &amp; Country',
        label: 'Folk, World, & Country',
        genre: true,
      },
      { value: 'Shoegaze', label: 'Shoegaze', genre: false },
    ]);
  });

  it('splits Wikipedia text into paragraphs and headings', () => {
    const text =
      'Intro.\n\n\n== Bandgeschichte ==\n\n\n=== Gründung (1962) ===\nErster Absatz.\nZweiter.';
    expect(textBlocks(text)).toEqual([
      { heading: false, text: 'Intro.' },
      { heading: true, text: 'Bandgeschichte' },
      { heading: true, text: 'Gründung (1962)' },
      { heading: false, text: 'Erster Absatz.' },
      { heading: false, text: 'Zweiter.' },
    ]);
    expect(plainText(text)).toBe('Intro. Erster Absatz. Zweiter.');
  });
});

describe('people', () => {
  it('formats life years', async () => {
    const { lifeOf, namesOf } = await import('./info-entry');
    expect(lifeOf('1987', '')).toBe('born 1987');
    expect(lifeOf('1932', '2016')).toBe('1932–2016');
    expect(lifeOf('', '')).toBeUndefined();
    expect(namesOf(['Brian Jones (5)', { name: 'Mick Jagger' }])).toEqual([
      'Brian Jones',
      'Mick Jagger',
    ]);
  });
});

describe('rankingOf', () => {
  it('reads names or codes, decodes entities and skips placeholders and duplicates', () => {
    expect(
      rankingOf(
        [
          { name: 'Various', albums: 3 },
          { name: 'Stage &amp; Screen', albums: 2 },
          { code: 'US', albums: 1 },
          { name: 'Stage & Screen' },
          { name: 'Boredoms', nameDe: '' },
        ],
        ['various'],
      ),
    ).toEqual([
      { value: 'Stage & Screen', label: 'Stage & Screen', count: 2 },
      { value: 'US', label: 'US', count: 1 },
      { value: 'Boredoms', label: 'Boredoms', count: undefined },
    ]);
  });
});

describe('decadeBarsOf', () => {
  it('sorts decades and scales them to the biggest one', () => {
    expect(decadeBarsOf({ '1990s': 10, '1980s': 5, '2000s': 0 })).toEqual([
      { label: '1980s', decade: 1980, count: 5, ratio: 0.5 },
      { label: '1990s', decade: 1990, count: 10, ratio: 1 },
    ]);
  });
});
