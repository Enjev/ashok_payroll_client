import { formatMoney } from "./formatMoney";

describe("formatMoney", () => {
  it("uses Indian grouping and two decimals", () => {
    expect(formatMoney(123456.5)).toBe("1,23,456.50");
    expect(formatMoney("20000")).toBe("20,000.00");
    expect(formatMoney(0)).toBe("0.00");
  });

  it("returns the fallback for empty or invalid values", () => {
    expect(formatMoney(null)).toBe("-");
    expect(formatMoney(undefined)).toBe("-");
    expect(formatMoney("abc")).toBe("-");
    expect(formatMoney(undefined, "0.00")).toBe("0.00");
  });
});
