// Small text formatting helpers shared by the album details and the info boxes.

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const MONTH_FORMAT = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
});

/** "12 May 2024" for a full date, "May 2024" for a month, the text as it is otherwise. */
export function formatDate(value: string | undefined): string | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  const full = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (full)
    return DATE_FORMAT.format(new Date(Date.UTC(+full[1], +full[2] - 1, +full[3])));
  const month = /^(\d{4})-(\d{2})$/.exec(text);
  if (month) return MONTH_FORMAT.format(new Date(Date.UTC(+month[1], +month[2] - 1, 1)));
  return text;
}

/** "2:21" or "1:02:03" → seconds; undefined for anything else. */
export function parseDuration(value: string | undefined): number | undefined {
  const parts = value?.trim().split(':');
  if (!parts || parts.length < 2 || parts.length > 3) return undefined;
  if (!parts.every(part => /^\d+$/.test(part))) return undefined;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

/** Seconds → "31:40" or "1:02:03". */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Video length in seconds → "3:05"; undefined without a length. */
export function formatVideoLength(seconds: number | undefined): string | undefined {
  return typeof seconds === 'number' && seconds > 0 ? formatDuration(seconds) : undefined;
}

/** Cuts a text at the last word boundary before `length` and adds "…". */
export function shorten(text: string, length: number): string {
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  const space = cut.lastIndexOf(' ');
  return (
    (space > length * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, '') + '…'
  );
}
