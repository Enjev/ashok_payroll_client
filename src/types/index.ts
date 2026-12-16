/**
 * Shared TypeScript interfaces for the Payroll application.
 * Centralized here to avoid duplication and ensure consistency across components.
 */

// =============================================================================
// API Response Types
// =============================================================================

/** Standard API response wrapper from backend */
export interface ApiResponse<T = unknown> {
  status: string;
  message?: string;
  errmessage?: string;
  data: T;
}

/** Paginated API response */
export interface PaginatedResponse<T> {
  content: T[];
  totalElements: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
}

// =============================================================================
// Auth & User Types
// =============================================================================

/** User permission code in ENTITY:OPERATION format */
export type PermissionCode = string;

/** Auth user profile */
export interface UserProfile {
  id: number;
  username: string;
  email: string;
  roles: string[];
  permissions: PermissionCode[];
}

// =============================================================================
// Employee Domain Types
// =============================================================================

/** Employee status enum */
export type EmployeeStatus = "DRAFT" | "PENDING" | "ACTIVE" | "APPROVED" | "REJECTED" | "RESIGNED" | "EXITED";

/** Basic employee reference used in dropdowns and search results */
export interface EmployeeSummary {
  empNo: string;
  firstName: string;
  lastName: string;
  email?: string;
  department?: string;
  designation?: string;
  status?: EmployeeStatus;
}

// =============================================================================
// Master Setting Domain Types
// =============================================================================

/** Bank branch data */
export interface BranchData {
  branchId?: number;
  branchName: string;
  ifscCode: string;
  bankId?: number;
  isActive?: boolean;
}

/** Company Bank Account data */
export interface CompanyBankAccountData {
  bankAccountId?: number;
  companyId: number;
  companyCode?: string;
  companyName?: string;
  bankName: string;
  ifscCode: string;
  accountNumber: string;
  accountType: "Saving" | "OCC Account" | "OD Account" | "Current Account" | "Loan" | "BG" | "MMD" | "FD" | string;
  accountPurpose: string;
  city: string;
  status: string;
  isActive: boolean;
  createdBy?: string;
  createdDateTime?: string;
  updatedBy?: string;
  updatedDateTime?: string;
}

/** Company Bank Account request payload */
export interface CompanyBankAccountRequest {
  bankAccountId?: number;
  companyId: number;
  bankName: string;
  ifscCode: string;
  accountNumber: string;
  accountType: string;
  accountPurpose: string;
  city: string;
  status?: string;
  isActive?: boolean;
}

/** Benefits norms configuration */
export interface BenefitsNorm {
  id?: number;
  benefitName: string;
  minimumLimit: number;
  ceilingLimit: number;
  employeeContribution: number;
  employerContribution: number;
  employerEPS: number;
  epfAdmin: number;
  edli: number;
  edliAdmin: number;
  belowMinEmployee: number;
  belowMinEmployer: number;
  aboveCeilingEmployee: number;
  aboveCeilingEmployer: number;
  aboveCeilingBase: "CEILING" | "ACTUAL";
  effectiveFrom: string;
  /** Last day this version applies; empty while it is the latest version. */
  effectiveTo?: string | null;
  createdDateTime?: string;
  createdBy?: string;
  updatedDateTime?: string;
  updatedBy?: string;
}

// =============================================================================
// Salary Domain Types
// =============================================================================

/** IT Declaration section data */
export interface ItDeclarationData {
  id?: number;
  section80c: number;
  section80d: number;
  hraRentMonthly: number;
  homeLoanInterest: number;
  nps80ccd: number;
  otherDeductions: number;
  status?: string;
}

/** POI (Proof of Investment) record */
export interface PoiRecord {
  id: number;
  empNo: string;
  empName: string;
  section: string;
  amountClaimed: number;
  status: string;
  fileName: string;
}

// =============================================================================
// Attendance Domain Types
// =============================================================================

/** Payload for manually recording an attendance day (admin override) */
export interface ManualAttendanceRequest {
  empNo: string;
  attendDate: string;       // YYYY-MM-DD
  status: string;
  shiftId?: number;
  inTime?: string;          // HH:mm:ss
  outTime?: string;         // HH:mm:ss
  overtimeMins?: number;
  permissionMins?: number;
  onDutyMins?: number;
  remarks?: string;
  branchId?: number;
}

export type ManualPunchRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

/**
 * A manual punch-in awaiting (or past) approval. `current*` is the day as it stood when the
 * request was raised; `proposed*` is what approving it will change the day to.
 */
export interface ManualPunchRequest {
  id: number;
  empNo: string;
  empName: string;
  departmentName?: string;
  branchName?: string;
  attendDate: string;
  branchId?: number;
  shiftId?: number;
  shiftName?: string;

  currentStatus?: string;
  currentFirstIn?: string;
  currentLastOut?: string;
  currentWorkHours?: number;
  currentPunchCount?: number;
  currentIsManualOverride?: boolean;

  proposedStatus: string;
  proposedInTime?: string;
  proposedOutTime?: string;
  proposedOvertimeMins?: number;
  proposedPermissionMins?: number;
  proposedOnDutyMins?: number;
  remarks?: string;

  status: ManualPunchRequestStatus;
  currentLevel: number;

  requestedByEmpNo?: string;
  requestedByName?: string;
  requestedAt?: string;

  approverEmpNo?: string;
  approverName?: string;
  approverNotes?: string;
  approvedAt?: string;

  rejectedBy?: string;
  rejectedByName?: string;
  rejectedAt?: string;
  rejectionReason?: string;

  appliedSummaryId?: number;
}

export interface ManualPunchSummary {
  totalRequests: number;
  pendingApprovals: number;
  approved: number;
  rejected: number;
  cancelled: number;
}

export interface ManualPunchAction {
  action: 'APPROVE' | 'REJECT';
  notes?: string;
  rejectionReason?: string;
  level?: number;
}

/** Manual Attendance Report record row */
export interface ManualAttendanceReportRow {
  punchId: number;
  empNo: string;
  empName: string;
  salaryCategory: string;
  division: string;
  department: string;
  designation: string;
  branchId: number;
  branchName: string;
  attendDate?: string;
  status?: string;
  shiftId?: number;
  shiftName?: string;
  punchTime: string;
  punchDirection: string; // IN, OUT
  punchLocation?: string;
  punchSource: string; // MANUAL
  inTime?: string;
  outTime?: string;
}

/** Query params for manual attendance report */
export interface ManualAttendanceReportParams {
  startDate: string;
  endDate: string;
  branchId?: number;
  divisionId?: number;
  departmentId?: number;
  shiftId?: number;
  designationId?: number;
  salaryCategoryId?: number;
  punchDirection?: string;
  searchTerm?: string;
}

/** Current Salary Detail Report record item */
export interface CurrentSalaryDetailItem {
  empNo: string;
  empName: string;
  department: string;
  division?: string;
  designation?: string;
  salaryCategory?: string;
  branchId?: number;
  branchName?: string;
  grade?: string;
  dos?: string; // Last Date of Increment
  doj?: string; // Date of Joining
  basic: number;
  da: number;
  hra: number;
  waAndOther: number;
  total: number;
  variables?: Record<string, number>;
}

/** Current Salary Detail Report API response */
export interface CurrentSalaryReportResponse {
  masterVariables: string[];
  records: CurrentSalaryDetailItem[];
}

/** Query params for current salary report */
export interface CurrentSalaryReportParams {
  branchId?: number;
  divisionId?: number;
  departmentId?: number;
  designationId?: number;
  salaryCategoryId?: number;
  grade?: string;
  searchTerm?: string;
}

/** Allowance & Deduction Periodical Report Item */
export interface AllowanceDeductionReportItem {
  sno?: number;
  empNo: string;
  empName: string;
  category?: string;
  department?: string;
  division?: string;
  designation?: string;
  branchName?: string;
  branchId?: number;
  gender?: string;
  accommodation?: string;
  variableId?: number;
  variableName: string;
  amount: number;
  variableType: string;
  payMonth?: string;
  calculationDetail?: string;
  source?: 'MASTER_RULE' | 'ASSIGNED';
}

/** Allowance & Deduction Periodical Report API Response */
export interface AllowanceDeductionReportResponse {
  payMonth: string;
  totalRecords: number;
  totalEmployees: number;
  totalIncentives: number;
  totalDeductions: number;
  netAmount: number;
  records: AllowanceDeductionReportItem[];
  /** True when rule-calculated rows were cut short and the totals under-count */
  truncated?: boolean;
  warning?: string | null;
}

/** Query params for Allowance & Deduction Periodical Report */
export interface AllowanceDeductionReportParams {
  payMonth?: string;
  branchId?: number;
  divisionId?: number;
  departmentId?: number;
  designationId?: number;
  gender?: string;
  accommodation?: string;
  categoryId?: number;
  variableType?: string;
  variableId?: number;
  variableName?: string;
  searchTerm?: string;
}

/** Query params for the work-validation report endpoint */
export interface WorkValidationParams {
  startDate: string;
  endDate: string;
  includeAbsent?: boolean;
  branchId?: number;
  divisionId?: number;
  departmentId?: number;
  shiftId?: number;
  categoryName?: string;
  status?: string;
  attendanceStatus?: string;
  searchTerm?: string;
  /** How the rows are grouped and ordered; the API's default is Division > Department > Shift for the groups. */
  groupBy?: 'OVERALL' | 'CATEGORY' | 'SHIFT';
  page?: number;
  size?: number;
}

// =============================================================================
// Common Utility Types
// =============================================================================

/** Generic key-value pair */
export interface KeyValue {
  id: number;
  name: string;
}

/** View mode toggle for table/card layouts */
export type ViewMode = "table" | "card";
