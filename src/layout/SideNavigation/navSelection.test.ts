import { navSelection } from "./navSelection";

const items = [
  { key: "/" },
  { key: "/employee-module", children: [{ key: "/employee" }, { key: "/employee/helper-list" }] },
  { key: "/employee/worker-promotion" },
  { key: "/attendance-module", children: [{ key: "/attendance" }, { key: "/attendance/register" }] },
  { key: "/salary-module", children: [{ key: "/salary" }, { key: "/salary/process" }] },
  { key: "/shift", children: [{ key: "/payrollsettings/shift" }] },
  { key: "/reports" },
  { key: "/payrollsettings" },
  { key: "/superadmin/website-settings" },
];

describe("navSelection", () => {
  it.each([
    ["/", "/", undefined],
    ["/employee", "/employee", "/employee-module"],
    ["/Employee/", "/employee", "/employee-module"],
    ["/employee/view/1001", "/employee", "/employee-module"],
    ["/employee/worker-promotion/dossier/4", "/employee/worker-promotion", undefined],
    ["/attendance/details/12", "/attendance/register", "/attendance-module"],
    ["/attendance/unregistered-punches", "/superadmin/website-settings", undefined],
    ["/salary/process/7", "/salary/process", "/salary-module"],
    ["/salary/loans/record", "/salary", "/salary-module"],
    ["/salary/abstract", "/reports", undefined],
    ["/salary/calculation-settings", "/payrollsettings", undefined],
    ["/payrollsettings/department", "/payrollsettings", undefined],
    ["/payrollsettings/shift", "/payrollsettings/shift", "/shift"],
    ["/dashboard/recruitment-alerts", "/", undefined],
    ["/superadmin/access-roles", "/superadmin/website-settings", undefined],
  ])("highlights the owning entry for %s", (path, selected, parent) => {
    expect(navSelection(path, items)).toEqual({ selected, parent });
  });

  it("highlights nothing for a page outside the menu", () => {
    expect(navSelection("/profile", items)).toEqual({});
  });

  it("falls back to the entry above when the usual owner is not in this user's menu", () => {
    const own = [{ key: "/attendance-module", children: [{ key: "/attendance" }] }];
    expect(navSelection("/attendance/details/12", own).selected).toBe("/attendance");
  });
});
