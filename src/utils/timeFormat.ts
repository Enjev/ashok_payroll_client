/**
 * Time formats, in one place.
 *
 * The mill floor reads clock times as "2:00 PM", not "14:00", so every time a human looks at
 * becomes 12-hour with a meridiem. That is a DISPLAY rule only — it must never reach the API.
 *
 * ── Two vocabularies, kept apart on purpose ───────────────────────────────────────────────────
 *
 *   DISPLAY (12-hour)  what a picker shows and what a table renders. Uses `hh` + `A`.
 *   WIRE    (24-hour)  what the backend parses and returns: LocalTime "HH:mm:ss", LocalDate
 *                      "YYYY-MM-DD". Ambiguous without a meridiem, so it is ALWAYS 24-hour.
 *
 * An antd TimePicker carries a dayjs object, so its `format` prop changes only what the user
 * sees; the submit handler still formats that same object with a WIRE_* constant. Those two
 * concerns look similar and are easy to conflate — hence the separate names.
 *
 * Filename stamps stay 24-hour too (`YYYYMMDD_HHmm`): they have to sort chronologically as
 * plain text, and "0200PM" does not.
 */
import dayjs from "dayjs";

/** Clock time a human reads: "02:00 PM". */
export const TIME_12 = "hh:mm A";

/** Clock time where the seconds matter, as they do for a raw biometric punch: "02:00:45 PM". */
export const TIME_12_SEC = "hh:mm:ss A";

/** Date + clock time: "13 Aug 2026, 02:00 PM". */
export const DATETIME_12 = "DD MMM YYYY, hh:mm A";

/** Date + clock time to the second, for audit trails: "13 Aug 2026, 02:00:45 PM". */
export const DATETIME_12_SEC = "DD MMM YYYY, hh:mm:ss A";

/** What the API expects for a LocalTime. Never render this to a user. */
export const WIRE_TIME = "HH:mm:ss";

/** What the API expects where a LocalTime carries no seconds (shift start/end, OT windows). */
export const WIRE_TIME_SHORT = "HH:mm";

/**
 * Render a time-of-day the API returned as 12-hour.
 *
 * Accepts the shapes that actually come back for a time field — "14:00:00", "14:00", or a full
 * ISO datetime — and returns `fallback` for anything empty or unparseable, because a missing
 * punch is normal (a week off has no in-time) and should read as absent rather than as
 * "Invalid Date".
 */
export function formatWireTime(
  value?: string | null,
  { withSeconds = false, fallback = "—" }: { withSeconds?: boolean; fallback?: string } = {},
): string {
  if (!value) return fallback;

  // A bare "14:00:00" is not a parseable datetime on its own, so anchor it to an arbitrary date.
  const isClockOnly = !value.includes("T") && !value.includes(" ");
  const parsed = isClockOnly
    ? dayjs(`2000-01-01T${value.length === 5 ? `${value}:00` : value}`)
    : dayjs(value);

  return parsed.isValid() ? parsed.format(withSeconds ? TIME_12_SEC : TIME_12) : fallback;
}
