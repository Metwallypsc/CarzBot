import { sources } from './analytics';

const DAY = 86400000;
type Params = Record<string, string | string[] | undefined>;

export function reportRange(params: Params, now = Date.now()) {
  const date = (time: number) => new Date(time).toISOString().slice(0, 10);
  function read(value: Params[string], fallback: string) {
    if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return fallback;
    const time = Date.parse(value);
    return Number.isFinite(time) && date(time) === value ? value : fallback;
  }
  const today = date(now);
  const end = Math.min(Date.parse(read(params.end, today)), Date.parse(today));
  const requested = Date.parse(read(params.start, date(end - 13 * DAY)));
  const start = Math.max(end - 89 * DAY, Math.min(requested, end));
  const days = 1 + (end - start) / DAY;
  const country = typeof params.country === 'string' ? params.country.toUpperCase() : '';
  return {
    today,
    start: date(start),
    end: date(end),
    until: date(end + DAY),
    previous: date(start - days * DAY),
    days,
    device: ['mobile', 'desktop', 'tablet'].find((v) => v === params.device) ?? '',
    country: /^[A-Z]{2}$/.test(country) ? country : '',
    source: sources.find((v) => v === params.source) ?? '',
  };
}

export function csv(rows: (string | number)[][]) {
  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((cell) => {
            const value = String(cell).replace(/[\r\n\t]/g, ' ');
            return '"' + (/^\s*[=+@-]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
          })
          .join(','),
      )
      .join('\r\n')
  );
}
