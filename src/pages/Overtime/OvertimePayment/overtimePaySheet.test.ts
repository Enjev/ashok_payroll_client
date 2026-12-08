import { sortPaySheetRows, toPayable, PaySheetRow } from "./overtimePaySheet";

// jsPDF does not load under jsdom, and working out the rows does not draw anything.
jest.mock("jspdf", () => ({ jsPDF: jest.fn() }));
jest.mock("jspdf-autotable", () => jest.fn());

const row = (id: number, extra: Partial<PaySheetRow> = {}): PaySheetRow => ({
  id,
  empNo: `E${id}`,
  empName: `Employee ${id}`,
  division: "Spinning",
  department: "Ring",
  overtimeHours: 1.08,
  hourlySalary: 53.13,
  dailySalary: 425,
  rateMultiplier: "1X",
  overtimeAmount: 57.38,
  isSaved: false,
  ...extra,
});

describe("toPayable", () => {
  it("rounds up to the next multiple of the chosen rupees", () => {
    const amounts = [0, 1, 5, 10].map((to) => toPayable(row(1), undefined, to).overtimeAmount);

    expect(amounts).toEqual([57.38, 58, 60, 60]);
  });

  it("leaves an exact multiple, and nothing, as they are", () => {
    expect(toPayable(row(1, { overtimeAmount: 170 }), undefined, 5).overtimeAmount).toBe(170);
    expect(toPayable(row(1, { overtimeAmount: 0 }), undefined, 5).overtimeAmount).toBe(0);
  });

  it("works the amount out again at the override multiplier before rounding", () => {
    const paid = toPayable(row(1), "2X", 0);

    expect(paid.rateMultiplier).toBe("2X");
    expect(paid.overtimeAmount).toBe(114.76);
  });

  it("does not change a payment saved earlier", () => {
    const saved = row(1, { isSaved: true });

    expect(toPayable(saved, "2X", 10)).toBe(saved);
  });
});

describe("sortPaySheetRows", () => {
  it("orders by division, department, then employee ID", () => {
    const rows = [
      row(10),
      row(2),
      row(3, { department: "Carding" }),
      row(4, { division: "Admin" }),
    ];

    expect(sortPaySheetRows(rows).map((r) => r.empNo)).toEqual(["E4", "E3", "E2", "E10"]);
  });
});
