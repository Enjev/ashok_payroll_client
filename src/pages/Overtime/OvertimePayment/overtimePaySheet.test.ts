import { pickPaySheetRows, PaySheetRow } from "./overtimePaySheet";

// jsPDF does not load under jsdom, and picking the rows does not draw anything.
jest.mock("jspdf", () => ({ jsPDF: jest.fn() }));
jest.mock("jspdf-autotable", () => jest.fn());

const row = (id: number, extra: Partial<PaySheetRow> = {}): PaySheetRow => ({
  id,
  empNo: `E${id}`,
  empName: `Employee ${id}`,
  division: "Spinning",
  department: "Ring",
  overtimeHours: 2,
  dailySalary: 500,
  overtimeAmount: 125,
  status: "SAVED",
  isSaved: true,
  ...extra,
});

const pending = { status: "PENDING", isSaved: false };
const calculated = { status: "CALCULATED", isSaved: false };

describe("pickPaySheetRows", () => {
  it("takes only saved payments when nothing is ticked", () => {
    const rows = [row(1), row(2, calculated), row(3, pending), row(4, { status: "CALCULATED" })];

    expect(pickPaySheetRows(rows, []).map((r) => r.id)).toEqual([1, 4]);
  });

  it("takes the ticked employees that have a calculated amount", () => {
    const rows = [row(1), row(2, calculated), row(3, pending), row(4)];

    expect(pickPaySheetRows(rows, [2, 3, 4]).map((r) => r.id)).toEqual([2, 4]);
  });

  it("orders by division, department, then employee ID", () => {
    const rows = [
      row(10),
      row(2),
      row(3, { department: "Carding" }),
      row(4, { division: "Admin" }),
    ];

    expect(pickPaySheetRows(rows, []).map((r) => r.empNo)).toEqual(["E4", "E3", "E2", "E10"]);
  });
});
