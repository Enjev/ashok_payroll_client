import fs from "fs";
import path from "path";
import { PAGE_ACCESS, satisfiesAccess, accessForPath, EMPLOYEE_VIEWS, SELF_SERVICE_PAGES, canOpenPage } from "./pageAccess";

const operationOf = (permission: string) => permission.split(":")[1];
const isViewOperation = (permission: string) => operationOf(permission).startsWith("VIEW");

describe("PAGE_ACCESS", () => {
  it("requires a view permission for every page (an action alone never opens a page)", () => {
    const withoutView = Object.entries(PAGE_ACCESS)
      .filter(([, access]) => !access.some((group) => group.length > 0 && group.every(isViewOperation)))
      .map(([page]) => page);
    expect(withoutView).toEqual([]);
  });

  it("has no empty groups", () => {
    const empty = Object.entries(PAGE_ACCESS)
      .filter(([, access]) => access.length === 0 || access.some((group) => group.length === 0))
      .map(([page]) => page);
    expect(empty).toEqual([]);
  });

  it("never references retired permissions", () => {
    const retired = /ATTENDANCE:ADMIN|PROCESS_PAYROLL|APPROVE_PAYROLL|ROLE_ADMIN|SUPER_ADMIN|PAYROLL:VIEW_ALL/;
    expect(JSON.stringify(PAGE_ACCESS)).not.toMatch(retired);
  });

  it("registers every route declared in app.route.tsx", () => {
    const source = fs.readFileSync(path.join(__dirname, "..", "route", "app.route.tsx"), "utf8");
    const pages = Array.from(source.matchAll(/<PermissionRoute page="([^"]+)"/g)).map((m) => m[1]);
    expect(pages.length).toBeGreaterThan(0);
    expect(pages.filter((page) => !PAGE_ACCESS[page])).toEqual([]);
  });

  it("leaves no route on the old per-route permission props", () => {
    const source = fs.readFileSync(path.join(__dirname, "..", "route", "app.route.tsx"), "utf8");
    expect(source).not.toMatch(/<PermissionRoute\s+(permission|permissionsAny)=/);
  });
});

describe("satisfiesAccess", () => {
  const holding = (...permissions: string[]) => (permission: string) => permissions.includes(permission);

  it("needs every group and any one permission inside a group", () => {
    const access = [["EMPLOYEE:VIEW_ALL", "EMPLOYEE:VIEW_OWN"], ["EMPLOYEE:CREATE"]];
    expect(satisfiesAccess(access, holding("EMPLOYEE:VIEW_OWN", "EMPLOYEE:CREATE"))).toBe(true);
    expect(satisfiesAccess(access, holding("EMPLOYEE:CREATE"))).toBe(false);
    expect(satisfiesAccess(access, holding("EMPLOYEE:VIEW_ALL"))).toBe(false);
  });

  it("denies an unknown or empty rule", () => {
    expect(satisfiesAccess(undefined, () => true)).toBe(false);
    expect(satisfiesAccess([], () => true)).toBe(false);
  });

  it("opens approval inboxes with any employee view plus the approve permission", () => {
    const access = accessForPath("/leave/approvals");
    for (const view of EMPLOYEE_VIEWS) {
      expect(satisfiesAccess(access, holding(view, "LEAVE:APPROVE"))).toBe(true);
    }
    expect(satisfiesAccess(access, holding("LEAVE:APPROVE"))).toBe(false);
    expect(satisfiesAccess(access, holding("EMPLOYEE:VIEW_ALL"))).toBe(false);
  });

  it("does not let an add or update permission open a page without its view", () => {
    const has = holding("SHIFT:CREATE", "SHIFT:ASSIGN", "MANUAL_PUNCH:CREATE", "PAYROLL_RUN:CREATE", "BONUS:CREATE");
    for (const page of ["shift/bulk-assign", "attendance/manual-punch", "salary/calculation", "salary/bonus"]) {
      expect(satisfiesAccess(accessForPath(page), has)).toBe(false);
    }
  });

  it("looks a page up with or without a leading slash", () => {
    expect(accessForPath("/attendance/register")).toBe(PAGE_ACCESS["attendance/register"]);
  });
});

describe("support logins", () => {
  const everything = () => true;

  it("never open a person's own records", () => {
    SELF_SERVICE_PAGES.forEach((page) => {
      expect(PAGE_ACCESS[page]).toBeDefined();
      expect(canOpenPage(page, everything, true)).toBe(false);
      expect(canOpenPage(`/${page}`, everything, false)).toBe(true);
    });
  });

  it("still open the pages their permissions allow", () => {
    expect(canOpenPage("employee", everything, true)).toBe(true);
    expect(canOpenPage("employee", () => false, true)).toBe(false);
  });
});
