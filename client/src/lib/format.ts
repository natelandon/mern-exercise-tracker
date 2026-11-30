const dayFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const longFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const number = new Intl.NumberFormat('en-US');

/** Session dates are calendar days stored as midnight UTC, so format them in UTC to avoid off-by-one days. */
export function dateParts(isoDay: string) {
  const d = new Date(`${isoDay}T00:00:00Z`);
  return {
    weekday: dayFormat.format(d),
    day: String(d.getUTCDate()),
    month: monthFormat.format(d),
    long: longFormat.format(d),
  };
}

/** Today's date in the user's own time zone, as YYYY-MM-DD (for <input type="date">). */
export function todayLocal(now = new Date()): string {
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export const formatNumber = (n: number) => number.format(n);

/** "1 h 35 min" for longer sessions, "45 min" otherwise. */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;
