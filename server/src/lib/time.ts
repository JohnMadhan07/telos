/**
 * Calendar helpers in the owner's time zone (APP_TIMEZONE, default Asia/Kolkata).
 * A "day" is represented the way Postgres DATE columns come back from Prisma:
 * a Date at 00:00 UTC of that calendar day.
 */
export const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";
const DAY_MS = 86_400_000;

/** The calendar day (as 00:00 UTC of that date) that `now` falls on in `tz`. */
export function localDay(now: Date, tz = APP_TIMEZONE): Date {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(now)
    .reduce<Record<string, string>>((acc, p) => ((acc[p.type] = p.value), acc), {});
  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
}

/** Offset of `tz` from UTC at `at`, in ms (positive east of UTC). */
function tzOffsetMs(at: Date, tz: string): number {
  const local = new Date(at.toLocaleString("en-US", { timeZone: tz }));
  const utc = new Date(at.toLocaleString("en-US", { timeZone: "UTC" }));
  return local.getTime() - utc.getTime();
}

/** The real instant at which calendar day `day` begins in `tz`. */
export function dayStartInstant(day: Date, tz = APP_TIMEZONE): Date {
  return new Date(day.getTime() - tzOffsetMs(day, tz));
}

/** The instant the current calendar month began in `tz`. */
export function monthStartInstant(now: Date, tz = APP_TIMEZONE): Date {
  const today = localDay(now, tz);
  const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  return dayStartInstant(first, tz);
}

/** The Sunday that starts the week containing `day` (weekly logs use week_of = Sunday). */
export function weekOf(day: Date): Date {
  return addDays(day, -day.getUTCDay());
}

export function addDays(day: Date, n: number): Date {
  return new Date(day.getTime() + n * DAY_MS);
}

/** Whole days from `a` to `b` (both calendar days). */
export function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

export function isoDay(day: Date): string {
  return day.toISOString().slice(0, 10);
}

export function parseIsoDay(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}
