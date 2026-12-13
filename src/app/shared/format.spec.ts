import { formatDate, formatVideoLength, shorten } from './format';

describe('format', () => {
  it('formats full dates and months, leaves other text as it is', () => {
    expect(formatDate('2024-05-12')).toBe('12 May 2024');
    expect(formatDate('2024-05')).toBe('May 2024');
    expect(formatDate('ca. 1970')).toBe('ca. 1970');
    expect(formatDate('  ')).toBeUndefined();
  });

  it('formats video lengths', () => {
    expect(formatVideoLength(185)).toBe('3:05');
    expect(formatVideoLength(0)).toBeUndefined();
    expect(formatVideoLength(undefined)).toBeUndefined();
  });

  it('cuts long texts at a word boundary', () => {
    expect(shorten('short', 10)).toBe('short');
    expect(shorten('one two three four', 15)).toBe('one two three…');
  });
});
