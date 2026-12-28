import dayjs from "dayjs";
import {
  commandResult,
  copiesActive,
  copyContents,
  PersonCopy,
  filterMissing,
  filterPeople,
  MachinePerson,
  parseEmpNos,
  peopleCounts,
  resendPresets,
  resendProblem,
  somethingPending,
  toServerTime,
} from "./controlLogic";

const person = (over: Partial<MachinePerson>): MachinePerson => ({
  pin: "1",
  admin: false,
  hasCard: false,
  hasPassword: false,
  fingerprints: 0,
  ...over,
});

const rows: MachinePerson[] = [
  person({ pin: "240", employeeName: "RAVI", employeeStatus: "ACTIVE", fingerprints: 2, department: "Weaving" }),
  person({ pin: "11506", employeeName: "MEENA", employeeStatus: null }),
  person({ pin: "900", employeeName: "GONE", employeeStatus: "INACTIVE" }),
  person({ pin: "1", nameOnMachine: "Admin", admin: true }),
];

describe("machine control logic", () => {
  test("people are counted and filtered the way the page shows them", () => {
    expect(peopleCounts(rows)).toEqual({
      total: 4, inPayroll: 2, notInPayroll: 1, inactive: 1, admins: 1, withFingerprints: 1, withFaces: 0,
    });
    expect(filterPeople(rows, "NOT_IN_PAYROLL", "").map((r) => r.pin)).toEqual(["1"]);
    expect(filterPeople(rows, "INACTIVE", "").map((r) => r.pin)).toEqual(["900"]);
    expect(filterPeople(rows, "ADMINS", "").map((r) => r.pin)).toEqual(["1"]);
    expect(filterPeople(rows, "NO_FINGERPRINTS", "").length).toBe(3);
    expect(filterPeople(rows, "ALL", "weav").map((r) => r.pin)).toEqual(["240"]);
    expect(filterPeople(rows, "ALL", " 115 ").map((r) => r.pin)).toEqual(["11506"]);
  });

  test("employees not on the machine can be narrowed to the machine's branch and a department", () => {
    const missing = [
      { empNo: "5", empName: "A", branchName: "UNIT-1", department: "Office" },
      { empNo: "6", empName: "B", branchName: "UNIT-2", department: "Office" },
      { empNo: "7", empName: "C", branchName: "UNIT-1", department: "Weaving" },
    ];
    expect(filterMissing(missing, "", "UNIT-1").map((m) => m.empNo)).toEqual(["5", "7"]);
    expect(filterMissing(missing, "", null, "Office").map((m) => m.empNo)).toEqual(["5", "6"]);
    expect(filterMissing(missing, "weav", null).map((m) => m.empNo)).toEqual(["7"]);
  });

  test("typed employee numbers are split on commas, spaces and lines, once each", () => {
    expect(parseEmpNos("240, 11506\n240\n\n  77;88")).toEqual(["240", "11506", "77", "88"]);
    expect(parseEmpNos("   ")).toEqual([]);
  });

  test("a resend period must be in order, not in the future, and at most 31 days", () => {
    const now = dayjs("2026-12-26T19:00:00");
    expect(resendProblem(null, now, now)).toMatch(/Choose/);
    expect(resendProblem(now, now.subtract(1, "hour"), now)).toMatch(/before/);
    expect(resendProblem(now.add(1, "hour"), now.add(2, "hour"), now)).toMatch(/future/);
    expect(resendProblem(now.subtract(32, "day"), now, now)).toMatch(/31/);
    expect(resendProblem(dayjs("2026-11-01T00:00:00"), dayjs("2026-11-30T23:59:59"), now)).toBeNull();
    // Every quick choice is itself allowed.
    for (const p of resendPresets(now)) {
      expect(resendProblem(p.value[0], p.value[1], now)).toBeNull();
    }
    expect(toServerTime(dayjs("2026-12-01T09:05:00"))).toBe("2026-12-01T09:05:00");
  });

  test("the machine's answer is explained in words", () => {
    expect(commandResult({ status: "QUEUED" })).toBe("");
    expect(commandResult({ status: "DONE", resultCode: "0" })).toMatch(/confirmed/);
    expect(commandResult({ status: "FAILED", resultCode: "-1004" })).toMatch(/does not have/);
    expect(commandResult({ status: "FAILED", resultText: "The machine did not report back" })).toBe(
      "The machine did not report back"
    );
    expect(commandResult({ status: "FAILED", resultCode: "-9" })).toMatch(/-9/);
  });

  test("the page keeps refreshing only while something waits for the machine", () => {
    expect(somethingPending([{ commandId: 1, commandType: "INFO", status: "DONE" }], null)).toBe(false);
    expect(somethingPending([{ commandId: 1, commandType: "INFO", status: "SENT" }], null)).toBe(true);
    expect(somethingPending([], { readPending: true, users: [], missing: [] })).toBe(true);
  });
});

describe("copying people", () => {
  const person = (over: Partial<MachinePerson>): MachinePerson => ({
    pin: "1", admin: false, hasCard: false, hasPassword: false, fingerprints: 0, ...over,
  });

  it("keeps checking while any copy is on its way", () => {
    const c = (state: PersonCopy["state"]) => ({ copyId: 1, pin: "1", fromDeviceId: 1, toDeviceId: 2, copyAdmin: true, state });
    expect(copiesActive([])).toBe(false);
    expect(copiesActive([c("DONE"), c("FAILED")])).toBe(false);
    expect(copiesActive([c("DONE"), c("READING")])).toBe(true);
  });

  it("says what will be copied", () => {
    const one = [person({ hasCard: true, hasPassword: true, admin: true })];
    expect(copyContents(one, true)).toEqual(["name", "every enrolled finger", "face", "1 card", "1 password", "admin rights (1)"]);
    expect(copyContents(one, false)).toEqual(["name", "every enrolled finger", "face", "1 card", "1 password"]);
    const two = [person({ hasCard: true }), person({ pin: "2", hasCard: true })];
    expect(copyContents(two, true)).toEqual(["names", "every enrolled finger", "faces", "all cards"]);
  });
});
