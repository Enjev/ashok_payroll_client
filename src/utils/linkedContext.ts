/**
 * Context handed over by a link from Payroll Process (?month=2026-10&emp=10264), so the page you land on is
 * already filtered to the batch being worked on. Pure and cheap: it only reads the address once.
 */
export interface LinkedContext {
  /** Pay month as YYYY-MM, or null. */
  month: string | null;
  /** Employee number, or null. */
  emp: string | null;
}

export const readLinkedContext = (search: string = typeof window !== "undefined" ? window.location.search : ""): LinkedContext => {
  const q = new URLSearchParams(search);
  const month = q.get("month");
  const emp = q.get("emp");
  return {
    month: month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : null,
    emp: emp && /^[A-Za-z0-9_-]{1,30}$/.test(emp) ? emp : null,
  };
};
