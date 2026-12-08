import { fieldChanges, readableName } from "./changeRows";

describe("change history rows", () => {
  it("pairs before and after values by field", () => {
    expect(fieldChanges('{"status":"PENDING"}', '{"status":"APPROVED","days":1}')).toEqual([
      { field: "days", before: "", after: "1" },
      { field: "status", before: "PENDING", after: "APPROVED" },
    ]);
  });

  it("copes with a deleted row, a sign-in and unreadable values", () => {
    expect(fieldChanges('{"id":3}', null)).toEqual([{ field: "id", before: "3", after: "" }]);
    expect(fieldChanges(null, null)).toEqual([]);
    expect(fieldChanges("not json", undefined)).toEqual([]);
  });

  it("makes table names readable", () => {
    expect(readableName("emp_leave_request")).toBe("Emp leave request");
    expect(readableName("LOGIN")).toBe("Login");
    expect(readableName(null)).toBe("");
  });
});
