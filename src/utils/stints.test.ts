import dayjs from "dayjs";
import { rowsWorkedMins, shownStints, StintRow, stintProblem, stintRows, stintTimes, toWireStints } from "./stints";

const row = (i: string | null, o: string | null, counted = true): StintRow => ({
  inTime: i ? dayjs(i) : null, outTime: o ? dayjs(o) : null, counted,
});
const FIRST = row("2027-01-01T05:37:20", "2027-01-01T21:02:05");
const SECOND = row("2027-01-02T00:26:10", "2027-01-02T01:01:50");

describe("stints of a correction", () => {
  test("both stints count, with one break", () => {
    expect(rowsWorkedMins([FIRST, SECOND], 30)).toBe(930);
    expect(rowsWorkedMins([FIRST, { ...SECOND, counted: false }], 30)).toBe(895);
  });

  test("both are sent, including one that is not counted", () => {
    expect(toWireStints([FIRST, { ...SECOND, counted: false }])).toEqual([
      { inTime: "2027-01-01T05:37:20", outTime: "2027-01-01T21:02:05", counted: true },
      { inTime: "2027-01-02T00:26:10", outTime: "2027-01-02T01:01:50", counted: false },
    ]);
  });

  test("starts from the machine punches, then from what HR saved", () => {
    const sessions = [{ inTime: "2027-01-01T05:37:20", outTime: null }];
    const decidedStints = [{ inTime: "2027-01-01T05:37:20", outTime: "2027-01-01T17:30:00", counted: true }];
    expect(stintRows({ decision: "PENDING", sessions, decidedStints: null })[0].outTime).toBeNull();
    expect(stintRows({ decision: "EDITED", sessions, decidedStints })[0].outTime?.format("HH:mm")).toBe("17:30");
  });

  test("says what has to be fixed", () => {
    expect(stintProblem([FIRST, SECOND], true)).toBeNull();
    expect(stintProblem([row("2027-01-01T05:37:00", null), SECOND], true)).toMatch(/needs a punch in and a punch out/);
    expect(stintProblem([row("2027-01-01T05:37:00", null, false), SECOND], true)).toBeNull();
    expect(stintProblem([FIRST, row("2027-01-01T20:00:00", "2027-01-01T23:00:00")], true)).toMatch(/overlap/);
    expect(stintProblem([{ ...FIRST, counted: false }], true)).toMatch(/at least one/);
    expect(stintProblem([{ ...FIRST, counted: false }], false)).toBeNull();
  });

  test("the register shows one line per counted stint, and ordinary days as before", () => {
    const stints = toWireStints([FIRST, SECOND]);
    expect(stintTimes({ stints }, "outTime")).toBe("09:02 PM\n01:01 AM");
    expect(stintTimes({ firstInTime: "08:30:00", stints: null }, "inTime")).toBe("08:30 AM");
    expect(shownStints([stints[0], { ...stints[1], counted: false }])).toEqual([]);
  });
});
