/**
 * Single source of truth for who may open a page.
 *
 * Both the route guard (PermissionRoute) and the side navigation read this registry, so a page can
 * never be visible in the menu but bounced by its route, or the reverse.
 *
 * Rule: a page opens only with its VIEW permission. Create / update / delete / approve permissions
 * never open a page on their own; they only enable the buttons inside a page the user can already
 * see, and the matching API enforces the same operation. Pages that exist only to perform an action
 * (add employee, apply leave, run payroll...) additionally require that action.
 *
 * An access rule is a list of groups. Every group must be satisfied (AND) and a group is satisfied
 * by holding any one of its permissions (OR):
 *
 *   [["EMPLOYEE:VIEW_ALL", "EMPLOYEE:VIEW_OWN"], ["EMPLOYEE:CREATE"]]
 *    = (VIEW_ALL or VIEW_OWN) and CREATE
 *
 * The keys are route paths exactly as declared in app.route.tsx (no leading slash).
 */
export type Access = string[][];

/** Employee views, narrowest last. Approval inboxes and employee-based pages open with any of them. */
export const EMPLOYEE_SCOPE_VIEWS = [
  "EMPLOYEE:VIEW_ALL",
  "EMPLOYEE:VIEW_BRANCHWISE",
  "EMPLOYEE:VIEW_DIVISIONWISE",
  "EMPLOYEE:VIEW_DEPARTMENTWISE",
];
export const EMPLOYEE_VIEWS = [...EMPLOYEE_SCOPE_VIEWS, "EMPLOYEE:VIEW_OWN"];

/** Master Setting pages share one umbrella: PAYROLL_SETTINGS. */
const MASTER: Access = [["PAYROLL_SETTINGS:VIEW_ALL"]];
const WEB_SETTINGS: Access = [["WEBSITE_SETTINGS:VIEW_ALL"]];

const SALARY_VIEWS = [
  "SALARY:VIEW_ALL",
  "SALARY_ASSIGNMENT:VIEW_ALL",
  "SALARY_ASSIGNMENT:VIEW_OWN",
  "PAYROLL_RUN:VIEW_ALL",
  "PAYSLIP:VIEW_ALL",
  "PAYSLIP:VIEW_OWN",
  "BONUS:VIEW_ALL",
  "LOAN:VIEW_ALL",
  "LOAN:VIEW_OWN",
  "ALLOWANCE_DEDUCTION:VIEW_ALL",
  "PAYMENT_DISTRIBUTION:VIEW_ALL",
  "IT_DECLARATION:VIEW_ALL",
  "SALARY_ABSTRACT:VIEW_ALL",
];

const REPORT_VIEWS = [
  "ATTENDANCE_REGISTER:VIEW_ALL",
  "ATTENDANCE_REGISTER:VIEW_TEAM",
  "REPORT_AUTOMATIC:VIEW_ALL",
  "REPORT_ABSENTEEISM:VIEW_ALL",
  "REPORT_WORK_VALIDATION:VIEW_ALL",
  "REPORT_MANUAL_ATTENDANCE:VIEW_ALL",
  "REPORT_CURRENT_SALARY:VIEW_ALL",
  "REPORT_ALLOWANCE_DEDUCTION:VIEW_ALL",
  "PAYROLL_SETTINGS:VIEW_ALL",
  "REPORT_SALARY:VIEW_ALL",
  "REPORT_PAYROLL_DOCS:VIEW_ALL",
  "PAYSLIP:VIEW_ALL",
  "SALARY_ABSTRACT:VIEW_ALL",
  "OVERTIME_REPORT:VIEW_ALL",
  "LEAVE_REPORT:VIEW_ALL",
  "ON_DUTY:VIEW_ALL",
  "PERFORMANCE_DASHBOARD:VIEW_ALL",
  "HR_OVERVIEW:VIEW_ALL",
];

const WORKER_PROMOTION_VIEW = ["WORKER_PROMOTION:VIEW_ALL"];

export const PAGE_ACCESS: Record<string, Access> = {
  // ── Dashboards & reports ────────────────────────────────────────────────
  "dashboard/:sectionKey": [["DASHBOARD:VIEW_ALL"]],
  "hr-overview": [["HR_OVERVIEW:VIEW_ALL"]],
  "reports/work-performance": [["PERFORMANCE_DASHBOARD:VIEW_ALL"]],
  reports: [REPORT_VIEWS],
  "reports/work-validation": [["REPORT_WORK_VALIDATION:VIEW_ALL"]],
  // Task work reads through the Work Performance permission: it is the same people and the same ratings.
  "reports/task-work": [["PERFORMANCE_DASHBOARD:VIEW_ALL"]],
  "reports/automatic-report": [["REPORT_AUTOMATIC:VIEW_ALL"]],
  "reports/absenteeism-report": [["REPORT_ABSENTEEISM:VIEW_ALL"]],
  "reports/week-off-report": [["REPORT_ABSENTEEISM:VIEW_ALL"]],
  "reports/manual-attendance-report": [["REPORT_MANUAL_ATTENDANCE:VIEW_ALL"]],
  "reports/current-salary-detail-report": [["REPORT_CURRENT_SALARY:VIEW_ALL"]],
  "reports/allowance-deduction-report": [["REPORT_ALLOWANCE_DEDUCTION:VIEW_ALL"]],
  "reports/work-grade-report": [["REPORT_WORK_VALIDATION:VIEW_ALL"]],
  // Bus travel history sits with the other salary reports; Payroll Settings viewers (who manage the travel rules) may open it too.
  "reports/bus-travel-report": [["REPORT_ALLOWANCE_DEDUCTION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]],
  "reports/salary-report": [["REPORT_SALARY:VIEW_ALL"]],
  "reports/payroll-documents": [["REPORT_PAYROLL_DOCS:VIEW_ALL"]],
  "reports/payslip-print": [["PAYSLIP:VIEW_ALL"]],

  // ── Employee ────────────────────────────────────────────────────────────
  employee: [EMPLOYEE_VIEWS],
  "employee/helper-list": [["HELPER:VIEW_ALL"]],
  "employee/add": [EMPLOYEE_VIEWS, ["EMPLOYEE:CREATE"]],
  "employee/log-performance": [["PERFORMANCE_LOG:VIEW_ALL"]],
  "employee/view/:empNo": [["EMPLOYEE:VIEW_DETAIL"]],
  "employee/:employeeId/exit-process": [EMPLOYEE_VIEWS],
  "employee/:employeeId/exit-process/:exitId/settlement": [EMPLOYEE_VIEWS],
  "employee/exitprocess/apply-resignation": [["EXIT_PROCESS:VIEW_OWN"], ["EXIT_PROCESS:APPLY", "EMPLOYEE:UPDATE_OWN"]],
  "employee/exitprocess/resignation-approvals": [EMPLOYEE_VIEWS, ["EXIT_PROCESS:APPROVE", "EMPLOYEE:APPROVE"]],
  "employee/promotion": [EMPLOYEE_VIEWS, ["EMPLOYEE:UPDATE"]],
  // Approval chain HOD -> GM -> MD; HR with the all-employee view sees the whole chain.
  "employee/promotion-approvals": [["PROMOTION_APPROVAL:VIEW_ALL"], ["EMPLOYEE:VIEW_ALL"]],
  "employee/grade-assignment": [["GRADE_ASSIGNMENT:VIEW_ALL"]],
  "employee/worker-promotion": [WORKER_PROMOTION_VIEW],
  "worker-promotion": [WORKER_PROMOTION_VIEW],
  "employee/worker-promotion/initiate": [WORKER_PROMOTION_VIEW, ["WORKER_PROMOTION:CREATE"]],
  "employee/worker-promotion/dossier/:id": [WORKER_PROMOTION_VIEW],
  "employee/worker-promotion/audit-history": [WORKER_PROMOTION_VIEW],
  "attendance/work-management": [["WORK_MANAGEMENT:VIEW_ALL", "WORK_MANAGEMENT:VIEW_OWN"]],
  "work-management": [["WORK_MANAGEMENT:VIEW_ALL", "WORK_MANAGEMENT:VIEW_OWN"]],

  // ── Master Setting (umbrella) ───────────────────────────────────────────
  payrollsettings: MASTER,
  "payrollsettings/job-detail": MASTER,
  "payrollsettings/work-grade": MASTER,
  "payrollsettings/required-man-power": MASTER,
  "payrollsettings/division": MASTER,
  "payrollsettings/department": MASTER,
  "payrollsettings/language": MASTER,
  "payrollsettings/skills": MASTER,
  "payrollsettings/recommendation": MASTER,
  "payrollsettings/religion": MASTER,
  "payrollsettings/nationality": MASTER,
  "payrollsettings/bloodgroup": MASTER,
  "payrollsettings/work-capacity": MASTER,
  "payrollsettings/designation": MASTER,
  "payrollsettings/variable": MASTER,
  "payrollsettings/shift": [["SHIFT:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]],
  "payrollsettings/salarycategory": MASTER,
  "payrollsettings/rate-multiplier": MASTER,
  "payrollsettings/attendance-reward": MASTER,
  "payrollsettings/food-deduction": MASTER,
  "payrollsettings/travel-deduction": MASTER,
  "payrollsettings/travel-deduction/:id/employees": MASTER,
  "payrollsettings/bonus-master": MASTER,
  "payrollsettings/educational-institutions": MASTER,
  "payrollsettings/universities": MASTER,
  "payrollsettings/universities/:universityId/institutions": MASTER,
  "payrollsettings/kyc-category": MASTER,
  "payrollsettings/machine": MASTER,
  "payrollsettings/task": [["TASK_MASTER:VIEW_ALL"]],
  "payrollsettings/banklisting": MASTER,
  "payrollsettings/banks/:bankId/branches": MASTER,
  "payrollsettings/company": MASTER,
  "payrollsettings/company/:companyId/bank-accounts": MASTER,
  "payrollsettings/location/countries": MASTER,
  "payrollsettings/location/countries/:countryId/states": MASTER,
  "payrollsettings/location/countries/:countryId/states/:stateId/districts": MASTER,
  "payrollsettings/previous-employers": MASTER,
  "payrollsettings/branch": MASTER,
  "payrollsettings/accommodation": MASTER,
  "payrollsettings/benefits-norms": MASTER,
  "payrollsettings/devices": [["ATTENDANCE_DEVICE:VIEW"]],
  "permission/settings": MASTER,
  "salary/calculation-settings": MASTER,

  // ── Salary ──────────────────────────────────────────────────────────────
  salary: [SALARY_VIEWS],
  "salary/payment-distribution": [["PAYMENT_DISTRIBUTION:VIEW_ALL"]],
  "salary/payments-due": [["PAYMENT_DISTRIBUTION:VIEW_ALL"]],
  "salary/bonus": [["BONUS:VIEW_ALL"]],
  "salary/assignment": [["SALARY_ASSIGNMENT:VIEW_ALL", "SALARY_ASSIGNMENT:VIEW_OWN"]],
  "salary/assignment/add": [["SALARY_ASSIGNMENT:VIEW_ALL"], ["SALARY_ASSIGNMENT:CREATE"]],
  "salary/assignment/increment": [["SALARY_ASSIGNMENT:VIEW_ALL"], ["SALARY_INCREMENT:CREATE", "SALARY_ASSIGNMENT:CREATE"]],
  "salary/assignment/audit": [["SALARY_AUDIT:VIEW_ALL", "SALARY_ASSIGNMENT:VIEW_ALL", "SALARY_ASSIGNMENT:VIEW_OWN"]],
  "salary/assignment/approvals": [["SALARY_ASSIGNMENT:VIEW_ALL"], ["SALARY_ASSIGNMENT:APPROVE"]],
  "salary/it-declaration-approvals": [["IT_DECLARATION:VIEW_ALL"], ["IT_DECLARATION:APPROVE", "SALARY_ASSIGNMENT:APPROVE"]],
  "salary/calculation": [["PAYROLL_RUN:VIEW_ALL"], ["PAYROLL_RUN:CREATE"]],
  "salary/process": [["PAYROLL_RUN:VIEW_ALL"]],
  "salary/process/:batchId": [["PAYROLL_RUN:VIEW_ALL"]],
  "salary/employee-month": [["PAYROLL_RUN:VIEW_ALL"]],
  "salary/payroll-runs": [["PAYROLL_RUN:VIEW_ALL"]],
  "salary/loans": [["LOAN:VIEW_ALL", "LOAN:VIEW_OWN"]],
  "salary/loans/record": [["LOAN:VIEW_ALL"], ["LOAN:CREATE"]],
  "salary/loans/types": [["LOAN:VIEW_ALL", "LOAN:VIEW_OWN"]],
  "salary/loans/record-payment/:id": [["LOAN:VIEW_ALL"], ["LOAN:CREATE"]],
  "salary/abstract": [["SALARY_ABSTRACT:VIEW_ALL"]],
  "salary/payslips": [["PAYSLIP:VIEW_ALL", "PAYSLIP:VIEW_OWN"]],
  "salary/allowance-deduction": [["ALLOWANCE_DEDUCTION:VIEW_ALL"]],
  "salary/allowance-deduction/add-assign": [["ALLOWANCE_DEDUCTION:VIEW_ALL"], ["ALLOWANCE_DEDUCTION:CREATE"]],

  // ── Overtime ────────────────────────────────────────────────────────────
  "overtime/approvals": [EMPLOYEE_VIEWS, ["OVERTIME:APPROVE"]],
  "overtime/report": [["OVERTIME_REPORT:VIEW_ALL"]],
  "overtime/payment": [["OVERTIME_PAYMENT:VIEW_ALL"]],

  // ── Leave ───────────────────────────────────────────────────────────────
  "leave/apply": [["LEAVE:VIEW_OWN"], ["LEAVE:APPLY"]],
  "leave/balances": [["LEAVE_BALANCE:VIEW_OWN", "LEAVE_BALANCE:VIEW_ALL", "LEAVE:VIEW_OWN"]],
  "leave/approvals": [EMPLOYEE_VIEWS, ["LEAVE:APPROVE"]],
  "leave/calendar": [["LEAVE:VIEW_OWN"]],
  "leave/holidays": [["HOLIDAY:VIEW_ALL"]],
  "leave/earned-leave": [["EARNED_LEAVE:VIEW_ALL", "LEAVE:VIEW_OWN"]],
  "leave/settings": [["LEAVE_TYPE:VIEW_ALL"]],
  "leave/report": [["LEAVE_REPORT:VIEW_ALL"]],

  // ── Attendance ──────────────────────────────────────────────────────────
  attendance: [["ATTENDANCE:VIEW_OWN", "ATTENDANCE:VIEW_ALL"]],
  "attendance/register": [["ATTENDANCE_REGISTER:VIEW_ALL", "ATTENDANCE_REGISTER:VIEW_TEAM"]],
  "attendance/monthly-summary": [["MONTHLY_SUMMARY:VIEW_ALL"]],
  "attendance/decide": [["ATTENDANCE_CORRECTION:VIEW_ALL"]],
  "attendance/details/:empId": [["ATTENDANCE:VIEW_ALL", "ATTENDANCE_REGISTER:VIEW_ALL", "ATTENDANCE_REGISTER:VIEW_TEAM"]],
  "attendance/manual-punch": [["MANUAL_PUNCH:VIEW"]],
  "attendance/manual-punch/bulk": [["MANUAL_PUNCH:VIEW"], ["MANUAL_PUNCH:CREATE"]],
  "attendance/manual-punch/approvals": [EMPLOYEE_VIEWS, ["MANUAL_PUNCH:APPROVE"]],
  "attendance/unregistered-punches": [["UNREGISTERED_PUNCH:VIEW_ALL"]],
  "attendance/devices": [["ATTENDANCE_DEVICE:VIEW"]],

  // ── Permission / On-Duty ────────────────────────────────────────────────
  permission: [["ON_DUTY:VIEW_OWN", "ON_DUTY:VIEW_ALL"]],
  "permission/approvals": [EMPLOYEE_VIEWS, ["ON_DUTY:APPROVE"]],
  "permission/report": [["ON_DUTY:VIEW_ALL"]],

  // ── Shift ───────────────────────────────────────────────────────────────
  "shift/roster": [["SHIFT_ROSTER:VIEW_ALL", "SHIFT:VIEW_ALL"]],
  "shift/bulk-assign": [["SHIFT_ROSTER:VIEW_ALL", "SHIFT:VIEW_ALL"], ["SHIFT:CREATE", "SHIFT:ASSIGN"]],

  // ── Web settings (super admin) ──────────────────────────────────────────
  "superadmin/website-settings": WEB_SETTINGS,
  "superadmin/roles": WEB_SETTINGS,
  "superadmin/entity-operation-setup": WEB_SETTINGS,
  "superadmin/access-roles": WEB_SETTINGS,
  "superadmin/role-permissions-again": WEB_SETTINGS,
  "superadmin/cron-jobs": WEB_SETTINGS,
  "superadmin/locked-sign-ins": [["WEBSITE_SETTINGS:VIEW_ALL"], ["LOGIN_UNLOCK:UPDATE", "WEBSITE_SETTINGS:UPDATE"]],
};

/** True when `has` satisfies every group of the rule. An unknown or empty rule denies. */
export const satisfiesAccess = (access: Access | undefined, has: (permission: string) => boolean): boolean => {
  if (!access || access.length === 0) return false;
  return access.every((group) => group.some((permission) => has(permission)));
};

/** A person's own records. Support logins have no employee record, so these never open for them. */
export const SELF_SERVICE_PAGES = [
  "attendance",
  "leave/apply",
  "leave/calendar",
  "permission",
  "employee/exitprocess/apply-resignation",
];

/** The page check used by the routes, the menu and the landing page. */
export const canOpenPage = (page: string, has: (permission: string) => boolean, support: boolean): boolean => {
  const key = page.replace(/^\//, "");
  if (support && SELF_SERVICE_PAGES.includes(key)) return false;
  return satisfiesAccess(PAGE_ACCESS[key], has);
};

/** Look a page up by route path; a leading slash is ignored, so links and routes share keys. */
export const accessForPath = (path: string): Access | undefined => PAGE_ACCESS[path.replace(/^\//, "")];
