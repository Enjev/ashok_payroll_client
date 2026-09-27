import dayjs from "dayjs";

/**
 * The arithmetic behind the correction screen's work-session view.
 *
 * A day that holds two stints is worth the time inside them, not its first-in to last-out: 08:26 →
 * 17:37 and 22:31 → 02:50 is about 13½ hours at work, not 18½. The API sends each stint; this works
 * out what the day is worth, and what it would be worth once the reviewer supplies a punch-out a
 * stint is missing. It mirrors the engine: the shift break comes off once, overtime is what is left
 * above the shift's expected minutes, and under an hour of it does not count.
 */

export interface WorkSession {
  inTime: string | null;
  outTime: string | null;
  minutes: number | null;
}

export interface DayFigures {
  /** Minutes inside the stints, including any punch-out the reviewer supplied. */
  atWorkMins: number;
  /** After the shift break. */
  workedMins: number;
  overtimeMins: number;
  /** Stints still without a punch-out, which count nothing. */
  openStints: number;
}

/** Overtime under an hour is not paid, exactly as in the engine. */
export const MIN_OVERTIME_MINS = 60;

/**
 * The punch-out a reviewer picked for a stint, as a full date-time: on the stint's own day, or the
 * next day when the time is not after the punch-in (a stint across midnight).
 */
export const outOnStintDay = (inTime: string, picked: dayjs.Dayjs): dayjs.Dayjs => {
  const start = dayjs(inTime);
  let out = start.hour(picked.hour()).minute(picked.minute()).second(picked.second());
  if (!out.isAfter(start)) out = out.add(1, "day");
  return out;
};

export const stintMinutes = (s: WorkSession, suppliedOut?: dayjs.Dayjs | null): number => {
  if (!s.inTime) return 0;
  if (s.outTime) return Math.max(0, dayjs(s.outTime).diff(dayjs(s.inTime), "minute"));
  if (suppliedOut) return Math.max(0, suppliedOut.diff(dayjs(s.inTime), "minute"));
  return 0;
};

export const dayFigures = (
  sessions: WorkSession[],
  breakMins: number,
  expectedMins: number,
  suppliedOuts: Record<number, dayjs.Dayjs | null> = {}
): DayFigures => {
  let atWorkMins = 0;
  let openStints = 0;
  sessions.forEach((s, i) => {
    const mins = stintMinutes(s, suppliedOuts[i]);
    atWorkMins += mins;
    if (s.inTime && !s.outTime && !suppliedOuts[i]) openStints += 1;
  });
  const workedMins = Math.max(0, atWorkMins - (atWorkMins > 0 ? breakMins : 0));
  const above = workedMins - expectedMins;
  return {
    atWorkMins,
    workedMins,
    overtimeMins: above >= MIN_OVERTIME_MINS ? above : 0,
    openStints,
  };
};

/** "9h 11m" */
export const formatMins = (mins: number | null | undefined): string => {
  if (mins === null || mins === undefined) return "—";
  const h = Math.floor(Math.abs(mins) / 60);
  const m = Math.abs(mins) % 60;
  return `${mins < 0 ? "-" : ""}${h}h ${String(m).padStart(2, "0")}m`;
};
