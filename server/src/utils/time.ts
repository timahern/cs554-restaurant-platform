// Time helpers for working in a restaurant's local time zone.
// Reservations are stored with both the local wall-clock date/time
// (for display and business-hour checks) and absolute UTC instants
// (for overlap checks), so these helpers convert between the two.

export const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

const getFormatter = (timeZone: string): Intl.DateTimeFormat => {
  let formatter = formatterCache.get(timeZone);

  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatterCache.set(timeZone, formatter);
  }

  return formatter;
};

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const getZonedParts = (instant: Date, timeZone: string): ZonedParts => {
  const parts = getFormatter(timeZone).formatToParts(instant);
  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour") % 24,
    minute: read("minute"),
    second: read("second"),
  };
};

// Offset of the zone from UTC at the given instant, in milliseconds.
const getOffsetMs = (instant: Date, timeZone: string): number => {
  const p = getZonedParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(instant.getTime() / 1000) * 1000;
  return asUtc - truncated;
};

export const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

export const minutesToTime = (totalMinutes: number): string => {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};

// True if the string is a real calendar date (rejects 2025-02-30).
export const isValidDateString = (date: string): boolean => {
  if (!DATE_PATTERN.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
};

// Day of week (0 = Sunday) of a calendar date. Independent of time zone.
export const getDayOfWeek = (date: string): number => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

export const addDays = (date: string, days: number): string => {
  const [y, m, d] = date.split("-").map(Number);
  const result = new Date(Date.UTC(y, m - 1, d + days));
  return result.toISOString().slice(0, 10);
};

// Converts a local wall-clock date and time in `timeZone` to a UTC Date.
// Returns null for times that do not exist (inside a DST "spring forward" gap).
export const zonedTimeToUtc = (
  date: string,
  time: string,
  timeZone: string
): Date | null => {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);

  const naiveUtc = Date.UTC(y, m - 1, d, hh, mm);

  let result = naiveUtc - getOffsetMs(new Date(naiveUtc), timeZone);
  const correctedOffset = getOffsetMs(new Date(result), timeZone);
  result = naiveUtc - correctedOffset;

  const check = getZonedParts(new Date(result), timeZone);
  if (
    check.year !== y ||
    check.month !== m ||
    check.day !== d ||
    check.hour !== hh ||
    check.minute !== mm
  ) {
    return null;
  }

  return new Date(result);
};

// Current local date (YYYY-MM-DD) in the zone.
export const getZonedToday = (timeZone: string, now = new Date()): string => {
  const p = getZonedParts(now, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};
