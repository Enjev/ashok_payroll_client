import dayjs from "dayjs";
import { dayFigures, formatMins, outOnStintDay, WorkSession } from "./workSessions";

// Production, 26 September 2026. General shift: 60-minute break, 480 expected.
const BREAK = 60;
const EXPECTED = 480;

const stint = (inTime: string | null, outTime: string | null): WorkSession => ({ inTime, outTime, minutes: null });

describe("work-session figures on the correction screen", () => {
  test("two stints: the gap is not work (10535)", () => {
    const f = dayFigures(
      [stint("2026-09-26T08:26:00", "2026-09-26T17:37:00"), stint("2026-09-26T22:31:00", "2026-09-27T02:50:00")],
      BREAK,
      EXPECTED
    );
    expect(f.atWorkMins).toBe(551 + 259);
    expect(f.workedMins).toBe(750);
    expect(f.overtimeMins).toBe(270);
    expect(f.openStints).toBe(0);
  });

  test("an open stint counts nothing until its punch-out is supplied (13176)", () => {
    const sessions = [stint("2026-09-26T05:44:00", null), stint("2026-09-26T21:46:00", "2026-09-27T06:05:00")];

    const before = dayFigures(sessions, BREAK, EXPECTED);
    expect(before.openStints).toBe(1);
    expect(before.workedMins).toBe(499 - 60);
    expect(before.overtimeMins).toBe(0);

    const out = outOnStintDay("2026-09-26T05:44:00", dayjs("2026-01-01T14:00:00"));
    const after = dayFigures(sessions, BREAK, EXPECTED, { 0: out });
    expect(after.openStints).toBe(0);
    expect(after.atWorkMins).toBe(496 + 499);
    expect(after.workedMins).toBe(935);
    expect(after.overtimeMins).toBe(455);
  });

  test("a supplied punch-out earlier than the punch-in is the next morning", () => {
    const out = outOnStintDay("2026-09-26T21:46:00", dayjs("2026-01-01T06:05:00"));
    expect(out.format("YYYY-MM-DD HH:mm")).toBe("2026-09-27 06:05");
  });

  test("under an hour of overtime is not overtime", () => {
    const f = dayFigures([stint("2026-09-26T09:00:00", "2026-09-26T18:45:00")], BREAK, EXPECTED);
    expect(f.workedMins).toBe(525);
    expect(f.overtimeMins).toBe(0);
  });

  test("no time at work means no break is taken off", () => {
    const f = dayFigures([stint("2026-09-26T05:44:00", null)], BREAK, EXPECTED);
    expect(f.workedMins).toBe(0);
  });

  test("minutes read as hours and minutes", () => {
    expect(formatMins(551)).toBe("9h 11m");
    expect(formatMins(60)).toBe("1h 00m");
    expect(formatMins(null)).toBe("—");
  });
});
