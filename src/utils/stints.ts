import dayjs from "dayjs";
import { formatWireTime } from "./timeFormat";

/** One stint as the API sends and stores it. */
export interface Stint {
  inTime: string | null;
  outTime: string | null;
  counted: boolean;
}

/** The same stint while HR is editing it. */
export interface StintRow {
  inTime: dayjs.Dayjs | null;
  outTime: dayjs.Dayjs | null;
  counted: boolean;
}

const WIRE_DATETIME = "YYYY-MM-DDTHH:mm:ss";

/** Starts from what HR saved before, else from the machine punches. */
export const stintRows = (record: any): StintRow[] => {
  const saved: Stint[] | null = record?.decision === "PENDING" ? null : record?.decidedStints;
  const from: Partial<Stint>[] = saved?.length ? saved : record?.sessions || [];
  return from.map((s) => ({
    inTime: s.inTime ? dayjs(s.inTime) : null,
    outTime: s.outTime ? dayjs(s.outTime) : null,
    counted: s.counted ?? true,
  }));
};

export const toWireStints = (rows: StintRow[]): Stint[] =>
  rows
    .filter((r) => r.inTime || r.outTime)
    .map((r) => ({
      inTime: r.inTime ? r.inTime.format(WIRE_DATETIME) : null,
      outTime: r.outTime ? r.outTime.format(WIRE_DATETIME) : null,
      counted: r.counted,
    }));

/** Whole minutes as the punches are shown, the way the server counts them. */
export const rowMinutes = (r: StintRow): number =>
  r.inTime && r.outTime
    ? Math.max(0, r.outTime.startOf("minute").diff(r.inTime.startOf("minute"), "minute"))
    : 0;

/** Time in the ticked stints, with the shift break taken off once. */
export const rowsWorkedMins = (rows: StintRow[], breakMins: number): number =>
  Math.max(0, rows.filter((r) => r.counted).reduce((sum, r) => sum + rowMinutes(r), 0) - breakMins);

/** What HR still has to fix, or null when the stints can be saved. */
export const stintProblem = (rows: StintRow[], workedStatus: boolean): string | null => {
  const counted = rows.filter((r) => r.counted);
  if (!counted.length) return workedStatus ? "Tick at least one stint, or choose a status for a day not worked." : null;
  if (counted.some((r) => !r.inTime || !r.outTime)) {
    return "Every ticked stint needs a punch in and a punch out. Enter the missing time or untick the stint.";
  }
  if (counted.some((r) => rowMinutes(r) <= 0)) return "A stint's punch out must be after its punch in.";
  if (counted.some((r) => rowMinutes(r) > 23 * 60)) return "A stint cannot be longer than 23 hours. Please check the dates.";
  const ordered = [...counted].sort((a, b) => a.inTime!.valueOf() - b.inTime!.valueOf());
  if (ordered.some((r, i) => i > 0 && r.inTime!.isBefore(ordered[i - 1].outTime!))) {
    return "Two ticked stints overlap. Please check their times.";
  }
  return null;
};

/** The counted stints of a day that has more than one; empty for an ordinary day. */
export const shownStints = (stints?: Stint[] | null): Stint[] => {
  const counted = (stints || []).filter((s) => s.counted);
  return counted.length > 1 ? counted : [];
};

/** A day's in (or out) times, one line per stint; the single time on an ordinary day. */
export const stintTimes = (item: any, side: "inTime" | "outTime"): string => {
  const stints = shownStints(item?.stints);
  if (!stints.length) return formatWireTime(side === "inTime" ? item?.firstInTime : item?.lastOutTime);
  return stints.map((s) => formatWireTime(s[side])).join("\n");
};
