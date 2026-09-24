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
  effectiveFrom: string;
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
  inTime?: string;          // HH:mm:ss
  outTime?: string;         // HH:mm:ss
  overtimeMins?: number;
  permissionMins?: number;
  onDutyMins?: number;
  remarks?: string;
  branchId?: number;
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
