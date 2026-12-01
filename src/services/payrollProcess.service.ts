import { api } from "./api.client";

/**
 * Guided monthly payroll process (batches and ordered steps).
 * The server enforces the order; this is only the client for it.
 * Calls reject with the server's message string, like the other services.
 */

export type StepStatus = "LOCKED" | "TODO" | "IN_PROGRESS" | "DONE" | "NOT_APPLICABLE";

export interface StepView {
  number: number;
  key: string;
  title: string;
  description: string;
  mandatory: boolean;
  kind: "AUTO" | "MANUAL";
  status: StepStatus;
  done: number;
  total: number;
  message?: string | null;
  lockedReason?: string | null;
  canMarkNotApplicable: boolean;
  openPath?: string | null;
  completedBy?: string | null;
  completedAt?: string | null;
  remark?: string | null;
}

export interface RunInfo {
  id: number;
  status: string;
  approvedBy?: string | null;
  triggeredBy?: string | null;
}

export interface BatchView {
  id: number;
  payMonth: string;
  name: string;
  scopeType: string;
  scopeDesc?: string | null;
  status: "OPEN" | "RUN_CREATED" | "CLOSED" | "CANCELLED";
  memberCount: number;
  heldCount: number;
  membershipFrozen: boolean;
  run?: RunInfo | null;
  currentStep: number;
  enforced: boolean;
  steps: StepView[];
  createdBy?: string | null;
  createdAt?: string | null;
}

export interface MemberView {
  empNo: string;
  empName: string;
  state: "IN" | "HELD" | "RELEASED";
  holdReason?: string | null;
  heldBy?: string | null;
  heldAt?: string | null;
  attendanceStatus?: string | null;
  attendanceStale: boolean;
}

export interface ReadinessIssue {
  empNo: string;
  area: string;
  code: string;
  severity: "BLOCKER" | "WARNING";
  message: string;
  fixPath?: string | null;
}

export interface ReadinessEmployee {
  empNo: string;
  empName: string;
  issues: ReadinessIssue[];
}

export interface ReviewColumn { key: string; title: string; money: boolean }
export interface StepReview {
  stepKey: string;
  summary: string;
  columns: ReviewColumn[];
  rows: Record<string, any>[];
  editPath?: string | null;
  /** Line-level rows for the incentive / allowance & deduction steps, so each can be removed. */
  items?: StepItem[] | null;
}

export interface StepItem {
  assignId: number;
  empNo: string;
  empName: string;
  name: string;
  type: string;
  amount: number;
  recurring: boolean;
}

export interface VariableOption { id: number; name: string }

export interface ReadinessReport {
  payMonth: string;
  memberCount: number;
  blockedEmployees: number;
  blockerCount: number;
  warningCount: number;
  blockersByArea: Record<string, number>;
  employees: ReadinessEmployee[];
}

export interface CreateBatchPayload {
  payMonth: string;
  name: string;
  scopeDesc?: string;
  branchIds?: number[];
  divisionIds?: number[];
  departmentIds?: number[];
  empNos?: string[];
}

export interface CreateBatchResult {
  batchId: number;
  added: number;
  alreadyInOtherBatch: string[];
  notActive: string[];
  joinsAfterMonth: string[];
}

export interface FinalizeResult {
  finalized: number;
  alreadyFinalized: number;
  failed: { empNo: string; reason: string }[];
}

export interface BatchEvent {
  stepKey?: string | null;
  action: string;
  detail?: string | null;
  actor?: string | null;
  at?: string | null;
}

export interface ProcessConfig {
  enabled: boolean;
  enforceFrom: string;
  legacyPagesVisible: boolean;
}

const BASE = "payroll/process";

async function call<T>(fn: () => Promise<any>, fallback: string): Promise<{ data: T; message?: string }> {
  try {
    const res = await fn();
    return { data: res.data?.data as T, message: res.data?.message };
  } catch (error: any) {
    throw error?.response?.data?.message || fallback;
  }
}

export const payrollProcessService = {
  getConfig: () => call<ProcessConfig>(() => api.get(`${BASE}/config`), "Failed to load process settings"),

  listBatches: (payMonth: string) =>
    call<BatchView[]>(() => api.get(`${BASE}/batches`, { params: { payMonth } }), "Failed to load batches"),

  getBatch: (id: number) => call<BatchView>(() => api.get(`${BASE}/batches/${id}`), "Failed to load the batch"),

  getMembers: (id: number) =>
    call<MemberView[]>(() => api.get(`${BASE}/batches/${id}/members`), "Failed to load the batch members"),

  getReadiness: (id: number) =>
    call<ReadinessReport>(() => api.get(`${BASE}/batches/${id}/readiness`), "Failed to run the readiness check"),

  getStepReview: (id: number, key: string) =>
    call<StepReview>(() => api.get(`${BASE}/batches/${id}/steps/${key}/review`), "Failed to load this step's details"),

  getStepVariables: (id: number, key: string) =>
    call<VariableOption[]>(() => api.get(`${BASE}/batches/${id}/steps/${key}/variables`), "Failed to load the list"),

  addStepItems: (id: number, key: string, payload: { variableId: number; amount: number; empNos: string[] }) =>
    call<any>(() => api.post(`${BASE}/batches/${id}/steps/${key}/items`, payload), "Failed to add"),

  removeStepItem: (id: number, key: string, assignId: number, empNo: string) =>
    call<any>(() => api.delete(`${BASE}/batches/${id}/steps/${key}/items/${assignId}/${encodeURIComponent(empNo)}`), "Failed to remove"),

  calculateOvertime: (id: number) =>
    call<number>(() => api.post(`${BASE}/batches/${id}/steps/OVERTIME/calculate`, {}), "Failed to calculate overtime"),

  getEvents: (id: number) =>
    call<BatchEvent[]>(() => api.get(`${BASE}/batches/${id}/events`), "Failed to load the activity log"),

  createBatch: (payload: CreateBatchPayload) =>
    call<CreateBatchResult>(() => api.post(`${BASE}/batches`, payload), "Failed to create the batch"),

  addMembers: (id: number, empNos: string[]) =>
    call<string[]>(() => api.post(`${BASE}/batches/${id}/members`, { empNos }), "Failed to add employees"),

  holdBack: (id: number, empNo: string, reason: string) =>
    call<void>(() => api.post(`${BASE}/batches/${id}/hold`, { empNo, reason }), "Failed to hold the employee back"),

  cancelBatch: (id: number) => call<void>(() => api.post(`${BASE}/batches/${id}/cancel`), "Failed to cancel the batch"),

  syncAttendance: (id: number) =>
    call<number>(() => api.post(`${BASE}/batches/${id}/sync`), "Failed to start the attendance sync"),

  finalizeAttendance: (id: number) =>
    call<FinalizeResult>(() => api.post(`${BASE}/batches/${id}/finalize`), "Failed to finalize attendance"),

  completeStep: (id: number, key: string, remark?: string) =>
    call<void>(() => api.post(`${BASE}/batches/${id}/steps/${key}/complete`, { remark }), "Failed to confirm the step"),

  markNotApplicable: (id: number, key: string, remark?: string) =>
    call<void>(() => api.post(`${BASE}/batches/${id}/steps/${key}/not-applicable`, { remark }), "Failed to mark the step"),

  reopenStep: (id: number, key: string) =>
    call<void>(() => api.post(`${BASE}/batches/${id}/steps/${key}/reopen`), "Failed to reopen the step"),

  createRun: (id: number) => call<any>(() => api.post(`${BASE}/batches/${id}/run`), "Failed to create the payroll run"),

  approve: (id: number) => call<any>(() => api.post(`${BASE}/batches/${id}/approve`), "Failed to approve the payroll"),

  unapprove: (id: number, reason: string) =>
    call<any>(() => api.post(`${BASE}/batches/${id}/unapprove`, { reason }), "Failed to withdraw the approval"),

  discardRun: (id: number, reason: string) =>
    call<any>(() => api.post(`${BASE}/batches/${id}/discard-run`, { reason }), "Failed to discard the run"),

  publish: (id: number) => call<any>(() => api.post(`${BASE}/batches/${id}/publish`), "Failed to publish the payslips"),

  close: (id: number) => call<void>(() => api.post(`${BASE}/batches/${id}/close`), "Failed to close the batch"),

  /** All payroll runs, newest first; used to show the months paid before the process existed. */
  listAllRuns: () => call<any[]>(() => api.get("payroll/runs"), "Failed to load payroll runs"),
};
