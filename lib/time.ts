import { DateTime } from "luxon";
import { DAY_CUTOFF_HOURS, DEFAULT_TIMEZONE } from "./constants";

export function safeZone(timezone?: string | null): string {
  if (!timezone) return DEFAULT_TIMEZONE;
  return DateTime.now().setZone(timezone).isValid ? timezone : DEFAULT_TIMEZONE;
}

/**
 * Logical date = (now in duo timezone) minus 3 hours, formatted YYYY-MM-DD.
 * Activity before 03:00 counts toward the previous logical day.
 */
export function getLogicalDate(now: Date | string, timezone: string): string {
  const dt = typeof now === "string" ? DateTime.fromISO(now) : DateTime.fromJSDate(now);
  return dt.setZone(safeZone(timezone)).minus({ hours: DAY_CUTOFF_HOURS }).toFormat("yyyy-MM-dd");
}

export function getPreviousDate(localDate: string): string {
  return DateTime.fromISO(localDate).minus({ days: 1 }).toFormat("yyyy-MM-dd");
}

/** ISO week label e.g. '2027-W01' in duo timezone based on logical date. */
export function getLocalWeek(localDate: string): string {
  const dt = DateTime.fromISO(localDate);
  return `${dt.weekYear}-W${String(dt.weekNumber).padStart(2, "0")}`;
}

/** Today's 03:00 cutoff instant (ISO UTC) in the duo's timezone (section 7.7 patch). */
export function getTodayCutoffIso(localDate: string, timezone: string): string {
  const dt = DateTime.fromISO(localDate, { zone: safeZone(timezone) }).set({
    hour: DAY_CUTOFF_HOURS,
    minute: 0,
    second: 0,
    millisecond: 0,
  });
  return dt.toUTC().toISO() ?? new Date().toISOString();
}
