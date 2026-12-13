import { formatDuration, parseDuration } from '../../../shared/format';
import { creditsByRole } from './album-detail-sections';

describe('album detail sections', () => {
  it('reads and writes track lengths', () => {
    expect(parseDuration('2:21')).toBe(141);
    expect(parseDuration('1:02:03')).toBe(3723);
    expect(parseDuration('')).toBeUndefined();
    expect(parseDuration('ca. 3 min')).toBeUndefined();
    expect(formatDuration(141)).toBe('2:21');
    expect(formatDuration(3723)).toBe('1:02:03');
  });

  it('groups credits by role, without Discogs suffixes and duplicates', () => {
    expect(
      creditsByRole([
        { name: 'Joan Jett', role: 'Producer' },
        { name: 'Pat Smear (2)', role: 'Guitar' },
        { name: 'Joan Jett', role: 'Producer' },
        { name: 'Someone', role: 'Producer' },
        { name: 'Nobody' },
      ]),
    ).toEqual([
      { role: 'Producer', names: ['Joan Jett', 'Someone'] },
      { role: 'Guitar', names: ['Pat Smear'] },
      { role: 'Other', names: ['Nobody'] },
    ]);
  });
});
