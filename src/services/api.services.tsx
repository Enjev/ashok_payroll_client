// Shared API client and utilities are in api.client.ts
// This file contains domain-specific service objects only
import { api, API_BASE_URL, debounceEmployeeSearch } from "./api.client";
import { cachedLookup, clearLookupCache } from "./lookupCache";
import type { ManualAttendanceRequest, ManualPunchAction, WorkValidationParams } from "../types";

/**
 * Pulls the server's reason out of a failed **blob** download.
 *
 * With `responseType: "blob"` axios does not parse the body, so `error.response.data` is a Blob
 * and the usual `error.response.data.message` is always `undefined` — the endpoint can return a
 * perfectly clear JSON error ("PDF rendering service is not reachable at ...") and the caller can
 * still only say "download failed". Reading the Blob back as text recovers it.
 *
 * `fallback` is used when the body is absent, is not JSON (a proxy error page, a truncated
 * stream), or carries no `message`.
 */
export const blobErrorMessage = async (error: any, fallback: string): Promise<string> => {
  const body = error?.response?.data;
  if (body instanceof Blob) {
    try {
      const parsed = JSON.parse(await body.text());
      if (parsed?.message) return parsed.message;
    } catch {
      // Not JSON — keep the fallback.
    }
  } else if (typeof body?.message === "string") {
    return body.message;
  }
  return fallback;
};

/**
 * Auth Service (Login, Logout, Register)
 */
const authService = {
  /**
   * Login API Call
   * @param email - 
   * @param password - User's password
   */
  login: async (email: string, password: string) => {
    try {
      const response = await api.post("/auth/login", { username: email, password });
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  verifyOtp: async (tempAuthToken: string, otpCode: string) => {
    try {
      // Pass the tempAuthToken in the payload as required by the backend VerifyOtpRequest
      const response = await api.post("/auth/verify-2fa", {
        tempAuthToken,
        otpCode,
      });
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  resendOtp: async (tempAuthToken: string) => {
    try {
      const response = await api.post("/auth/resend-2fa", {
        tempAuthToken,
      });
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Logout (Remove token)
   */
  logout: async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Backend logout failed", error);
    } finally {
      // SECURITY NOTE: the JWT is currently kept in localStorage, which any script running on the page can read.
      // Risk: an XSS flaw could steal the token (the CSP in security-headers.conf reduces this risk but does not remove it).
      // Planned fix: move the token to an httpOnly + Secure + SameSite cookie set by the API, with the API reading
      // the cookie in JwtAuthenticationFilter and a CSRF token required on state-changing calls.
      // Tracked as a follow-up; do not add new token reads/writes elsewhere in the meantime.
      localStorage.removeItem("token");
      clearLookupCache();
    }
  },

  /**
   * Trigger forgot password email/sms
   */
  requestPasswordReset: async (email: string) => {
    try {
      const response = await api.post("auth/forgot-password", {
        email,
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to request reset link";
    }
  },

  /**
   * Reset password with token
   */
  resetPassword: async (resetToken: string, newPassword: string) => {
    try {
      const response = await api.post("auth/reset-password", {
        resetToken,
        newPassword,
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reset password";
    }
  },

  /**
   * Validate reset token
   */
  validateResetToken: async (resetToken: string) => {
    try {
      const response = await api.get(`auth/validate-reset-token?token=${resetToken}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to validate token";
    }
  },

  /**
   * Change Password
   */
  changePassword: async (request: any) => {
    try {
      const response = await api.post("auth/change-password", request);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to change password";
    }
  },
};

/**
 * User Service (Get User Details, Update Profile)
 */
const userService = {
  /**
   * Fetch Logged-in User Details
   */
  getUserProfile: async () => {
    try {
      const response = await api.get("auth/me");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch user profile";
    }
  },

  /**
   * Fetch Detailed Profile Information for the Logged-in User
   */
  getOwnProfile: async () => {
    try {
      const response = await api.get("users/profile");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch complete profile";
    }
  },

  /**
   * Get Navigation Access
   */

  checkUsernameAvailability: async (username: string) => {
    try {
      const response = await api.get(`users/check-username?username=${username}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to check username availability";
    }
  },

};

/** Everything the Performance Reports filter bar narrows by; empty or missing lists mean "all". */
export interface PerformanceFilterRequest {
  startDate: string;
  endDate: string;
  branchIds?: number[];
  divisions?: string[];
  departments?: string[];
  designations?: string[];
  categoryIds?: number[];
  shiftIds?: number[];
  machines?: string[];
  gradeIds?: number[];
  workLoads?: string[];
  effMin?: number | null;
  effMax?: number | null;
  search?: string;
  /** How the API groups and orders the result; defaults to OVERALL (Division > Department > Shift). */
  groupBy?: 'OVERALL' | 'GRADE' | 'MACHINE' | 'CATEGORY' | 'EMPLOYEE';
}

const superAdmin = {
  getShifts: async () => {
    try {
      const response = await api.get("master/shift/active-list");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch shifts";
    }
  },

  // Recommendation Master
  searchRecommendation: async (search: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/recommendation/search", { params: { search, page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch recommendations";
    }
  },
  getActiveRecommendations: async () => {
    try {
      const response = await api.get("master/recommendation/active");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch active recommendations";
    }
  },
  createRecommendation: async (data: any) => {
    try {
      const response = await api.post("master/recommendation", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create recommendation";
    }
  },
  updateRecommendation: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/recommendation/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update recommendation";
    }
  },

  // Machine Master
  searchMachine: async (search: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/machine/search", { params: { search, page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch machines";
    }
  },
  getMachineById: async (id: number) => {
    try {
      const response = await api.get(`master/machine/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch machine";
    }
  },
  getAllActiveMachines: async () => {
    try {
      const response = await api.get("master/machine/active");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch active machines";
    }
  },
  createMachine: async (data: any) => {
    try {
      const response = await api.post("master/machine", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.response?.data?.error || error.message || "Failed to create machine";
    }
  },
  updateMachine: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/machine/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.response?.data?.error || error.message || "Failed to update machine";
    }
  },
  deleteMachine: async (id: number) => {
    try {
      const response = await api.delete(`master/machine/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete machine";
    }
  },


  // Task Master
  searchTask: async (
    search: string = "",
    page: number = 0,
    size: number = 10,
    divisionId?: number,
    departmentId?: number
  ) => {
    try {
      const response = await api.get("master/task/search", { params: { search, page, size, divisionId, departmentId } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch tasks";
    }
  },
  getAllActiveTasks: async () => {
    try {
      const response = await api.get("master/task/active");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch active tasks";
    }
  },
  createTask: async (data: any) => {
    try {
      const response = await api.post("master/task", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.response?.data?.error || error.message || "Failed to create task";
    }
  },
  updateTask: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/task/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.response?.data?.error || error.message || "Failed to update task";
    }
  },
  deleteTask: async (id: number) => {
    try {
      const response = await api.delete(`master/task/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete task";
    }
  },

  // Job Description Master
  searchJobDetail: async (search: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/job-detail/search", { params: { search, page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch job details";
    }
  },
  getJobDetailById: async (id: number) => {
    try {
      const response = await api.get(`master/job-detail/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch job detail";
    }
  },
  getAllActiveJobDetails: async () => {
    try {
      const response = await api.get("master/job-detail/active");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch active job details";
    }
  },
  createJobDetail: async (data: any) => {
    try {
      const response = await api.post("master/job-detail", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create job detail";
    }
  },
  updateJobDetail: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/job-detail/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update job detail";
    }
  },

  // Work Grade Master
  searchWorkGrade: async (search: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/work-grade/search", { params: { search, page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch work grades";
    }
  },
  // Active grades, readable by any signed-in user (the search above needs payroll settings access).
  getActiveWorkGrades: async () => {
    try {
      const response = await api.get("master/work-grade/active");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch work grades";
    }
  },
  getWorkGradeById: async (id: number) => {
    try {
      const response = await api.get(`master/work-grade/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch work grade";
    }
  },
  createWorkGrade: async (data: any) => {
    try {
      const response = await api.post("master/work-grade", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create work grade";
    }
  },
  updateWorkGrade: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/work-grade/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update work grade";
    }
  },
  getReportingManager: async (empNo: string) => {
    try {
      const response = await api.get(`employees/${empNo}/reporting-manager`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch reporting manager";
    }
  },

  createPromotion: async (promotionData: any) => {
    try {
      const response = await api.post("promotions", promotionData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create promotion";
    }
  },

  // Promotions waiting at the caller's approval stage (HOD, GM or MD). After the MD approves they are
  // applied automatically on the effective date.
  getPendingPromotions: async () => {
    try {
      const response = await api.get("promotions/pending");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load pending promotions";
    }
  },
  // HR overview: every promotion still travelling the HOD -> GM -> MD chain.
  getInProgressPromotions: async () => {
    try {
      const response = await api.get("promotions/in-progress");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load promotions in progress";
    }
  },
  decidePromotion: async (id: number, action: "approve" | "reject", remarks?: string, stage?: string) => {
    try {
      const response = await api.put(`promotions/${id}/${action}`, { remarks, stage });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || `Failed to ${action} promotion`;
    }
  },

  // Machine Assignment APIs
  getUnassignedEmployeesForMachine: async (date: string, params?: any) => {
    try {
      const response = await api.get(`employee/machine-assignment/unassigned`, {
        params: { date, ...params }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch unassigned employees";
    }
  },
  // Task assignment (Work Management > Task Work)
  getAvailableEmployeesForTask: async (date: string, params?: any) => {
    try {
      const response = await api.get(`employee/task-assignment/available-employees`, { params: { date, ...params } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch available employees";
    }
  },
  getTaskAssignments: async (date: string, params?: any) => {
    try {
      const response = await api.get(`employee/task-assignment`, { params: { date, ...params } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch task assignments";
    }
  },
  createTaskAssignment: async (data: any) => {
    try {
      const response = await api.post(`employee/task-assignment`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to assign task";
    }
  },
  updateTaskAssignment: async (id: number | string, data: any) => {
    try {
      const response = await api.put(`employee/task-assignment/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update task assignment";
    }
  },
  addTaskMembers: async (id: number | string, data: any) => {
    try {
      const response = await api.post(`employee/task-assignment/${id}/members`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to add members";
    }
  },
  // Releasing the last active member closes the task; the API answers 409 with code
  // LAST_MEMBER_CONFIRM_REQUIRED until the call is repeated with confirmClose=true. That one error is
  // thrown as { code, message } so the caller can ask the user; every other error is a plain message.
  releaseTaskMembers: async (id: number | string, data: any) => {
    try {
      const response = await api.post(`employee/task-assignment/${id}/members/release`, data);
      return response.data;
    } catch (error: any) {
      const body = error.response?.data;
      if (body?.code) throw { code: body.code, message: body.message };
      throw body?.message || "Failed to release members";
    }
  },
  completeTaskAssignment: async (id: number | string, data: any) => {
    try {
      const response = await api.put(`employee/task-assignment/${id}/complete`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to complete task";
    }
  },
  deleteTaskAssignment: async (id: number | string) => {
    try {
      const response = await api.delete(`employee/task-assignment/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete task assignment";
    }
  },
  getUnassignedEmployeeByEmpNoForMachine: async (empNo: string, date: string) => {
    try {
      const response = await api.get(`employee/machine-assignment/unassigned/${empNo}?date=${date}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch unassigned employee details";
    }
  },

  getAvailableMachinesForShift: async (date: string, shiftId: number) => {
    try {
      const response = await api.get(`employee/machine-assignment/available-machines?date=${date}&shiftId=${shiftId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch available machines";
    }
  },

  getPendingPerformanceForMachine: async (date: string, params?: any) => {
    try {
      const response = await api.get(`employee/machine-assignment/pending-performance`, {
        params: { date, ...params }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch pending performance assignments";
    }
  },

  getCompletedAssignmentsForMachine: async (date: string, params?: any) => {
    try {
      const response = await api.get(`employee/machine-assignment/completed`, {
        params: { date, ...params }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch completed assignments";
    }
  },
  getCompletedAssignmentsForMachineByRange: async (startDate: string, endDate: string, branchId?: number, departmentId?: number, designationId?: number, shiftId?: number) => {
    try {
      const response = await api.get('employee/machine-assignment/completed/range', {
        params: { startDate, endDate, branchId, departmentId, designationId, shiftId }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch completed assignments for date range";
    }
  },

  getPerformanceDashboardData: async (startDate: string, endDate: string, branchId?: number, departmentId?: number, designationId?: number, shiftId?: number) => {
    try {
      const response = await api.get('dashboard/performance/data', {
        params: { startDate, endDate, branchId, departmentId, designationId, shiftId }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch performance dashboard data";
    }
  },

  getTaskPerformanceData: async (startDate: string, endDate: string, branchId?: number, departmentId?: number, designationId?: number) => {
    try {
      const response = await api.get('dashboard/performance/task-data', {
        params: { startDate, endDate, branchId, departmentId, designationId }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch task performance data";
    }
  },

  // Filtered and grouped (Division > Department > Shift, with totals) by the API.
  getPerformanceGrouped: async (request: PerformanceFilterRequest) => {
    try {
      const response = await api.post('dashboard/performance/grouped', request);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch performance dashboard data";
    }
  },

  getTaskPerformanceGrouped: async (request: PerformanceFilterRequest) => {
    try {
      const response = await api.post('dashboard/performance/task-grouped', request);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch task performance data";
    }
  },

  getWorkValidationData: async (params: WorkValidationParams) => {
    try {
      const response = await api.get('dashboard/work-validation/data', { params });
      return response.data.result || response.data.data || response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch work validation data";
    }
  },
  getWorkValidationDataAll: async (params: WorkValidationParams) => {
    try {
      const response = await api.get('dashboard/work-validation/data/all', { params });
      return response.data.result || response.data.data || response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch all work validation data for export";
    }
  },
  // Work validation arranged Division > Department > Shift with totals at every level (not paged).
  getWorkValidationGrouped: async (params: Omit<WorkValidationParams, 'page' | 'size'>) => {
    try {
      const response = await api.get('dashboard/work-validation/grouped', { params });
      return response.data.result || response.data.data || response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch grouped work validation data";
    }
  },
  getAutomaticReportData: async (params: {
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
    deviceId?: number;
  }) => {
    try {
      const response = await api.get('reports/automatic-report', { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch automatic report data";
    }
  },
  getAutomaticReportDevices: async () => {
    try {
      const response = await api.get('reports/automatic-report/devices');
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch machines";
    }
  },
  getManualAttendanceReportData: async (params: {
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
  }) => {
    try {
      const response = await api.get('reports/manual-attendance-report', { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch manual attendance report data";
    }
  },
  getCurrentSalaryReportData: async (params: {
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    salaryCategoryId?: number;
    grade?: string;
    searchTerm?: string;
  }) => {
    try {
      const response = await api.get('reports/current-salary-detail-report', { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch current salary report data";
    }
  },
  getAllowanceDeductionReport: async (params: {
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
  }) => {
    try {
      const response = await api.get('reports/allowance-deduction-periodical-report', { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch allowance & deduction report data";
    }
  },
  getWeekOffReport: async (params?: {
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    salaryCategoryId?: number;
    day?: string;
    searchTerm?: string;
  }) => {
    try {
      const response = await api.get('reports/week-off', { params });
      return response.data?.data ?? response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch the week off report";
    }
  },
  getAbsenteeismReport: async (params: {
    queryType: string;
    startDate: string;
    endDate: string;
    threshold?: number;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    categoryId?: number;
    shiftId?: number;
    page?: number;
    size?: number;
    searchTerm?: string;
  }) => {
    try {
      const response = await api.get('reports/absenteeism', { params });
      return response.data?.data ?? response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch attendance & exception report data";
    }
  },
  exportAbsenteeismReportPdf: async (params: {
    queryType: string;
    startDate: string;
    endDate: string;
    threshold?: number;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    categoryId?: number;
    shiftId?: number;
    searchTerm?: string;
    groupType?: string;
  }) => {
    try {
      const response = await api.get('reports/absenteeism/export/pdf', { 
        params,
        responseType: 'blob' 
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to export report";
    }
  },


  assignMachine: async (data: any) => {
    try {
      const response = await api.post("employee/machine-assignment", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to assign machine";
    }
  },
  updateMachinePerformance: async (id: string, data: any) => {
    try {
      const response = await api.put(`employee/machine-assignment/${id}/performance`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update performance";
    }
  },
  deleteMachineAssignment: async (id: string) => {
    try {
      const response = await api.delete(`employee/machine-assignment/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete assignment";
    }
  },

  /**
   * Every employee matching the filters, read page by page. The API caps a single page at 200
   * rows, so screens that need the whole list (pickers, lookups) call this instead of asking for
   * a huge page. Returns the same envelope as getAllEmployees with `content` merged; stops at
   * `maxRows` as a safety net.
   */
  getAllEmployeesAllPages: async (request: any, maxRows: number = 20000) => {
    const pageSize = 200;
    let pageNumber = 1;
    let merged: any[] = [];
    let first: any = null;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const resp = await superAdmin.getAllEmployees({ ...request, gridProperties: { pageNumber, pageSize } });
      if (!first) first = resp;
      const body = resp?.data ?? resp;
      const rows: any[] = body?.content ?? [];
      merged = merged.concat(rows);
      const total = body?.totalElements ?? merged.length;
      if (rows.length < pageSize || merged.length >= total || merged.length >= maxRows) break;
      pageNumber += 1;
    }
    if (first?.data && typeof first.data === 'object') {
      return { ...first, data: { ...first.data, content: merged, totalElements: merged.length } };
    }
    return { ...(first || {}), content: merged, totalElements: merged.length };
  },

  /**
   * Every row of the lightweight bulk-select list, read page by page (200 rows per request).
   */
  getAllEmployeesForBulkSelect: async (request: any, maxRows: number = 20000) => {
    const pageSize = 200;
    let page = 0;
    let merged: any[] = [];
    let first: any = null;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const resp = await superAdmin.getEmployeesForBulkSelect({ ...request, page, size: pageSize });
      if (!first) first = resp;
      const body = resp?.data ?? resp;
      const rows: any[] = body?.content ?? [];
      merged = merged.concat(rows);
      const total = body?.totalElements ?? merged.length;
      if (rows.length < pageSize || merged.length >= total || merged.length >= maxRows) break;
      page += 1;
    }
    return { ...(first || {}), data: { ...(first?.data || {}), content: merged, totalElements: merged.length } };
  },

  // Employees
  getAllEmployees: async (request: any) => {
    try {
      const {
        gridProperties, search, departmentId, designationId, branchId,
        divisionId, categoryId, gender, status,
        countryId, stateId, districtId, accommodationId, accommodation, shiftId, unassignedShiftOnly, unassignedSalaryOnly, assignedSalaryOnly, unassignedGradeOnly, unassignedTravelDeductionRuleId, unassignedTravelDeductionOnly,
        excludeAssignedVariableId, excludeAssignedPayMonth
      } = request;
      const effectiveAccommodationId = accommodationId || accommodation;
      const params = new URLSearchParams({
        page: String((gridProperties?.pageNumber || 1) - 1), // Backend uses 0-based pagination
        size: String(gridProperties?.pageSize || 10),
        sortBy: 'empNo',
        sortDir: 'asc',
        ...(search?.searchTerm && { searchTerm: search.searchTerm }),
        ...(departmentId && { departmentId: String(departmentId) }),
        ...(designationId && { designationId: String(designationId) }),
        ...(branchId && { branchId: String(branchId) }),
        ...(divisionId && { divisionId: String(divisionId) }),
        ...(categoryId && { categoryId: String(categoryId) }),
        ...(gender && { gender: String(gender) }),
        ...(status && { status: String(status) }),
        ...(countryId && { countryId: String(countryId) }),
        ...(stateId && { stateId: String(stateId) }),
        ...(districtId && { districtId: String(districtId) }),
        ...(effectiveAccommodationId && { accommodationId: String(effectiveAccommodationId) }),
        ...(shiftId && { shiftId: String(shiftId) }),
        ...(unassignedShiftOnly && { unassignedShiftOnly: 'true' }),
        ...(unassignedSalaryOnly && { unassignedSalaryOnly: 'true' }),
        ...(assignedSalaryOnly && { assignedSalaryOnly: 'true' }),
        ...(unassignedGradeOnly && { unassignedGradeOnly: 'true' }),
        ...(unassignedTravelDeductionRuleId && { unassignedTravelDeductionRuleId: String(unassignedTravelDeductionRuleId) }),
        ...(unassignedTravelDeductionOnly && { unassignedTravelDeductionOnly: 'true' }),
        ...(excludeAssignedVariableId && excludeAssignedPayMonth && {
          excludeAssignedVariableId: String(excludeAssignedVariableId),
          excludeAssignedPayMonth: String(excludeAssignedPayMonth),
        }),
      });
      const response = await api.get(`employees?${params.toString()}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch employees";
    }
  },

  /**
   * Lightweight employee list for the Bulk Manual Attendance picker.
   * Hits GET /api/v1/employees/bulk-select which runs a single JPQL projection —
   * no MinIO presigned URL calls, no collection fetches. Much faster than getAllEmployees
   * when only empNo/name/dept/desg/branchName/branchId are needed.
   */
  getEmployeesForBulkSelect: async (request: {
    searchTerm?: string;
    departmentId?: number;
    designationId?: number;
    branchId?: number;
    divisionId?: number;
    categoryId?: number;
    shiftId?: number;
    status?: string;
    page?: number;
    size?: number;
  }) => {
    try {
      const params = new URLSearchParams({
        page: String(request.page ?? 0),
        size: String(request.size ?? 200),
        ...(request.searchTerm   && { searchTerm:    request.searchTerm }),
        ...(request.departmentId && { departmentId:  String(request.departmentId) }),
        ...(request.designationId && { designationId: String(request.designationId) }),
        ...(request.branchId     && { branchId:      String(request.branchId) }),
        ...(request.divisionId   && { divisionId:    String(request.divisionId) }),
        ...(request.categoryId   && { categoryId:    String(request.categoryId) }),
        ...(request.shiftId      && { shiftId:       String(request.shiftId) }),
        ...(request.status       && { status:        request.status }),
      });
      const response = await api.get(`employees/bulk-select?${params.toString()}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch employees for bulk select";
    }
  },

  // Get only employee IDs for bulk selection

  getFilteredEmployeeIds: async (request: any) => {
    try {
      const {
        search, departmentId, designationId, branchId,
        divisionId, categoryId, gender, status,
        countryId, stateId, districtId, accommodationId, accommodation, shiftId, unassignedShiftOnly, unassignedSalaryOnly, assignedSalaryOnly, unassignedGradeOnly, unassignedTravelDeductionRuleId, unassignedTravelDeductionOnly
      } = request;
      const effectiveAccommodationId = accommodationId || accommodation;
      const params = new URLSearchParams({
        ...(search?.searchTerm && { searchTerm: search.searchTerm }),
        ...(departmentId && { departmentId: String(departmentId) }),
        ...(designationId && { designationId: String(designationId) }),
        ...(branchId && { branchId: String(branchId) }),
        ...(divisionId && { divisionId: String(divisionId) }),
        ...(categoryId && { categoryId: String(categoryId) }),
        ...(gender && { gender: String(gender) }),
        ...(status && { status: String(status) }),
        ...(countryId && { countryId: String(countryId) }),
        ...(stateId && { stateId: String(stateId) }),
        ...(districtId && { districtId: String(districtId) }),
        ...(effectiveAccommodationId && { accommodationId: String(effectiveAccommodationId) }),
        ...(shiftId && { shiftId: String(shiftId) }),
        ...(unassignedShiftOnly && { unassignedShiftOnly: 'true' }),
        ...(unassignedSalaryOnly && { unassignedSalaryOnly: 'true' }),
        ...(assignedSalaryOnly && { assignedSalaryOnly: 'true' }),
        ...(unassignedGradeOnly && { unassignedGradeOnly: 'true' }),
        ...(unassignedTravelDeductionRuleId && { unassignedTravelDeductionRuleId: String(unassignedTravelDeductionRuleId) }),
        ...(unassignedTravelDeductionOnly && { unassignedTravelDeductionOnly: 'true' }),
      });
      const response = await api.get(`employees/ids?${params.toString()}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch employee IDs";
    }
  },

  // Quick employee search for dropdowns/autocomplete
  searchEmployeesQuick: async (query: string, deptId?: number | null, desigId?: number | null, branchId?: number | null, limit: number = 20) => {
    try {
      const params = new URLSearchParams();
      if (query) params.set('query', query);
      if (deptId && deptId !== -1) params.set('departmentId', String(deptId));
      if (desigId && desigId !== -1) params.set('designationId', String(desigId));
      if (branchId && branchId !== -1) params.set('branchId', String(branchId));
      params.set('limit', String(Math.min(limit, 50)));
      const response = await api.get(`employees/search?${params.toString()}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || 'Failed to search employees';
    }
  },

  searchManagersQuick: async (query: string, limit: number = 20) => {
    try {
      const params = new URLSearchParams();
      if (query) params.set('query', query);
      params.set('limit', String(limit));

      const response = await api.get(`employees/search-managers?${params.toString()}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to search managers";
    }
  },

  // Debounced employee search with 3-char minimum validation
  // Use this for autocomplete/search inputs to reduce server load
  searchEmployeesQuickDebounced: async (
    query: string,
    deptId?: number | null,
    desigId?: number | null,
    branchId?: number | null,
    limit: number = 20,
    debounceMs: number = 500
  ) => {
    return debounceEmployeeSearch(
      query,
      deptId,
      desigId,
      branchId,
      limit,
      () => superAdmin.searchEmployeesQuick(query, deptId, desigId, branchId, limit),
      debounceMs
    );
  },

  // Get all employees who report to the current logged-in manager
  // Used in approval pages to filter employees by manager/approver
  getSubordinates: async () => {
    try {
      const response = await api.get('employees/subordinates');
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || 'Failed to fetch subordinates';
    }
  },

  initiateExitProcess: async (empNo: string, exitData: any) => {
    try {
      const response = await api.post(`employees/${empNo}/resignations`, exitData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to initiate exit process";
    }
  },

  // Approve resignation
  approveResignation: async (exitId: number, approvalData: any) => {
    try {
      // DTO expects only approverEmpNo and approverRemarks
      const response = await api.put(`employees/resignations/${exitId}/approve`, approvalData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to approve resignation";
    }
  },

  // Reject resignation
  rejectResignation: async (exitId: number, approvalData: any) => {
    try {
      // DTO expects only approverEmpNo and approverRemarks
      const response = await api.put(`employees/resignations/${exitId}/reject`, approvalData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reject resignation";
    }
  },

  // Withdraw resignation
  withdrawResignation: async (exitId: number, withdrawalData: any) => {
    try {
      const response = await api.put(`employees/resignations/${exitId}/withdraw`, {
        empNo: withdrawalData.empNo,
        withdrawalReason: withdrawalData.withdrawalReason || "Employee requested withdrawal"
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to withdraw resignation";
    }
  },

  // Get pending resignations for approver
  getPendingResignations: async (approverEmpNo: string) => {
    try {
      const response = await api.get(`employees/resignations/pending-approvals/${approverEmpNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch pending resignations";
    }
  },

  // Get resignation history for employee
  getResignationHistory: async (empNo: string) => {
    try {
      const response = await api.get(`employees/${empNo}/resignations`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch resignation history";
    }
  },

  // Get resignation details
  getResignationDetails: async (exitId: number) => {
    try {
      const response = await api.get(`employees/resignations/${exitId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch resignation details";
    }
  },

  // Get resignations by status
  getResignationsByStatus: async (status: string) => {
    try {
      const response = await api.get(`employees/resignations/status/${status}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch resignations";
    }
  },

  // Download Relieving Order
  downloadRelievingOrder: async (empNo: string, applyDate?: string, workingDate?: string) => {
    try {
      const params = new URLSearchParams();
      if (applyDate) params.append("applyDate", applyDate);
      if (workingDate) params.append("workingDate", workingDate);
      const queryString = params.toString() ? `?${params.toString()}` : "";
      const response = await api.get(`employees/${empNo}/relieving-order/download${queryString}`, {
        responseType: "blob",
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to download relieving order";
    }
  },

  // Download Salary Certificate
  downloadSalaryCertificate: async (empNo: string) => {
    try {
      const response = await api.get(`salary/assignment/${empNo}/salary-certificate/download`, {
        responseType: "blob",
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to download salary certificate";
    }
  },



  getEmployeeById: async (employeeId: any) => {
    try {
      const empNo = employeeId.employeeId || employeeId;
      const response = await api.get(`employees/${empNo}`);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        throw { ...error.response.data, httpStatus: error.response.status };
      }
      throw error.response || error;
    }
  },

  // Helper Module (Minor Employees < 18 & Work Certificates)
  getUnder18Helpers: async (params?: { searchTerm?: string; departmentId?: number | null; branchId?: number | null; divisionId?: number | null; designationId?: number | null; salaryCategoryId?: number | null; certificateStatus?: string | null; gender?: string | null; accommodationId?: number | null; page?: number | null; size?: number | null }) => {
    try {
      const query = new URLSearchParams();
      if (params?.searchTerm) query.set('searchTerm', params.searchTerm);
      if (params?.departmentId) query.set('departmentId', String(params.departmentId));
      if (params?.branchId) query.set('branchId', String(params.branchId));
      if (params?.divisionId) query.set('divisionId', String(params.divisionId));
      if (params?.designationId) query.set('designationId', String(params.designationId));
      if (params?.salaryCategoryId) query.set('salaryCategoryId', String(params.salaryCategoryId));
      if (params?.certificateStatus) query.set('certificateStatus', params.certificateStatus);
      if (params?.gender) query.set('gender', params.gender);
      if (params?.accommodationId) query.set('accommodationId', String(params.accommodationId));
      if (params?.page !== undefined && params?.page !== null) query.set('page', String(params.page));
      if (params?.size !== undefined && params?.size !== null) query.set('size', String(params.size));
      const url = `helpers${query.toString() ? '?' + query.toString() : ''}`;
      const response = await api.get(url);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || 'Failed to fetch helper employees';
    }
  },

  getHelperByEmpNo: async (empNo: string) => {
    try {
      const response = await api.get(`helpers/${empNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || 'Failed to fetch helper details';
    }
  },

  saveHelperCertificate: async (empNo: string, certData: any) => {
    try {
      const response = await api.post(`helpers/${empNo}/certificate`, certData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || 'Failed to save certificate';
    }
  },

  uploadHelperCertificateFile: async (file: File) => {
    try {
      const formData = new FormData();
      const actualFile = (file as any).originFileObj || file;
      formData.append('file', actualFile);
      const response = await api.post('helpers/certificate/upload', formData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || 'Failed to upload certificate file';
    }
  },

  getActiveRoles: async () => {
    try {
      const response = await api.get('roles');
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || 'Failed to fetch roles';
    }
  },

  // Legacy master data endpoints (still used in settings screens)

  getDivisions: async () => {
    try {
      const response = await api.get("master/common-lookup/divisions");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch divisions";
    }
  },

  getDepartments: async () => {
    try {
      const response = await api.get("master/common-lookup/departments");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch departments";
    }
  },

  getKycCategories: async () => {
    try {
      const response = await api.get("master/common-lookup", {
        params: { categoryCode: "KYC_TYPE" },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch KYC types";
    }
  },

  searchKycCategories: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/common-lookup", {
        params: { searchTerm, page, size, categoryCode: "KYC_TYPE" },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search KYC types";
    }
  },

  searchCommonLookups: async (categoryCode: string, searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/common-lookup/search", {
        params: { searchTerm, page, size, categoryCode },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || `Failed to search ${categoryCode}`;
    }
  },


  createGradeAssignment: async (data: any) => {
    try {
      const response = await api.post("employee/grade-assignment", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create grade assignment";
    }
  },
  updateGradeAssignment: async (id: number, data: any) => {
    try {
      const response = await api.put(`employee/grade-assignment/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update grade assignment";
    }
  },
  getGradeAssignmentById: async (id: number) => {
    try {
      const response = await api.get(`employee/grade-assignment/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch grade assignment";
    }
  },
  deleteGradeAssignment: async (id: number) => {
    try {
      const response = await api.delete(`employee/grade-assignment/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete grade assignment";
    }
  },
  searchGradeAssignments: async (
    search: string = "",
    status: string = "",
    page: number = 0,
    size: number = 10,
    filters?: {
      branchId?: number | null;
      departmentId?: number | null;
      divisionId?: number | null;
      workGradeId?: number | null;
      salaryCategoryId?: number | null;
      gender?: string | null;
      accommodationId?: number | null;
    }
  ) => {
    try {
      const params: any = { search, page, size };
      if (status) params.status = status;
      if (filters?.branchId) params.branchId = filters.branchId;
      if (filters?.departmentId) params.departmentId = filters.departmentId;
      if (filters?.divisionId) params.divisionId = filters.divisionId;
      if (filters?.workGradeId) params.workGradeId = filters.workGradeId;
      if (filters?.salaryCategoryId) params.salaryCategoryId = filters.salaryCategoryId;
      if (filters?.gender) params.gender = filters.gender;
      if (filters?.accommodationId) params.accommodationId = filters.accommodationId;
      const response = await api.get("employee/grade-assignment/search", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to search grade assignments";
    }
  },
  bulkUpdateGradeAssignmentsStatus: async (ids: number[], status: string) => {
    try {
      const response = await api.put(`employee/grade-assignment/bulk-status?status=${status}`, ids);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to bulk update grade assignments";
    }
  },

  // ==================== Worker Grade Promotion API's ====================
  getWorkerPromotionAnalytics: async (empNo: string) => {
    try {
      const response = await api.get(`employee/worker-promotions/analytics/${empNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch worker promotion analytics";
    }
  },
  createWorkerPromotion: async (data: any) => {
    try {
      const response = await api.post("employee/worker-promotions", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create worker promotion request";
    }
  },
  processWorkerPromotionAction: async (id: number, actionData: any) => {
    try {
      const response = await api.post(`employee/worker-promotions/${id}/action`, actionData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to process promotion action";
    }
  },
  getWorkerPromotionById: async (id: number) => {
    try {
      const response = await api.get(`employee/worker-promotions/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch promotion details";
    }
  },
  searchWorkerPromotions: async (
    search: string = "",
    status: string = "",
    page: number = 0,
    size: number = 10,
    filters?: {
      level?: number | null;
      branchId?: number | null;
      departmentId?: number | null;
      divisionId?: number | null;
      designationId?: number | null;
      workGradeId?: number | null;
      salaryCategoryId?: number | null;
      gender?: string | null;
      accommodationId?: number | null;
    }
  ) => {
    try {
      const params: any = { search, page, size };
      if (status) params.status = status;
      if (filters?.level) params.level = filters.level;
      if (filters?.branchId) params.branchId = filters.branchId;
      if (filters?.departmentId) params.departmentId = filters.departmentId;
      if (filters?.divisionId) params.divisionId = filters.divisionId;
      if (filters?.designationId) params.designationId = filters.designationId;
      if (filters?.workGradeId) params.workGradeId = filters.workGradeId;
      if (filters?.salaryCategoryId) params.salaryCategoryId = filters.salaryCategoryId;
      if (filters?.gender) params.gender = filters.gender;
      if (filters?.accommodationId) params.accommodationId = filters.accommodationId;
      const response = await api.get("employee/worker-promotions/search", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to search worker promotions";
    }
  },
  getWorkerPromotionSummary: async () => {
    try {
      const response = await api.get("employee/worker-promotions/summary");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch promotion summary metrics";
    }
  },
  // ==================== Leave Master API's ====================

  // Get all active banks
  getAllBanks: async () => {
    try {
      const response = await api.get("master/bank");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch banks";
    }
  },

  // Search banks with pagination
  searchBanks: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/bank/search", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search banks";
    }
  },

  // Get bank by ID
  getBankById: async (bankId: number) => {
    try {
      const response = await api.get(`master/bank/${bankId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch bank";
    }
  },

  // Create a new bank
  createBank: async (bankData: { bankName: string; bankCode?: string; isActive?: boolean }) => {
    try {
      const response = await api.post("master/bank", bankData);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  // Update an existing bank
  updateBank: async (bankId: number, bankData: { bankName: string; bankCode?: string; isActive?: boolean }) => {
    try {
      const response = await api.put(`master/bank/${bankId}`, bankData);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  // Delete a bank
  deleteBank: async (bankId: number) => {
    try {
      const response = await api.delete(`master/bank/${bankId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete bank";
    }
  },

  // Get branches by bank ID with pagination
  getBranchesByBankId: async (bankId: number, page: number = 0, size: number = 10, searchTerm: string = "") => {
    try {
      const response = await api.get(`master/bank/${bankId}/branches`, {
        params: { page, size, searchTerm }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch branches by bank ID";
    }
  },

  // Search bank branches (fin-registry) with pagination
  searchBankBranches: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/fin-registry/search", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search bank branches";
    }
  },

  // Legacy method - get distinct bank names (kept for backward compatibility)
  getBanks: async () => {
    try {
      const response = await api.get("master/fin-registry/bank-names");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch banks";
    }
  },

  // Master (REST) – use these instead of legacy masterData posts
  // Cached briefly — see lookupCache.ts. Every filter screen asks for the same lists on mount.
  getCommonLookups: (categoryCode?: string) =>
    cachedLookup(`common-lookup:${categoryCode ?? ""}`, async () => {
      try {
        const query = categoryCode ? `?categoryCode=${encodeURIComponent(categoryCode)}` : "";
        const response = await api.get(`master/common-lookup${query}`);

        // Remove "Prefer not to say" from GENDER lookups project-wide
        if (categoryCode?.toUpperCase() === "GENDER") {
          const filterGender = (items: any[]): any[] =>
            items.filter((item: any) => {
              const val = (item.lookupValue || item.name || item.label || "").toLowerCase();
              return val !== "prefer not to say";
            });

          const data = response.data;
          if (data?.data && Array.isArray(data.data)) {
            data.data = filterGender(data.data);
          } else if (data?.result && Array.isArray(data.result)) {
            data.result = filterGender(data.result);
          } else if (data?.data?.content && Array.isArray(data.data.content)) {
            data.data.content = filterGender(data.data.content);
          } else if (Array.isArray(data)) {
            return filterGender(data) as any;
          }
          return data;
        }

        return response.data;
      } catch (error: any) {
        throw error.response?.data?.message || `Failed to fetch ${categoryCode || "21"} data`;
      }
    }),

  searchDivisions: async (searchTerm: string = "", page: number = 0, size: number = 20) => {
    try {
      const response = await api.get(`master/common-lookup/divisions/search?searchTerm=${encodeURIComponent(searchTerm)}&page=${page}&size=${size}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || `Failed to search divisions`;
    }
  },

  searchDivisionsForForms: async (searchTerm: string = "") => {
    try {
      // One page at the API's maximum size; division lists are far smaller than this
      const response = await api.get(`master/common-lookup/divisions/search?searchTerm=${encodeURIComponent(searchTerm)}&size=200`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || `Failed to search divisions for forms`;
    }
  },


  getEduTree: async (nodeType?: string) => {
    try {
      const query = nodeType ? `?nodeType=${encodeURIComponent(nodeType)}` : "";
      const response = await api.get(`master/edu-tree${query}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch educational data";
    }
  },

  getInstitutions: async () => {
    try {
      const response = await api.get("master/edu-tree/institutions");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch institutions";
    }
  },

  getUniversities: async () => {
    try {
      const response = await api.get("master/edu-tree/universities");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch universities";
    }
  },

  searchUniversities: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/edu-tree/universities/search", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search universities";
    }
  },

  createEduNode: async (eduData: {
    eduNodeId?: number;
    nodeName: string;
    nodeType: string;
    parentNodeId?: number | null;
  }) => {
    try {
      const response = await api.post("master/edu-tree", eduData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateEduNode: async (
    eduNodeId: number,
    eduData: {
      eduNodeId?: number;
      nodeName: string;
      nodeType: string;
      parentNodeId?: number | null;
    }
  ) => {
    try {
      const response = await api.put(`master/edu-tree/${eduNodeId}`, eduData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  deleteEduNode: async (eduNodeId: number) => {
    try {
      const response = await api.delete(`master/edu-tree/${eduNodeId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete educational institution";
    }
  },

  getFinRegistries: async () => {
    try {
      const response = await api.get("master/bank-branch");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch bank branches";
    }
  },

  createFinRegistry: async (registryData: any) => {
    try {
      const response = await api.post("master/bank-branch", registryData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateFinRegistry: async (registryId: number, registryData: any) => {
    try {
      const response = await api.put(`master/bank-branch/${registryId}`, registryData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateBankBranch: async (branchId: number, branchData: any) => {
    try {
      const response = await api.put(`master/bank-branch/${branchId}`, branchData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  deleteFinRegistry: async (registryId: number) => {
    try {
      const response = await api.delete(`master/bank-branch/${registryId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete bank branch";
    }
  },

  // Company management methods (RESTful API - /api/v1/master/company)
  getCompanies: async () => {
    try {
      const response = await api.get("master/company");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch companies";
    }
  },

  searchCompanies: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/company/search", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search companies";
    }
  },

  getActiveCompanies: async () => {
    try {
      const response = await api.get("master/company/active");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch active companies";
    }
  },

  getCompanyById: async (companyId: number) => {
    try {
      const response = await api.get(`master/company/${companyId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch company";
    }
  },

  getCompanyByCode: async (companyCode: string) => {
    try {
      const response = await api.get(`master/company/code/${companyCode}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch company";
    }
  },

  createCompany: async (companyData: {
    companyCode: string;
    companyName: string;
    companyRegNo?: string;
    gstNo?: string;
    panNo?: string;
    cinNo?: string;
    logo?: string;
    website?: string;
    email?: string;
    phone?: string;
    isActive?: boolean;
  }) => {
    try {
      const response = await api.post("master/company", companyData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateCompany: async (companyId: number, companyData: {
    companyId?: number;
    companyCode: string;
    companyName: string;
    companyRegNo?: string;
    gstNo?: string;
    panNo?: string;
    cinNo?: string;
    logo?: string;
    website?: string;
    email?: string;
    phone?: string;
    isActive?: boolean;
  }) => {
    try {
      const response = await api.put(`master/company/${companyId}`, companyData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateCompanyStatus: async (companyId: number, isActive: boolean) => {
    try {
      const response = await api.patch(`master/company/${companyId}/status?isActive=${isActive}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update company status";
    }
  },

  // Company Bank Account management methods (RESTful API - /api/v1/master/company-bank-account)
  getCompanyBankAccounts: async (companyId: number) => {
    try {
      const response = await api.get(`master/company-bank-account/company/${companyId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch company bank accounts";
    }
  },

  getActiveCompanyBankAccounts: async (companyId: number) => {
    try {
      const response = await api.get(`master/company-bank-account/company/${companyId}/active`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch active company bank accounts";
    }
  },

  searchCompanyBankAccounts: async (companyId: number, searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get(`master/company-bank-account/company/${companyId}/search`, {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search company bank accounts";
    }
  },

  getCompanyBankAccountById: async (bankAccountId: number) => {
    try {
      const response = await api.get(`master/company-bank-account/${bankAccountId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch bank account details";
    }
  },

  createCompanyBankAccount: async (data: any) => {
    try {
      const response = await api.post("master/company-bank-account", data);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  updateCompanyBankAccount: async (bankAccountId: number, data: any) => {
    try {
      const response = await api.put(`master/company-bank-account/${bankAccountId}`, data);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  updateCompanyBankAccountStatus: async (bankAccountId: number, isActive: boolean) => {
    try {
      const response = await api.patch(`master/company-bank-account/${bankAccountId}/status?isActive=${isActive}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update bank account status";
    }
  },

  deleteCompanyBankAccount: async (bankAccountId: number) => {
    try {
      const response = await api.delete(`master/company-bank-account/${bankAccountId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete bank account";
    }
  },

  // Branch management methods (RESTful API - /api/v1/master/branch)
  getBranches: async () => {
    try {
      const response = await api.get("master/branch");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch branches";
    }
  },

  searchBranches: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/branch/search", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search branches";
    }
  },

  // Cached briefly — see lookupCache.ts.
  getActiveBranches: () =>
    cachedLookup("branch:active-list", async () => {
      try {
        const response = await api.get("master/branch/active-list");
        return response.data;
      } catch (error: any) {
        throw error.response?.data?.message || "Failed to fetch active branches";
      }
    }),

  getBranchById: async (branchId: number) => {
    try {
      const response = await api.get(`master/branch/${branchId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch branch";
    }
  },

  getBranchByCode: async (branchCode: string) => {
    try {
      const response = await api.get(`master/branch/code/${branchCode}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch branch";
    }
  },

  getBranchesByCompany: async (companyId: number) => {
    try {
      const response = await api.get(`master/branch/company/${companyId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch branches for company";
    }
  },

  getActiveBranchesByCompany: async (companyId: number) => {
    try {
      const response = await api.get(`master/branch/company/${companyId}/active-list`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch active branches for company";
    }
  },

  createBranch: async (branchData: {
    companyId: number;
    branchCode: string;
    branchName: string;
    address?: string;
    geoId?: number;
    phone?: string;
    email?: string;
    isHeadOffice?: boolean;
    isActive?: boolean;
  }) => {
    try {
      const response = await api.post("master/branch", branchData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateBranch: async (branchId: number, branchData: {
    branchId?: number;
    companyId: number;
    branchCode: string;
    branchName: string;
    address?: string;
    geoId?: number;
    phone?: string;
    email?: string;
    isHeadOffice?: boolean;
    isActive?: boolean;
  }) => {
    try {
      const response = await api.put(`master/branch/${branchId}`, branchData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateBranchStatus: async (branchId: number, isActive: boolean) => {
    try {
      const response = await api.patch(`master/branch/${branchId}/status?isActive=${isActive}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update branch status";
    }
  },

  // Employee management methods
  insertEmployee: async (employeeData: any) => {
    try {
      const response = await api.post("employees", employeeData);
      return response.data; // Returns ApiResponse<T> from backend
    } catch (error: any) {
      // Preserve the full error response structure
      if (error.response?.data) {
        throw error.response.data; // Throw the ApiResponse with error status
      }
      throw new Error(error.message || "Failed to insert employee");
    }
  },
  insertEmployeeDraft: async (employeeData: any) => {
    try {
      const response = await api.post("employees/draft", employeeData);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        throw error.response.data;
      }
      throw new Error(error.message || "Failed to save employee draft");
    }
  },

  updateEmployee: async (employeeData: any) => {
    try {
      const empNo = employeeData.employeeNo || employeeData.empNo;
      const response = await api.put(`employees/${empNo}`, employeeData);
      return response.data; // Returns ApiResponse<T> from backend
    } catch (error: any) {
      // Preserve the full error response structure
      if (error.response?.data) {
        throw error.response.data; // Throw the ApiResponse with error status
      }
      throw new Error(error.message || "Failed to update employee");
    }
  },

  updateEmployeeStatus: async (empNo: string, status: string) => {
    try {
      const response = await api.patch(`employees/${empNo}/status`, { status });
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },


  updateEmployeeBasic: async (empNo: string, data: any) => {
    try {
      const response = await api.put(`employees/${empNo}/basic`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  updateEmployeePhoto: async (empNo: string, photoUrl: string | null) => {
    try {
      const response = await api.patch(`employees/${empNo}/photo`, { photoUrl });
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  updateEmployeeFamilyPhoto: async (empNo: string, familyPhotoUrl: string | null) => {
    try {
      const response = await api.patch(`employees/${empNo}/family-photo`, { familyPhotoUrl });
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  updateEmployeeJob: async (empNo: string, data: any) => {
    try {
      const response = await api.put(`employees/${empNo}/job`, data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) throw error.response.data;
      throw new Error(error.message || "Failed to update job info");
    }
  },

  updateEmployeeBenefits: async (empNo: string, data: any) => {
    try {
      const response = await api.put(`employees/${empNo}/benefits`, data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) throw error.response.data;
      throw new Error(error.message || "Failed to update benefits info");
    }
  },

  updateEmployeeContact: async (empNo: string, data: any[]) => {
    try {
      const response = await api.put(`employees/${empNo}/contact`, data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) throw error.response.data;
      throw new Error(error.message || "Failed to update contact info");
    }
  },

  updateEmployeeFitness: async (empNo: string, data: any) => {
    try {
      const response = await api.put(`employees/${empNo}/fitness`, data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) throw error.response.data;
      throw new Error(error.message || "Failed to update fitness info");
    }
  },

  updateEmployeeBank: async (empNo: string, data: any[]) => {
    try {
      const response = await api.put(`employees/${empNo}/bank`, data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) throw error.response.data;
      throw new Error(error.message || "Failed to update bank info");
    }
  },

  updateEmployeeKyc: async (empNo: string, data: any[]) => {
    try {
      const response = await api.put(`employees/${empNo}/kyc`, data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) throw error.response.data;
      throw new Error(error.message || "Failed to update KYC info");
    }
  },

  updateEmployeeEducation: async (empNo: string, data: any[]) => {
    try {
      const response = await api.put(`employees/${empNo}/education`, data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) throw error.response.data;
      throw new Error(error.message || "Failed to update education info");
    }
  },

  updateEmployeeExperience: async (empNo: string, data: any[]) => {
    try {
      const response = await api.put(`employees/${empNo}/experience`, data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) throw error.response.data;
      throw new Error(error.message || "Failed to update experience info");
    }
  },

  updateEmployeeFamily: async (empNo: string, data: any[]) => {
    try {
      const response = await api.put(`employees/${empNo}/family`, data);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) throw error.response.data;
      throw new Error(error.message || "Failed to update family info");
    }
  },

  // Geo Tree — fetch country/state/district nodes
  // parentId filters children: e.g. states for a country, districts for a state
  getGeoTree: async (nodeType: 'COUNTRY' | 'STATE' | 'DISTRICT', parentId?: number) => {
    try {
      const params: Record<string, any> = { nodeType };
      if (parentId != null) params.parentId = parentId;
      const response = await api.get('master/geo-tree', { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || `Failed to fetch ${nodeType.toLowerCase()} list`;
    }
  },

  // Create a new geo node (State or District)
  createGeoNode: async (nodeData: {
    parentGeoId?: number;
    nodeName: string;
    nodeType: 'COUNTRY' | 'STATE' | 'DISTRICT';
  }) => {
    try {
      const response = await api.post('master/geo-tree', nodeData);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  // Update an existing geo node
  updateGeoNode: async (geoId: number, nodeData: {
    parentGeoId?: number;
    nodeName: string;
    nodeType: 'COUNTRY' | 'STATE' | 'DISTRICT';
  }) => {
    try {
      const response = await api.put(`master/geo-tree/${geoId}`, nodeData);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  deleteEmployee: async (empNo: string) => {
    try {
      const response = await api.delete(`employees/${empNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete employee";
    }
  },

  /**
   * Check uniqueness of empNo, email, or name+DOB
   */
  checkUniqueness: async (params: {
    empNo?: string;
    email?: string;
    mobile?: string;
    firstName?: string;
    middleName?: string;
    lastName?: string;
    dob?: string;
    excludeEmpNo?: string;
  }) => {
    try {
      const response = await api.get("employees/check-uniqueness", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Uniqueness check failed";
    }
  },

  toggleUserAccess: async (empNo: string, enable: boolean, password?: string) => {
    try {
      const body = password ? { password } : {};
      const response = await api.put(`employees/${empNo}/login-access`, body, {
        params: { enable }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update user access";
    }
  },

  // Enable/disable the login OTP (2FA) step for an employee's user account.
  toggleUser2Fa: async (empNo: string, enable: boolean) => {
    try {
      const response = await api.put(`employees/${empNo}/two-factor`, null, {
        params: { enable },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update two-factor authentication";
    }
  },

  adminChangePassword: async (userId: number, password: string) => {
    try {
      const response = await api.post(`users/${userId}/password`, { newPassword: password });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to change password";
    }
  },

  // Variables
  // Variables
  getAllVariables: async () => {
    try {
      const response = await api.get("master/variable");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch Variables";
    }
  },

  createVariable: async (request: any) => {
    try {
      const response = await api.post("master/variable", request);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateVariable: async (id: number, request: any) => {
    try {
      const response = await api.put(`master/variable/${id}`, request);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  searchVariables: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/variable/search", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search variables";
    }
  },
  getVariableById: async (id: number) => {
    try {
      const response = await api.get(`master/variable/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch variable";
    }
  },
  // Master Salary Category APIs
  // Cached briefly — see lookupCache.ts.
  getAllCategories: () =>
    cachedLookup("salary-category:all", async () => {
      try {
        const response = await api.get("master/salary-category");
        return response.data;
      } catch (error: any) {
        throw error.response?.data?.message || "Failed to fetch Salary Categories";
      }
    }),

  getCategoryById: async (id: number) => {
    try {
      const response = await api.get(`master/salary-category/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch Salary Category";
    }
  },

  /**
   * Get a Salary Category with all its child variables, values, and types.
   * Perfect for salary structure setup and employee salary assignments.
   * 
   * @param id The category ID
   * @returns Category details with nested variables including names, values, types, and flags
   */
  getCategoryWithVariables: async (id: number) => {
    try {
      const response = await api.get(`master/salary-category/${id}/variables`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch Category Variables";
    }
  },

  createOrUpdateCategory: async (request: any) => {
    try {
      const response = await api.post("master/salary-category", request);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateSalaryCategory: async (id: number, request: any) => {
    try {
      const response = await api.put(`master/salary-category/${id}`, request);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  deleteSalaryCategory: async (id: number) => {
    try {
      const response = await api.delete(`master/salary-category/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete Salary Category";
    }
  },

  searchRateMultipliers: async (searchTerm: string = "", categoryId?: number, entity?: string, page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/rate-multiplier/search", {
        params: {
          searchTerm,
          categoryId,
          entity,
          page,
          size,
        },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search Rate Multipliers";
    }
  },

  searchCategories: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/salary-category/search", {
        params: {
          searchTerm,
          page,
          size,
        },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search Salary Categories";
    }
  },

  // Common Lookup API (RESTful, aligns with backend /api/v1/master/common-lookup)

  getCommonLookupById: async (lookupId: number) => {
    try {
      const response = await api.get(`master/common-lookup/${lookupId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch common lookup";
    }
  },

  createCommonLookup: async (lookupData: {
    categoryCode: string;
    lookupValue: string;
    isActive?: boolean;
  }) => {
    try {
      const response = await api.post("master/common-lookup", lookupData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateCommonLookup: async (
    lookupId: number,
    lookupData: {
      categoryCode: string;
      lookupValue: string;
      isActive?: boolean;
    }
  ) => {
    try {
      const response = await api.put(`master/common-lookup/${lookupId}`, lookupData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  deleteCommonLookup: async (lookupId: number) => {
    try {
      const response = await api.delete(`master/common-lookup/${lookupId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete common lookup";
    }
  },

  searchDepartments: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/common-lookup/departments/search", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search departments";
    }
  },

  searchLanguages: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/common-lookup/search", {
        params: { categoryCode: "LANG", searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search languages";
    }
  },

  searchSkills: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/common-lookup/search", {
        params: { categoryCode: "SKILL", searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search skills";
    }
  },

  searchReligions: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/common-lookup/search", {
        params: { categoryCode: "RELIGION", searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search religions";
    }
  },

  searchWorkCapacity: async (search: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/work-capacity/search", {
        params: { search, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search work capacity";
    }
  },

  createWorkCapacity: async (data: any) => {
    try {
      const response = await api.post("master/work-capacity", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to create work capacity";
    }
  },

  updateWorkCapacity: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/work-capacity/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to update work capacity";
    }
  },

  getAllActiveWorkCapacities: async () => {
    try {
      const response = await api.get("master/work-capacity/active");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch active work capacities";
    }
  },

  searchLookupByCategory: async (categoryCode: string, searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/common-lookup/search", {
        params: { categoryCode, searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search lookups";
    }
  },

  // Shift management
  getAllShifts: async () => {
    try {
      const response = await api.get("master/shift");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch shifts";
    }
  },

  insertShift: async (shiftData: any) => {
    try {
      const response = await api.post("master/shift", shiftData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  updateShift: async (shiftId: number, shiftData: any) => {
    try {
      const response = await api.put(`master/shift/${shiftId}`, shiftData);
      return response.data;
    } catch (error: any) {
      // Throw the full error object so components can access error.response.data.message
      throw error;
    }
  },

  getActiveShiftList: async () => {
    try {
      const response = await api.get("master/shift/active-list");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch active shifts";
    }
  },

  searchShifts: async (searchTerm: string = "", page: number = 0, size: number = 10, isActive: boolean | null = null) => {
    try {
      const response = await api.get("master/shift/search", {
        params: {
          searchTerm,
          page,
          size,
          ...(isActive !== null && { isActive }),
        },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search shifts";
    }
  },

  // ===== Benefits Norms Master CRUD =====

  /**
   * Create or update benefits norms
   * If data.id exists, it performs an update; otherwise creates new
   * POST /api/v1/benefits-norms
   */
  createOrUpdateBenefitsNorms: async (data: any) => {
    try {
      const response = await api.post("benefits-norms", data);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  /**
   * Get current active benefits norms (most recent)
   * GET /api/v1/benefits-norms/active
   */
  getCurrentActiveBenefitsNorms: async () => {
    try {
      const response = await api.get("benefits-norms/active");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch current benefits norms";
    }
  },

  /**
   * Get all active benefits norms history (all versions)
   * GET /api/v1/benefits-norms/history
   */
  getAllActiveBenefitsNormsHistory: async () => {
    try {
      const response = await api.get("benefits-norms/history");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch benefits norms history";
    }
  },

  /**
   * Get benefits norms by ID
   * GET /api/v1/benefits-norms/{id}
   */
  getBenefitsNormsById: async (id: number) => {
    try {
      const response = await api.get(`benefits-norms/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch benefits norms";
    }
  },

  /**
   * Get benefits norms by benefit name
   * GET /api/v1/benefits-norms/by-name/{name}
   */
  getBenefitsNormsByName: async (name: string) => {
    try {
      const response = await api.get(`benefits-norms/by-name/${encodeURIComponent(name)}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch benefits norms by name";
    }
  },

  /**
   * Get benefits norms effective on a specific date
   * GET /api/v1/benefits-norms/by-date/{date}
   * @param date - ISO date format (YYYY-MM-DD)
   */
  getBenefitsNormsByDate: async (date: string) => {
    try {
      const response = await api.get(`benefits-norms/by-date/${date}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch benefits norms by date";
    }
  },

  /**
   * Search benefits norms with pagination
   * GET /api/v1/benefits-norms/search
   */
  searchBenefitsNorms: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("benefits-norms/search", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search benefits norms";
    }
  },

  /**
   * Get all benefits norms with pagination
   * GET /api/v1/benefits-norms
   */
  getAllBenefitsNorms: async (page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("benefits-norms", {
        params: { page, size, sortBy: "effectiveFrom", sortDir: "desc" },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch all benefits norms";
    }
  },

  /**
   * Deactivate (soft delete) benefits norms
   * DELETE /api/v1/benefits-norms/{id}
   */
  deactivateBenefitsNorms: async (id: number) => {
    try {
      const response = await api.delete(`benefits-norms/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to deactivate benefits norms";
    }
  },

  // Rate Multiplier
  createRateMultiplier: async (data: any) => {
    try {
      const response = await api.post("master/rate-multiplier", data);
      if (response.data?.status) {
        return { status: true, message: response.data.message };
      }
      return { status: false, errmessage: response.data?.message || "Failed to save Rate Multiplier" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to save Rate Multiplier" };
    }
  },
  updateRateMultiplier: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/rate-multiplier/${id}`, data);
      if (response.data?.status) {
        return { status: true, message: response.data.message };
      }
      return { status: false, errmessage: response.data?.message || "Failed to update Rate Multiplier" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to update Rate Multiplier" };
    }
  },

  // Attendance Reward
  searchAttendanceRewards: async (searchTerm: string = "", page: number = 0, size: number = 10, categoryId: number | null = null) => {
    try {
      const params: any = { searchTerm, page, size };
      if (categoryId) params.categoryId = categoryId;
      const response = await api.get("master/attendance-reward/search", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch attendance rewards";
    }
  },
  createAttendanceReward: async (data: any) => {
    try {
      const response = await api.post("master/attendance-reward", data);
      if (response.data?.status) {
        return { status: true, message: response.data.message };
      }
      // H5 fix: remap backend 'message' → 'errmessage' to match app-wide convention
      return { status: false, errmessage: response.data?.message || "Failed to save Attendance Reward" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to save Attendance Reward" };
    }
  },
  updateAttendanceReward: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/attendance-reward/${id}`, data);
      if (response.data?.status) {
        return { status: true, message: response.data.message };
      }
      // H5 fix: remap backend 'message' → 'errmessage'
      return { status: false, errmessage: response.data?.message || "Failed to update Attendance Reward" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to update Attendance Reward" };
    }
  },

  // Food Deduction
  searchFoodDeductions: async (searchTerm: string = "", page: number = 0, size: number = 10, categoryId: number | null = null) => {
    try {
      const params: any = { searchTerm, page, size };
      if (categoryId) params.categoryId = categoryId;
      const response = await api.get("master/food-deduction/search", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch food deductions";
    }
  },
  createFoodDeduction: async (data: any) => {
    try {
      const response = await api.post("master/food-deduction", data);
      if (response.data?.status) {
        return { status: true, message: response.data.message };
      }
      // H5 fix: remap backend 'message' → 'errmessage' to match app-wide convention
      return { status: false, errmessage: response.data?.message || "Failed to save Food Deduction" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to save Food Deduction" };
    }
  },
  updateFoodDeduction: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/food-deduction/${id}`, data);
      if (response.data?.status) {
        return { status: true, message: response.data.message };
      }
      // H5 fix: remap backend 'message' → 'errmessage'
      return { status: false, errmessage: response.data?.message || "Failed to update Food Deduction" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to update Food Deduction" };
    }
  },

  // Monthly Attendance Summary
  getMonthlyAttendanceSummaries: async (year: number, month: number, page?: number | null, size?: number | null) => {
    try {
      const query = new URLSearchParams();
      if (page !== undefined && page !== null) query.set('page', String(page));
      if (size !== undefined && size !== null) query.set('size', String(size));
      const url = `attendance/monthly-summary/${year}/${month}${query.toString() ? '?' + query.toString() : ''}`;
      const response = await api.get(url);
      return response.data;
    } catch (error: any) {
      // Let the error reach the screen: an empty list here would look like "no records" on a 401/500.
      throw error.response?.data?.message || error.message || "Failed to fetch monthly attendance summaries";
    }
  },
  getMonthlyAttendanceSummaryForEmployee: async (empNo: string, year: number, month: number) => {
    try {
      const response = await api.get(`attendance/monthly-summary/${empNo}/${year}/${month}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || `Failed to fetch monthly attendance summary for ${empNo}`;
    }
  },

  // Travel Deduction
  searchTravelDeductions: async (searchTerm: string = "", page: number = 0, size: number = 10, categoryId: number | null = null) => {
    try {
      const params: any = { searchTerm, page, size };
      if (categoryId) params.categoryId = categoryId;
      const response = await api.get("master/travel-deduction/search", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch travel deductions";
    }
  },
  createTravelDeduction: async (data: any) => {
    try {
      const response = await api.post("master/travel-deduction", data);
      if (response.data?.status) {
        return { status: true, message: response.data.message };
      }
      return { status: false, errmessage: response.data?.message || "Failed to save Travel Deduction" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to save Travel Deduction" };
    }
  },
  updateTravelDeduction: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/travel-deduction/${id}`, data);
      if (response.data?.status) {
        return { status: true, message: response.data.message };
      }
      return { status: false, errmessage: response.data?.message || "Failed to update Travel Deduction" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to update Travel Deduction" };
    }
  },
  getTravelDeductionById: async (id: number) => {
    try {
      const response = await api.get(`master/travel-deduction/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch travel deduction";
    }
  },
  deleteTravelDeduction: async (id: number) => {
    try {
      const response = await api.delete(`master/travel-deduction/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to delete travel deduction";
    }
  },

  getTravelDeductionAssignments: async (id: number, params?: any) => {
    try {
      const response = await api.get(`master/travel-deduction/${id}/assignments`, { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch travel deduction assignments";
    }
  },
  assignEmployeesToTravelDeduction: async (id: number, data: { empNos: string[]; effectiveFrom?: string; effectiveTo?: string; status?: string }) => {
    try {
      const response = await api.post(`master/travel-deduction/${id}/assignments`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to assign employees to travel deduction";
    }
  },
  removeEmployeeFromTravelDeduction: async (id: number, assignmentId: number) => {
    try {
      const response = await api.delete(`master/travel-deduction/${id}/assignments/${assignmentId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to remove employee assignment";
    }
  },
  endTravelDeductionAssignment: async (id: number, assignmentId: number, lastTravelDate: string) => {
    try {
      const response = await api.put(`master/travel-deduction/${id}/assignments/${assignmentId}/end`, null, {
        params: { lastTravelDate },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to save travel till date";
    }
  },
  getBusTravelReport: async (params?: any) => {
    try {
      const response = await api.get(`master/travel-deduction/report`, { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch the bus travel report";
    }
  },
  getAssignedEmpNosForTravelDeduction: async (id: number) => {
    try {
      const response = await api.get(`master/travel-deduction/${id}/assigned-emp-nos`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch assigned employee numbers";
    }
  },
  getAllAssignedEmpNosForTravelDeduction: async () => {
    try {
      const response = await api.get(`master/travel-deduction/assigned-emp-nos`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to fetch all assigned employee numbers";
    }
  },

  // Required Man Power CRUD
  searchRequiredManPower: async (params?: {
    search?: string;
    isActive?: boolean;
    page?: number;
    size?: number;
    sort?: string;
  }) => {
    try {
      const response = await api.get("master/required-man-power/search", { params });
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  getRequiredManPowerById: async (id: number) => {
    try {
      const response = await api.get(`master/required-man-power/${id}`);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  createRequiredManPower: async (data: any) => {
    try {
      const response = await api.post("master/required-man-power", data);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  updateRequiredManPower: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/required-man-power/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  // Roles (RESTful, aligns with backend /api/v1/roles)
  getRoles: async () => {
    try {
      const response = await api.get("roles");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch roles";
    }
  },

  getRoleById: async (roleId: number) => {
    try {
      const response = await api.get(`roles/${roleId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch role";
    }
  },

  createRole: async (roleData: {
    roleCode: string;
    roleDisplayName: string;
    roleDescription?: string;
    isActive?: boolean;
    permissionIds?: number[];
  }) => {
    try {
      const response = await api.post("roles", roleData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create role";
    }
  },

  updateRole: async (
    roleId: number,
    roleData: {
      roleCode: string;
      roleDisplayName: string;
      roleDescription?: string;
      isActive?: boolean;
      permissionIds?: number[];
    }
  ) => {
    try {
      const response = await api.put(`roles/${roleId}`, roleData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update role";
    }
  },

  deleteRole: async (roleId: number) => {
    try {
      const response = await api.delete(`roles/${roleId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete role";
    }
  },

  searchRoles: async (searchTerm: string = "", page: number = 0, size: number = 20) => {
    try {
      const response = await api.get("roles/search", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search roles";
    }
  },

  assignPermissionsToRole: async (roleId: number, permissionIds: number[]) => {
    try {
      const response = await api.post(`roles/${roleId}/permissions`, {
        permissionIds,
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to assign permissions";
    }
  },

  // Temporary backward-compatibility aliases for legacy role calls
  legacyGetAllRoles: async (request?: any) => {
    const response = await superAdmin.getRoles();
    const data = response?.data || [];
    return {
      status: response?.status,
      message: response?.message,
      errmessage: response?.errmessage,
      data: {
        result: data,
        pageData: {
          pageNumber: 1,
          total: data.length,
        },
      },
    };
  },
  legacyInsertRole: async (roleData: any) => superAdmin.createRole(roleData),
  legacyUpdateRole: async (roleData: any) =>
    superAdmin.updateRole(roleData.roleId, roleData),
  legacyDeleteRole: async (request: any) =>
    superAdmin.deleteRole(request.roleId ?? request),

  // Entity-Operation APIs (RESTful)
  getAllEntityOperations: async (request?: any) => {
    try {
      // Backend endpoint: GET /api/v1/entity-operations/search
      const page = request?.gridProperties?.pageNumber || 1;
      const pageSize = request?.gridProperties?.pageSize || 10;
      const searchTerm = request?.search?.searchTerm || "";

      const response = await api.get("entity-operations/search", {
        params: {
          searchTerm,
          page: page - 1,
          size: pageSize,
          sortBy: "entity.entityName",
          sortDir: "asc",
        },
      });

      if (response.data?.status === "success" && response.data.data) {
        const resultData = response.data.data;
        const items = resultData.content || [];

        // Map isActive -> status (1/0)
        const mapped = items.map((row: any) => ({
          ...row,
          status: row.isActive ? 1 : 0,
        }));

        return {
          status: true,
          data: {
            result: mapped,
            pageData: {
              pageNumber: (resultData.currentPage || 0) + 1,
              total: resultData.totalElements || 0,
            },
          },
        };
      }

      return {
        status: false,
        errmessage: response.data?.message || "Failed to fetch entity-operations",
        data: { result: [], pageData: { pageNumber: 1, total: 0 } },
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage:
          error.response?.data?.message ||
          error.message ||
          "Failed to fetch entity and operations",
        data: { result: [], pageData: { pageNumber: 1, total: 0 } },
      };
    }
  },

  insertEntityOperation: async (entityOperationData: any) => {
    try {
      // Backend endpoint: POST /api/v1/entity-operations
      const payload = {
        entityId: entityOperationData.entityId,
        operationId: entityOperationData.operationId,
        isActive: entityOperationData.status === 1 || entityOperationData.status === undefined ? true : false,
      };

      const response = await api.post("entity-operations", payload);

      if (response.data?.status === "success") {
        return {
          status: true,
          message: response.data.message || "Entity operation created successfully",
          data: {
            ...response.data.data,
            status: response.data.data?.isActive ? 1 : 0,
          },
        };
      }

      return {
        status: false,
        errmessage: response.data?.message || "Failed to create entity operation",
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage:
          error.response?.data?.message ||
          error.message ||
          "Failed to insert entity and operation",
      };
    }
  },

  deleteEntityOperation: async (entityOperationId: any) => {
    try {
      // Backend endpoint: DELETE /api/v1/entity-operations/{id}
      const id = typeof entityOperationId === "object" ? entityOperationId.entityOperationId : entityOperationId;
      const response = await api.delete(`entity-operations/${id}`);

      if (response.data?.status === "success") {
        return {
          status: true,
          message: response.data.message || "Deleted successfully",
        };
      }

      return {
        status: false,
        errmessage: response.data?.message || "Failed to delete entity-operation",
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage:
          error.response?.data?.message ||
          error.message ||
          "Failed to delete entity and operation",
      };
    }
  },

  // Operation Management APIs (RESTful)
  getAllOperationsList: async () => {
    try {
      const response = await api.get("operations");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch operations";
    }
  },

  getAllOperation: async (request?: any) => {
    try {
      // Backend endpoint: GET /api/v1/operations/search
      const page = request?.gridProperties?.pageNumber || 1;
      const pageSize = request?.gridProperties?.pageSize || 10;
      const searchTerm = request?.search?.searchTerm || "";

      const response = await api.get("operations/search", {
        params: {
          searchTerm,
          page: page - 1,
          size: pageSize,
          sortBy: "operationName",
          sortDir: "asc",
        },
      });

      if (response.data?.status === "success" && response.data.data) {
        const resultData = response.data.data;
        const items = resultData.content || [];

        // Map isActive -> status (1/0)
        const mapped = items.map((row: any) => ({
          ...row,
          status: row.isActive ? 1 : 0,
        }));

        return {
          status: true,
          data: {
            result: mapped,
            pageData: {
              pageNumber: (resultData.currentPage || 0) + 1,
              total: resultData.totalElements || 0,
            },
          },
        };
      }

      return {
        status: false,
        errmessage: response.data?.message || "Failed to fetch operations",
        data: { result: [], pageData: { pageNumber: 1, total: 0 } },
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage: error.response?.data?.message || error.message || "Failed to fetch operations",
        data: { result: [], pageData: { pageNumber: 1, total: 0 } },
      };
    }
  },

  insertOperation: async (operationData: any) => {
    try {
      // Backend endpoint: POST /api/v1/operations
      const payload = {
        operationName: operationData.operationName,
        isActive: operationData.status === 1 || operationData.status === undefined ? true : false,
      };

      const response = await api.post("operations", payload);

      if (response.data?.status === "success") {
        return {
          status: true,
          message: response.data.message || "Operation created successfully",
          data: {
            ...response.data.data,
            status: response.data.data?.isActive ? 1 : 0,
          },
        };
      }

      return {
        status: false,
        errmessage: response.data?.message || "Failed to create operation",
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage: error.response?.data?.message || error.message || "Failed to create operation",
      };
    }
  },

  updateOperation: async (operationData: any) => {
    try {
      // Backend endpoint: PUT /api/v1/operations/{operationId}
      if (!operationData.operationId) {
        return {
          status: false,
          errmessage: "Operation ID is required for update",
        };
      }

      const payload = {
        operationName: operationData.operationName,
        isActive: operationData.status === 1 || operationData.status === undefined ? true : false,
      };

      const response = await api.put(`operations/${operationData.operationId}`, payload);

      if (response.data?.status === "success") {
        return {
          status: true,
          message: response.data.message || "Operation updated successfully",
          data: {
            ...response.data.data,
            status: response.data.data?.isActive ? 1 : 0,
          },
        };
      }

      return {
        status: false,
        errmessage: response.data?.message || "Failed to update operation",
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage: error.response?.data?.message || error.message || "Failed to update operation",
      };
    }
  },

  deleteOperation: async (operationId: number) => {
    try {
      // Backend endpoint: DELETE /api/v1/operations/{operationId}
      const response = await api.delete(`operations/${operationId}`);

      if (response.data?.status === "success") {
        return {
          status: true,
          message: response.data.message || "Operation deleted successfully",
        };
      }

      return {
        status: false,
        errmessage: response.data?.message || "Failed to delete operation",
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage: error.response?.data?.message || error.message || "Failed to delete operation",
      };
    }
  },

  getAllEntities: async () => {
    try {
      const response = await api.get("entities");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch entities";
    }
  },

  searchEntities: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("entities/search", {
        params: {
          searchTerm,
          page,
          size,
          sortBy: "entityName",
          sortDir: "asc",
        },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search entities";
    }
  },

  insertEntity: async (entityData: any) => {
    try {
      const response = await api.post("entities", entityData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to insert entity";
    }
  },

  updateEntity: async (entityId: number, entityData: any) => {
    try {
      const response = await api.put(`entities/${entityId}`, entityData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update entity";
    }
  },

  deleteEntity: async (entityId: number) => {
    try {
      const response = await api.delete(`entities/${entityId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete entity";
    }
  },

  getAllAccessRoles: async (request: any) => {
    try {
      const response = await api.post("getAllAccessRoles", request || {});

      // Backend returns: { status: true, data: { result: [...], pageData: {...} } }
      if (response.data?.status && response.data?.data) {
        return {
          status: true,
          data: {
            result: response.data.data.result || [],
            pageData: response.data.data.pageData || {
              pageNumber: 1,
              total: 0,
            },
          },
        };
      }

      return {
        status: false,
        errmessage: response.data?.message || "Failed to fetch access roles",
        data: { result: [], pageData: { pageNumber: 1, total: 0 } },
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage: error.response?.data?.message || error.message || "Failed to fetch access roles",
        data: { result: [], pageData: { pageNumber: 1, total: 0 } },
      };
    }
  },

  searchAccessRoles: async (searchTerm: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("access-roles", {
        params: { searchTerm, page, size },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || "Failed to search access roles";
    }
  },

  insertAccessRole: async (accessRoleData: any) => {
    try {
      const response = await api.post("insertAccessRole", {
        accessRoleName: accessRoleData.accessRoleName,
        roleId: accessRoleData.roleId,
        status: accessRoleData.status,
      });

      if (response.data?.status) {
        return {
          status: true,
          message: response.data.message || "Access role created successfully",
          data: response.data.data,
        };
      }

      return {
        status: false,
        errmessage: response.data?.errmessage || response.data?.message || "Failed to insert access role",
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage: error.response?.data?.message || error.message || "Failed to insert access role",
      };
    }
  },

  updateAccessRole: async (accessRoleData: any) => {
    try {
      const response = await api.post("updateAccessRole", {
        accessRoleId: accessRoleData.accessRoleId || accessRoleData.accessId,
        accessRoleName: accessRoleData.accessRoleName,
        roleId: accessRoleData.roleId,
        status: accessRoleData.status,
      });

      if (response.data?.status) {
        return {
          status: true,
          message: response.data.message || "Access role updated successfully",
          data: response.data.data,
        };
      }

      return {
        status: false,
        errmessage: response.data?.errmessage || response.data?.message || "Failed to update access role",
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage: error.response?.data?.message || error.message || "Failed to update access role",
      };
    }
  },

  deleteAccessRole: async (accessRoleId: any) => {
    try {
      // Handle both object and number
      const id = typeof accessRoleId === "object"
        ? (accessRoleId.accessRoleId || accessRoleId.accessId || accessRoleId.roleId)
        : accessRoleId;

      const response = await api.post("deleteAccessRole", {
        accessRoleId: id,
      });

      if (response.data?.status) {
        return {
          status: true,
          message: response.data.message || "Access role deleted successfully",
        };
      }

      return {
        status: false,
        errmessage: response.data?.errmessage || response.data?.message || "Failed to delete access role",
      };
    } catch (error: any) {
      return {
        status: false,
        errmessage: error.response?.data?.message || error.message || "Failed to delete access role",
      };
    }
  },



  //RolePermission
  getAllRolesPermission: async (request: any) => {
    try {
      const response = await api.post("getAllRolesPermissions", request);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch role permissions";
    }
  },

  updateRolePermission: async (request: any) => {
    try {
      const response = await api.post("updateRolePermission", request);
      return response.data;
    } catch (error: any) {
      if (!error.response) {
        throw new Error("Network error: Failed to update role permission. Please check your connection.");
      }
      throw error.response?.data?.message || error.response?.data?.errmessage || "Failed to update role permission";
    }
  },

  // Role sync: move roles and their grants between environments as a JSON file.
  // The file name comes from the server (role-permissions-<env>-<date>.json).
  exportRoleSync: async (roles?: string[]): Promise<{ blob: Blob; filename: string }> => {
    try {
      const response = await api.get("role-sync/export", {
        params: roles && roles.length > 0 ? { roles: roles.join(",") } : undefined,
        responseType: "blob",
      });
      const disposition: string = response.headers?.["content-disposition"] || "";
      const match = /filename="?([^";]+)"?/i.exec(disposition);
      return { blob: response.data as Blob, filename: match ? match[1] : "role-permissions.json" };
    } catch (error: any) {
      throw await blobErrorMessage(error, "Failed to export roles");
    }
  },

  previewRoleSync: async (file: File, mode: "MERGE" | "REPLACE") => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", mode);
      const response = await api.post("role-sync/preview", formData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to preview the import";
    }
  },

  applyRoleSync: async (token: string) => {
    try {
      const response = await api.post(`role-sync/apply/${encodeURIComponent(token)}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to apply the import";
    }
  },

  // RESTful Role-Permission APIs
  getPermissions: async () => {
    try {
      const response = await api.get("permissions");
      // Backend returns { status: "success", data: [...] }
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch permissions";
    }
  },

  getRolePermissionsRest: async (roleId: number) => {
    try {
      const response = await api.get(`roles/${roleId}/permissions`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch role permissions";
    }
  },

  // ================= Permission Settings =================
  getPermissionSettings: async (search?: string, page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/permission-settings", { params: { search, page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch permission settings";
    }
  },
  createPermissionSetting: async (data: any) => {
    try {
      const response = await api.post("master/permission-settings", data);
      if (response.data?.status) {
        return { status: true, message: response.data.message, data: response.data.data };
      }
      return { status: false, errmessage: response.data?.message || "Failed to create permission setting" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to create permission setting" };
    }
  },
  updatePermissionSetting: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/permission-settings/${id}`, data);
      if (response.data?.status) {
        return { status: true, message: response.data.message, data: response.data.data };
      }
      return { status: false, errmessage: response.data?.message || "Failed to update permission setting" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to update permission setting" };
    }
  },

  // ================= Salary Calculation Settings =================
  getSalaryCalculationSettings: async (search?: string, page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("master/salary-calculation-settings", { params: { search, page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch salary calculation settings";
    }
  },
  createSalaryCalculationSetting: async (data: any) => {
    try {
      const response = await api.post("master/salary-calculation-settings", data);
      if (response.data?.status) {
        return { status: true, message: response.data.message, data: response.data.data };
      }
      return { status: false, errmessage: response.data?.message || "Failed to create salary calculation setting" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to create salary calculation setting" };
    }
  },
  updateSalaryCalculationSetting: async (id: number, data: any) => {
    try {
      const response = await api.put(`master/salary-calculation-settings/${id}`, data);
      if (response.data?.status) {
        return { status: true, message: response.data.message, data: response.data.data };
      }
      return { status: false, errmessage: response.data?.message || "Failed to update salary calculation setting" };
    } catch (error: any) {
      return { status: false, errmessage: error.response?.data?.message || error.message || "Failed to update salary calculation setting" };
    }
  },

  // Server-generated bilingual personal-file report (Application Form, Checklist, ...).
  // Serves the cached PDF if one exists; the backend generates it on first request.
  getPersonalFileReport: async (empNo: string, lang: "ta" | "hi") => {
    try {
      const response = await api.get(`employees/${empNo}/personal-file`, { params: { lang } });
      return response.data?.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load personal file report";
    }
  },

  // Whether a report is already cached, and when it was generated — without
  // generating one. Used on page load: hitting getPersonalFileReport for this
  // would render a report every time an employee with no report yet is opened.
  getPersonalFileReportStatus: async (empNo: string, lang: "ta" | "hi") => {
    try {
      const response = await api.get(`employees/${empNo}/personal-file/status`, { params: { lang } });
      return response.data?.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to check personal file report status";
    }
  },

  // Forces a fresh render, overwriting the cached copy.
  regeneratePersonalFileReport: async (empNo: string, lang: "ta" | "hi") => {
    try {
      const response = await api.post(`employees/${empNo}/personal-file/regenerate`, null, { params: { lang } });
      return response.data?.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to regenerate personal file report";
    }
  },

  // Streams the pack itself, over the same origin. The report endpoints return a
  // presigned storage URL, but the UI cannot use it: storage is plain http while the
  // app is https, so handing it to window.open opened a tab that died on a certificate
  // error instead of saving a file. Returns the whole response — the caller needs the
  // content-disposition header for the filename.
  downloadPersonalFileReport: async (empNo: string, lang: "ta" | "hi") => {
    try {
      const response = await api.get(`employees/${empNo}/personal-file/download`, {
        params: { lang },
        responseType: "blob",
      });
      return response;
    } catch (error: any) {
      throw await blobErrorMessage(error, "Failed to download the report");
    }
  },

  // Queues a bulk personal-file run. Returns 202 immediately with a job handle;
  // the ZIP is built asynchronously, so the caller must poll for progress.
  startBulkPersonalFileExport: async (empNos: string[], lang: "ta" | "hi", forceRegenerate: boolean) => {
    try {
      const response = await api.post("employees/personal-file/bulk", { empNos, lang, forceRegenerate });
      return response.data?.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to start bulk personal file export";
    }
  },

  // Progress of a bulk run; downloadUrl is null until the run finishes.
  getBulkPersonalFileExportStatus: async (jobId: number) => {
    try {
      const response = await api.get(`employees/personal-file/bulk/${jobId}`);
      return response.data?.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch bulk personal file export status";
    }
  },

  // Streams the finished ZIP over the same origin. The job's presigned MinIO
  // downloadUrl is plain http:// (blocked by Chrome as an insecure download from
  // an https:// page) and expires after 15 minutes, so the archive is pulled
  // through the API instead — the interceptor attaches the Bearer token, which a
  // bare <a href> could not do. Returns the whole response: the caller needs the
  // content-disposition header for the filename.
  downloadBulkPersonalFileExport: async (jobId: number) => {
    try {
      const response = await api.get(`employees/personal-file/bulk/${jobId}/download`, {
        responseType: "blob",
      });
      return response;
    } catch (error: any) {
      throw await blobErrorMessage(error, "Failed to download the export archive");
    }
  }

};

const Salary = {
  getAssignmentAuditHistory: async (empNo: string) => {
    try {
      const response = await api.get(`salary/assignment/${empNo}/audit`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch salary audit history";
    }
  },

  // Allowance/Deduction Variable Assignments

  getAllAssignments: async (params?: {
    page?: number;
    size?: number;
    variableName?: string;
    branchId?: string;
    effectiveFromDate?: string;
    payMonth?: string;
    searchTerm?: string;
    departmentId?: string;
    designationId?: string;
    divisionId?: string;
    categoryId?: string;
    gender?: string;
    variableType?: string;
    accommodation?: string;
  }) => {
    try {
      const response = await api.get("salary/allowance-deduction/assignments", {
        params: {
          page: params?.page ?? 0,
          size: params?.size ?? 10,
          ...(params?.searchTerm && { searchTerm: params.searchTerm }),
          ...(params?.variableName && { variableName: params.variableName }),
          ...(params?.variableType && { variableType: params.variableType }),
          ...(params?.branchId && { branchId: params.branchId }),
          ...(params?.departmentId && { departmentId: params.departmentId }),
          ...(params?.designationId && { designationId: params.designationId }),
          ...(params?.divisionId && { divisionId: params.divisionId }),
          ...(params?.categoryId && { categoryId: params.categoryId }),
          ...(params?.gender && { gender: params.gender }),
          ...(params?.accommodation && { accommodation: params.accommodation }),
          ...(params?.effectiveFromDate && { effectiveFromDate: params.effectiveFromDate }),
          ...(params?.payMonth && { payMonth: params.payMonth }),
        },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch assignment batches";
    }
  },

  // Server-side preview of mess fee / bus fee / attendance reward per employee.
  // The backend calculates the amount from master rules + the monthly attendance
  // summary and returns ONLY eligible employees (amount > 0), already paginated.
  getAssignPreview: async (params: {
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: string;
    searchTerm?: string;
    departmentId?: number | null;
    designationId?: number | null;
    divisionId?: number | null;
    branchId?: number | null;
    categoryId?: number | null;
    gender?: string;
    accommodationId?: number | null;
    variableId: number;
    payMonth: string;
    minWorkingDays?: number;
    maxWorkingDays?: number;
    minSalary?: number;
    maxSalary?: number;
  }) => {
    try {
      const response = await api.get("salary/allowance-deduction/assign-preview", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch assign preview";
    }
  },

  // Employees for a deduction whose amount is typed in, with their working days since joining and
  // contracted salary. Takes the same filters as the preview above.
  getAssignCandidates: async (params: Record<string, unknown>) => {
    try {
      const response = await api.get("salary/allowance-deduction/assign-candidates", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch employees";
    }
  },

  getAssignmentById: async (assignmentId: number) => {
    try {
      const response = await api.get(`salary/allowance-deduction/assignments/${assignmentId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch assignment details";
    }
  },

  getAssignedEmployees: async (variableName: string, params?: { page?: number; size?: number }) => {
    try {
      const response = await api.get(`salary/allowance-deduction/assignments`, {
        params: {
          variableName,
          page: params?.page ?? 0,
          size: params?.size ?? 10,
        },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch assigned employees";
    }
  },

  assignEmployees: async (payload: {
    variableType: string;
    variableName: string;
    variableId: number;
    amount: number;
    effectiveFromDate: string;
    employees: Array<{
      empNo: string;
    }>;
  }) => {
    try {
      const response = await api.post("salary/allowance-deduction/assign-employees", payload);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to assign employees";
    }
  },

  updateAssignment: async (assignmentId: number, payload: any) => {
    try {
      const response = await api.put(`salary/allowance-deduction/assignments/${assignmentId}`, payload);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update assignment";
    }
  },

  removeAssignment: async (assignmentId: number) => {
    try {
      await api.delete(`salary/assignment/${assignmentId}`);
      return { success: true };
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to remove assignment";
    }
  },

  removeEmployeeFromAssignment: async (assignmentId: number, empNo: string) => {
    try {
      await api.delete(`salary/allowance-deduction/assignments/${assignmentId}/employees/${empNo}`);
      return { success: true };
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to remove employee from assignment";
    }
  },

  // ===== Core Salary & Employee Specific Assignments =====

  listAssignments: async (params: { empNo?: string; status?: string; branchId?: number; page?: number; size?: number }) => {
    try {
      const response = await api.get("salary/assignment", {
        params: {
          empNo: params.empNo,
          status: params.status,
          branchId: params.branchId,
          page: params.page ?? 0,
          size: params.size ?? 10,
        },
      });
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to fetch assignments";
    }
  },

  getCurrentAssignment: async (empNo: string) => {
    try {
      const response = await api.get(`salary/assignment/${empNo}/current`);
      return response.data;
    } catch (error: any) {
      throw error;
    }
  },

  getEmployeeAssignmentHistory: async (empNo: string) => {
    try {
      const response = await api.get(`salary/assignment/${empNo}/history`);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to fetch assignment history";
    }
  },

  createAssignment: async (payload: any) => {
    try {
      const response = await api.post("salary/assignment", payload);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to create assignment";
    }
  },

  updateEmployeeAssignment: async (assignmentId: number, payload: any) => {
    try {
      const response = await api.put(`salary/assignment/${assignmentId}`, payload);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to update assignment";
    }
  },

  approveAssignment: async (assignmentId: number) => {
    try {
      const response = await api.put(`salary/assignment/${assignmentId}/approve`);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to approve assignment";
    }
  },

  rejectAssignment: async (assignmentId: number, rejectionReason?: string) => {
    try {
      const response = await api.put(`salary/assignment/${assignmentId}/reject`, { rejectionReason });
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to reject assignment";
    }
  },

  // ===== Loans & Advances =====

  listLoans: async (params: { empNo?: string; page?: number; size?: number }) => {
    try {
      const response = await api.get("salary/loans", {
        params: {
          empNo: params.empNo,
          page: params.page ?? 0,
          size: params.size ?? 10,
        },
      });
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to fetch loans";
    }
  },

  getLoan: async (loanId: number | string) => {
    try {
      const response = await api.get(`salary/loans/${loanId}`);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to fetch loan details";
    }
  },

  createLoan: async (payload: {
    empNo: string;
    loanTypeLookupId: number;
    branchId: number;
    principal: number;
    sanctionedDate: string;
    totalInstallments: number;
    emiAmount: number;
    interestRate?: number;
    firstPayMonth: string;
    remarks?: string;
  }) => {
    try {
      const response = await api.post("salary/loans", payload);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to create loan";
    }
  },

  getLoanSchedule: async (loanId: number) => {
    try {
      const response = await api.get(`salary/loans/${loanId}/schedule`);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to fetch loan schedule";
    }
  },

  closeLoan: async (loanId: number | string) => {
    try {
      const response = await api.put(`salary/loans/${loanId}/close`);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to close loan";
    }
  },

  recordManualRepayment: async (loanId: number | string, payload: any) => {
    try {
      const response = await api.put(`salary/loans/${loanId}/manual-repayment`, payload);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to record manual repayment";
    }
  },

  // ===== Payslips & Reports =====

  listPayslips: async (params: { empNo?: string; month?: string; page?: number; size?: number }) => {
    try {
      const response = await api.get("salary/payslips", {
        params: {
          empNo: params.empNo,
          month: params.month,
          page: params.page ?? 0,
          size: params.size ?? 10,
        },
      });
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to fetch payslips";
    }
  },

  getPayslipByMonth: async (empNo: string, month: string) => {
    try {
      const response = await api.get(`salary/payslips/${empNo}/${month}`);
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to fetch payslip details";
    }
  },

  getYtd: async (empNo: string, fy: string) => {
    try {
      const response = await api.get("salary/ytd", {
        params: { empNo, fy },
      });
      return response.data;
    } catch (error: any) {
      throw error?.response?.data?.message || error?.message || "Failed to fetch YTD report";
    }
  },
};

/** Keys storage answered 404 for, and when. */
const missingAssets = new Map<string, number>();
const MISSING_ASSET_RETRY_MS = 5 * 60 * 1000;

/**
 * File Upload Service
 * Dedicated service for handling file uploads (photos, documents, etc.)
 */
const fileUploadService = {
  /**
   * Upload a photo file (employee photo, ID proof, etc.)
   * @param photoFile - The file to upload
   * @param type - Type of photo: "employee" | "idProof"
   * @param metadata - Optional metadata (kycType, side, etc.)
   * @returns Response with photoId
   */
  uploadPhoto: async (
    photoFile: File,
    type: "employee" | "idProof" | "bank" | "epfForm2" | "esicPehchan" | "performance" | "resignation",
    metadata?: Record<string, string>
  ) => {
    try {
      const formData = new FormData();
      const actualFile = (photoFile as any).originFileObj || photoFile;
      const fileName = (actualFile as any).name || (photoFile as any).name || "upload.jpg";
      formData.append("file", actualFile, fileName);
      formData.append("type", type);

      // Add metadata if provided
      if (metadata) {
        Object.entries(metadata).forEach(([key, value]) => {
          formData.append(key, String(value));
        });
      }

      // Use main api instance - interceptor will handle FormData Content-Type automatically
      const response = await api.post("files/upload", formData);

      return response.data;
    } catch (error: any) {
      // Handle network errors
      if (!error.response) {
        throw new Error("Network error: Failed to upload photo. Please check your connection.");
      }
      throw error.response?.data?.message || error.response?.data?.errmessage || "Failed to upload photo";
    }
  },

  /**
   * Upload any file (generic file upload endpoint)
   * @param file - The file to upload
   * @param fileType - Type/category of file
   * @param metadata - Optional metadata
   * @returns Response with fileId or file URL
   */
  uploadFile: async (
    file: File,
    fileType: string,
    metadata?: Record<string, string>
  ) => {
    try {
      const formData = new FormData();
      // Ant Design Upload often wraps the file, actual file is in originFileObj
      const actualFile = (file as any)?.originFileObj instanceof Blob ? (file as any).originFileObj : file;
      if (!(actualFile instanceof Blob)) {
        throw new Error("Invalid file format: Please select a valid file to upload.");
      }
      const fileName = (actualFile as any).name || (file as any).name || "upload.pdf";
      formData.append("file", actualFile, fileName);
      formData.append("type", fileType);
      formData.append("fileType", fileType);

      // Add metadata if provided
      if (metadata) {
        Object.entries(metadata).forEach(([key, value]) => {
          formData.append(key, String(value));
        });
      }

      // Use main api instance - interceptor will handle FormData Content-Type automatically
      const response = await api.post("files/upload", formData);

      return response.data;
    } catch (error: any) {
      if (!error.response) {
        throw new Error("Network error: Failed to upload file. Please check your connection.");
      }
      throw error.response?.data?.message || error.response?.data?.errmessage || "Failed to upload file";
    }
  },

  /**
   * Re-sign a stale/expired asset URL (or a bare object key) into a fresh
   * presigned URL. Used by the UI to self-heal an image/document link that
   * expired after sitting idle past the backend's presigned-URL TTL.
   * @param value - the currently held URL or object key
   * @returns a fresh presigned URL, or null if it couldn't be refreshed
   */
  refreshUrl: async (value: string): Promise<string | null> => {
    try {
      const response = await api.post("files/refresh-url", { value });
      return response.data?.data?.url || null;
    } catch {
      return null; // fail open — caller keeps the stale src rather than erroring
    }
  },

  /**
   * Fetch a stored document through the API as a blob, for the in-app viewer. Same route and
   * same reasoning as fetchAssetObjectUrl, but the caller gets the whole response so the
   * content-type and filename survive.
   *
   * @param value the object key or any URL previously issued for it
   * @returns the blob response, or null on failure
   */
  fetchAssetBlob: async (value: string) => {
    try {
      const response = await api.get("assets/content", {
        params: { key: value },
        responseType: "blob",
      });
      return response.data ? response : null;
    } catch {
      return null;
    }
  },

  /**
   * Fetch a stored image/document through the API and return a blob: URL for it.
   *
   * Presigned storage URLs cannot be loaded by the browser on this deployment: storage
   * answers on plain http, the app runs on https, and Chrome upgrades the request before
   * sending it — straight into ERR_CERT_AUTHORITY_INVALID on the storage host. That is
   * why employee photos rendered as blank avatars. Pulling the bytes through the API
   * keeps it same-origin and lets the interceptor attach the Bearer token, which a bare
   * <img src> could not do.
   *
   * @param value the object key or any URL previously issued for it — the backend
   *              normalises both, so callers pass whatever they are holding
   * @returns a blob: URL the caller must revoke when done, or null on failure
   */
  fetchAssetObjectUrl: async (value: string): Promise<string | null> => {
    // A file storage does not have stays missing: don't ask again on every render.
    if (Date.now() - (missingAssets.get(value) ?? 0) < MISSING_ASSET_RETRY_MS) return null;
    try {
      const response = await api.get("assets/content", {
        params: { key: value },
        responseType: "blob",
      });
      if (!response.data) return null;
      return URL.createObjectURL(response.data as Blob);
    } catch (error: any) {
      if (error?.response?.status === 404) missingAssets.set(value, Date.now());
      return null; // fail open — the caller falls back to its placeholder
    }
  },
};

/**
 * Leave Management Service
 * Handles leave types, holidays, balances, and leave requests
 */
const leaveService = {
  // Leave Types
  getAllLeaveTypes: async (params?: { search?: string; isActive?: boolean }) => {
    try {
      const response = await api.get("leave/types", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch leave types";
    }
  },

  getActiveLeaveTypes: async () => {
    try {
      const response = await api.get("leave/types/active");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch active leave types";
    }
  },

  getLeaveTypeById: async (leaveTypeId: number) => {
    try {
      const response = await api.get(`leave/types/${leaveTypeId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch leave type";
    }
  },

  createLeaveType: async (leaveTypeData: any) => {
    try {
      const response = await api.post("leave/types", leaveTypeData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create leave type";
    }
  },

  updateLeaveType: async (leaveTypeId: number, leaveTypeData: any) => {
    try {
      const response = await api.put(`leave/types/${leaveTypeId}`, leaveTypeData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update leave type";
    }
  },

  // Holidays
  createHoliday: async (holidayData: any) => {
    try {
      const response = await api.post("leave/holidays", holidayData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create holiday";
    }
  },

  updateHoliday: async (holidayId: number, holidayData: any) => {
    try {
      const response = await api.put(`leave/holidays/${holidayId}`, holidayData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update holiday";
    }
  },

  deleteHoliday: async (holidayId: number) => {
    try {
      const response = await api.delete(`leave/holidays/${holidayId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete holiday";
    }
  },

  getHolidaysByBranch: async (branchId: number) => {
    try {
      const response = await api.get(`leave/holidays/branch/${branchId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch holidays";
    }
  },

  getHolidaysByBranchAndYear: async (branchId: number, year: number) => {
    try {
      const response = await api.get(`leave/holidays/branch/${branchId}/year/${year}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch holidays";
    }
  },

  searchHolidays: async (params: { branchId: number; year: number; month?: number | null; search?: string }) => {
    try {
      const response = await api.get("leave/holidays/search", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to search holidays";
    }
  },

  // Leave Balance
  getLeaveBalance: async (empNo: string, financialYear: string) => {
    try {
      const response = await api.get(`leave/balance/${empNo}`, {
        params: { financialYear },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch leave balance";
    }
  },

  initializeLeaveBalance: async (empNo: string, leaveTypeId: number, financialYear: string) => {
    try {
      const response = await api.post("leave/balance/initialize", null, {
        params: { empNo, leaveTypeId, financialYear },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to initialize leave balance";
    }
  },

  // Leave Requests
  // Working days (week-offs and public holidays excluded) the server would charge for a range.
  calculateLeaveDays: async (
    empNo: string, from: string, to: string, fromPortion: string, toPortion: string
  ): Promise<{ numberOfDays: number; calendarDays: number; message?: string | null }> => {
    try {
      const response = await api.get("leave-requests/calculate-days", {
        params: { empNo, from, to, fromPortion, toPortion },
      });
      return response.data?.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to calculate leave days";
    }
  },
  applyLeave: async (leaveRequest: any) => {
    try {
      const response = await api.post("leave-requests", leaveRequest);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to apply for leave";
    }
  },

  approveLeave: async (headerId: number, approvalRequest: any) => {
    try {
      const response = await api.put(`leave-requests/${headerId}/approve`, approvalRequest);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to approve leave";
    }
  },

  rejectLeave: async (headerId: number, approvalRequest: any) => {
    try {
      const response = await api.put(`leave-requests/${headerId}/reject`, approvalRequest);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reject leave";
    }
  },

  cancelLeave: async (headerId: number) => {
    try {
      const response = await api.put(`leave-requests/${headerId}/cancel`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to cancel leave";
    }
  },

  withdrawLeave: async (headerId: number, empNo: string) => {
    try {
      const response = await api.put(`leave-requests/${headerId}/withdraw?empNo=${empNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to withdraw leave request";
    }
  },

  getLeaveHistory: async (empNo: string, params?: any) => {
    try {
      const response = await api.get(`leave-requests/employee/${empNo}`, { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch leave history";
    }
  },

  /**
   * All of an employee's leave requests matching `params`, read page by page (API caps a page at 200).
   * Returns { status, data: LeaveRequest[] } (flat array) so screens can read `data` directly.
   * Errors propagate to the caller.
   */
  getEmployeeLeaveHistoryAll: async (empNo: string, params?: any) => {
    const size = 200;
    let page = 0;
    const all: any[] = [];
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const resp = await leaveService.getLeaveHistory(empNo, { ...(params || {}), page, size });
      const body = resp?.data;
      const rows: any[] = Array.isArray(body) ? body : body?.content ?? [];
      all.push(...rows);
      const total = Array.isArray(body) ? all.length : body?.totalElements ?? all.length;
      if (Array.isArray(body) || rows.length < size || all.length >= total || page >= 49) break;
      page += 1;
    }
    return { status: true, data: all };
  },

  getTeamLeaveHistory: async (managerEmpNo: string, params?: any) => {
    try {
      const response = await api.get(`leave-requests/team/${managerEmpNo}`, { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch team leave history";
    }
  },

  getLeaveReport: async (params: { branchId?: number; search?: string; status?: string; departmentId?: number; fromDate?: string; toDate?: string; page?: number; size?: number } = {}) => {
    try {
      const response = await api.get(`leave-requests`, {
        params: params,
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch leave report data";
    }
  },

  /** Counts over ALL rows matching the report filters (GET leave-requests/report/summary). */
  getLeaveReportSummary: async (params: { branchId?: number; search?: string; status?: string; departmentId?: number; fromDate?: string; toDate?: string } = {}) => {
    try {
      const response = await api.get("leave-requests/report/summary", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch leave report summary";
    }
  },

  /** Every row matching the report filters (GET leave-requests/report/export). */
  getLeaveReportExport: async (params: { branchId?: number; search?: string; status?: string; departmentId?: number; fromDate?: string; toDate?: string } = {}) => {
    try {
      const response = await api.get("leave-requests/report/export", { params, timeout: 120000 });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to export leave report";
    }
  },

  getApproverInfo: async (empNo: string) => {
    try {
      const response = await api.get(`leave-requests/employee/${empNo}/approver-info`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch approver information";
    }
  },

  getPendingApprovals: async (approverEmpNo: string) => {
    try {
      const response = await api.get(`leave-requests/pending-approvals/${approverEmpNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch pending approvals";
    }
  },

  getAllApprovals: async (
    approverEmpNo: string,
    params?: {
      departmentId?: number;
      startDate?: string;
      endDate?: string;
      search?: string;
      leaveTypeId?: number;
    }
  ) => {
    try {
      const response = await api.get(`leave-requests/approvals/${approverEmpNo}`, {
        params: params || {},
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch approval history";
    }
  },

  getLeaveRequestById: async (headerId: number) => {
    try {
      const response = await api.get(`leave-requests/${headerId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch leave request";
    }
  },

  // Earned Leave (EL): opening values, monthly ledger, and grants that appear on payslips
  getEarnedLeaves: async (params?: {
    payMonth?: string;
    searchTerm?: string;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    categoryId?: number;
    gender?: string;
    accommodationId?: number;
    eligibilityStatus?: string;
    page?: number;
    size?: number;
  }) => {
    try {
      const response = await api.get("leave/earned-leave", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch Earned Leave records";
    }
  },

  getEarnedLeaveLedger: async (empNo: string, year?: number) => {
    try {
      const response = await api.get("leave/earned-leave/ledger", {
        params: { empNo, year },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch Earned Leave ledger";
    }
  },

  saveElOpening: async (
    empNo: string,
    data: {
      asOfMonth: string;
      openingWorkedDays: number;
      openingRemainingDays: number;
      openingElBalance: number;
      remarks?: string;
    }
  ) => {
    try {
      const response = await api.put(`leave/earned-leave/opening/${empNo}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to save opening EL values";
    }
  },

  importElOpening: async (file: File) => {
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await api.post("leave/earned-leave/opening/import", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to import opening EL values";
    }
  },

  downloadElOpeningTemplate: async () => {
    try {
      const response = await api.get("leave/earned-leave/opening/template", {
        responseType: "blob",
      });
      return response.data as Blob;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to download the template";
    }
  },

  grantEarnedLeave: async (data: {
    empNos: string[];
    payMonth: string;
    days?: number | null;
    ratePerDay?: number | null;
    paymentMode?: "PAYSLIP" | "SEPARATE";
    remarks?: string;
  }) => {
    try {
      const response = await api.post("leave/earned-leave/encashment", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to grant Earned Leave";
    }
  },

  // Posts EL for attendance that was finalized before the EL ledger existed. Safe to repeat.
  backfillEarnedLeave: async (fromMonth: string, toMonth: string) => {
    try {
      const response = await api.post("leave/earned-leave/backfill", null, {
        params: { fromMonth, toMonth },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to calculate EL from finalized attendance";
    }
  },

  cancelElGrant: async (id: number) => {
    try {
      const response = await api.delete(`leave/earned-leave/encashment/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to cancel the EL grant";
    }
  },
};

/**
 * Permission/On-Duty Service
 * Handles employee permission and on-duty requests
 */
const permissionService = {
  // Apply for permission/OD
  applyPermission: async (permissionRequest: any) => {
    try {
      const response = await api.post("permission", permissionRequest);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to apply for permission";
    }
  },

  // Approve permission
  approvePermission: async (permId: number, approvalRequest: any) => {
    try {
      const response = await api.put(`permission/${permId}/approve`, approvalRequest);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to approve permission";
    }
  },

  // Reject permission
  rejectPermission: async (permId: number, approvalRequest: any) => {
    try {
      const response = await api.put(`permission/${permId}/reject`, approvalRequest);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reject permission";
    }
  },

  // Get permission history for employee
  getPermissionHistory: async (empNo: string) => {
    try {
      const response = await api.get(`permission/employee/${empNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch permission history";
    }
  },

  // Get permissions by date range
  getPermissionByDateRange: async (empNo: string, startDate: string, endDate: string) => {
    try {
      const response = await api.get(`permission/employee/${empNo}/range`, {
        params: { startDate, endDate },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch permissions";
    }
  },

  // Get pending approvals for approver
  getPendingApprovals: async (approverEmpNo: string) => {
    try {
      const response = await api.get(`permission/pending-approvals/${approverEmpNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch pending approvals";
    }
  },

  // Get all permission approvals (pending and processed) for an approver
  getAllApprovals: async (approverEmpNo: string) => {
    try {
      const response = await api.get(`permission/approvals/${approverEmpNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch approval history";
    }
  },

  // Get approver info for employee
  getApproverInfo: async (empNo: string) => {
    try {
      const response = await api.get(`permission/employee/${empNo}/approver-info`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch approver information";
    }
  },

  // Withdraw permission request
  withdrawPermission: async (permId: number, empNo: string) => {
    try {
      const response = await api.put(`permission/${permId}/withdraw?empNo=${empNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to withdraw permission request";
    }
  },

  // Get permission by ID
  getPermissionById: async (permId: number) => {
    try {
      const response = await api.get(`permission/${permId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch permission";
    }
  },

  // Get monthly total approved minutes
  getMonthlyTotalMinutes: async (empNo: string, year: number, month: number) => {
    try {
      const response = await api.get(`permission/employee/${empNo}/monthly-total`, {
        params: { year, month },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch monthly total";
    }
  },

  // Get monthly count of approved permissions
  getMonthlyCount: async (empNo: string, year: number, month: number) => {
    try {
      const response = await api.get(`permission/employee/${empNo}/monthly-count`, {
        params: { year, month },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch monthly count";
    }
  },

  // Get permission/on-duty report
  getPermissionReport: async (filters: any) => {
    try {
      const response = await api.get(`permission/report`, {
        params: {
          search: filters.search || undefined,
          status: filters.status || undefined,
          reqType: filters.reqType || undefined,
          departmentId: filters.departmentId || undefined,
          branchId: filters.branchId || undefined,
          startDate: filters.startDate || undefined,
          endDate: filters.endDate || undefined,
          page: filters.page || 0,
          size: filters.size || 20,
        },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch permission report";
    }
  },
};

// Overtime Service (TAMS - Time and Attendance Management System)
const overtimeService = {
  /**
   * Create a new overtime request
   * POST /api/v1/overtime
   */
  createOvertimeRequest: async (overtimeData: any) => {
    try {
      const response = await api.post("overtime", overtimeData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create overtime request";
    }
  },

  /**
   * What the manual overtime form needs for an employee-day: shift, punches, eligibility and
   * overtime already booked.
   * GET /api/v1/overtime/day-context
   */
  getOvertimeDayContext: async (empNo: string, date: string) => {
    const response = await api.get("overtime/day-context", { params: { empNo, date } });
    return response.data;
  },

  /**
   * The Overtime Approvals tabs. The server merges overtime requests with attendance corrections
   * into one row per employee-day and applies the filters.
   * GET /api/v1/overtime/approval-queue/{pending|history}
   */
  getApprovalQueue: async (
    tab: "pending" | "history",
    params: {
      approverEmpNo: string;
      startDate: string;
      endDate: string;
      search?: string;
      branchId?: number;
      divisionId?: number;
      departmentId?: number;
      designationId?: number;
      categoryId?: number;
      gender?: string;
      accommodationId?: number;
    }
  ) => {
    const response = await api.get(`overtime/approval-queue/${tab}`, { params });
    return response.data;
  },

  /**
   * Approve an overtime request
   * PUT /api/v1/overtime/{overtimeId}/approve
   */
  approveOvertime: async (overtimeId: number, approvalData: {
    approverEmpNo: string;
    comments?: string;
  }) => {
    try {
      const response = await api.put(`overtime/${overtimeId}/approve`, approvalData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to approve overtime";
    }
  },

  /**
   * Reject an overtime request
   * PUT /api/v1/overtime/{overtimeId}/reject
   */
  rejectOvertime: async (overtimeId: number, rejectionData: {
    approverEmpNo: string;
    comments?: string;
  }) => {
    try {
      const response = await api.put(`overtime/${overtimeId}/reject`, rejectionData);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reject overtime";
    }
  },

  /**
   * Delete an overtime request by ID
   * DELETE /api/v1/overtime/{overtimeId}
   */
  deleteOvertime: async (overtimeId: number) => {
    try {
      const response = await api.delete(`overtime/${overtimeId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete overtime request";
    }
  },

  /**
   * Delete multiple overtime requests
   * POST /api/v1/overtime/delete-batch
   */
  deleteOvertimeBatch: async (overtimeIds: number[]) => {
    try {
      const response = await api.post("overtime/delete-batch", overtimeIds);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete overtime requests";
    }
  },

  /**
   * Get all overtime records for an employee
   * GET /api/v1/overtime/employee/{empNo}
   */
  getEmployeeOvertimeHistory: async (empNo: string) => {
    try {
      const response = await api.get(`overtime/employee/${empNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch overtime history";
    }
  },

  /**
   * Get overtime records for an employee within a date range
   * GET /api/v1/overtime/employee/{empNo}/range
   */
  getOvertimeByDateRange: async (empNo: string, startDate: string, endDate: string) => {
    try {
      const response = await api.get(`overtime/employee/${empNo}/range?startDate=${startDate}&endDate=${endDate}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch overtime records";
    }
  },

  /**
   * Get pending overtime approvals for an approver
   * GET /api/v1/overtime/pending-approvals/{approverEmpNo}
   */
  getPendingApprovals: async (approverEmpNo: string) => {
    try {
      const response = await api.get(`overtime/pending-approvals/${approverEmpNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch pending approvals";
    }
  },

  /**
   * Get all overtime approvals for an approver (history)
   * GET /api/v1/overtime/approvals/{approverEmpNo}
   */
  getAllApprovals: async (approverEmpNo: string) => {
    try {
      const response = await api.get(`overtime/approvals/${approverEmpNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch approval history";
    }
  },

  /**
   * Get a specific overtime request by ID
   * GET /api/v1/overtime/{overtimeId}
   */
  getOvertimeById: async (overtimeId: number) => {
    try {
      const response = await api.get(`overtime/${overtimeId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch overtime details";
    }
  },

  /**
   * Get total approved overtime minutes for a period
   * GET /api/v1/overtime/employee/{empNo}/total
   */
  getTotalOvertimeMinutes: async (empNo: string, startDate: string, endDate: string) => {
    try {
      const response = await api.get(
        `overtime/employee/${empNo}/total?startDate=${startDate}&endDate=${endDate}`
      );
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch total overtime";
    }
  },

  /**
   * Withdraw an overtime request
   * PUT /api/v1/overtime/{overtimeId}/withdraw
   */
  withdrawOvertime: async (overtimeId: number, empNo: string) => {
    try {
      const response = await api.put(`overtime/${overtimeId}/withdraw?empNo=${empNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to withdraw overtime request";
    }
  },

  /**
   * Get approver info for employee
   * GET /api/v1/overtime/employee/{empNo}/approver-info
   */
  getApproverInfo: async (empNo: string) => {
    try {
      const response = await api.get(`overtime/employee/${empNo}/approver-info`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch approver information";
    }
  },

  /**
   * Get overtime report with filters
   * GET /api/v1/overtime/report
   */
  getOvertimeReport: async (filters: {
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    search?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    size?: number;
  } = {}) => {
    try {
      const response = await api.get("overtime/report", { params: filters });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch overtime report";
    }
  },

  /**
   * Totals over ALL rows matching the report filters (not just the loaded page)
   * GET /api/v1/overtime/report/summary
   */
  getOvertimeReportSummary: async (filters: {
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    search?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  } = {}) => {
    try {
      const response = await api.get("overtime/report/summary", { params: filters });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch overtime report summary";
    }
  },

  /**
   * Every row matching the report filters, for Excel/PDF export. The server reads the rows in
   * chunks and reports `truncated` when its safety limit is hit.
   * GET /api/v1/overtime/report/export
   */
  getOvertimeReportExport: async (filters: {
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    search?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  } = {}) => {
    try {
      const response = await api.get("overtime/report/export", { params: filters, timeout: 120000 });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to export overtime report";
    }
  },
};

/**
 * Shift Roster Management
 */
const shiftRosterService = {
  getAllRosters: async (params: { page?: number; size?: number; sortBy?: string; sortDir?: string }) => {
    try {
      const response = await api.get("shifts/roster", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch shift roster";
    }
  },

  searchRosters: async (params: { searchTerm?: string; branchId?: number; divisionId?: number; shiftId?: number; deptId?: number; designationId?: number; salaryCategoryId?: number; gender?: string; accommodationId?: number; page?: number; size?: number; sortBy?: string; sortDir?: string }) => {
    try {
      const response = await api.get("shifts/roster/search", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to search shift roster";
    }
  },

  getRosterById: async (id: number) => {
    try {
      const response = await api.get(`shifts/roster/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch shift roster details";
    }
  },

  createRoster: async (data: any) => {
    try {
      const response = await api.post("shifts/roster", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to assign shift";
    }
  },

  bulkCreateRoster: async (data: any) => {
    try {
      const response = await api.post("shifts/roster/bulk", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to bulk assign shift";
    }
  },

  updateRoster: async (id: number, data: any) => {
    try {
      const response = await api.put(`shifts/roster/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update shift assignment";
    }
  },

  deleteRoster: async (id: number) => {
    try {
      const response = await api.delete(`shifts/roster/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete shift assignment";
    }
  },

  /** Pin or release an assignment. A pinned employee is skipped by the rotation job. */
  setLocked: async (id: number, locked: boolean) => {
    try {
      const response = await api.patch(`shifts/roster/${id}/lock`, null, { params: { locked } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update the lock on this assignment";
    }
  }
};

/**
 * Shift Rotation
 * The rotation rule lives on the shift itself; these endpoints report whether the pass-on
 * chain closes into a loop, and run the weekly handover.
 */
const shiftRotationService = {
  /** Loop health — drives the banner on the shift list. */
  getStatus: async () => {
    try {
      const response = await api.get("shifts/rotation/status");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch rotation status";
    }
  },

  /** Resolve the move list for a date without writing anything. */
  preview: async (asOf?: string, force: boolean = true) => {
    try {
      const response = await api.get("shifts/rotation/preview", {
        params: { ...(asOf && { asOf }), force },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to preview the rotation";
    }
  },

  /** Commit the handover. Safe to re-run — an employee already rotated for the date is skipped. */
  run: async (asOf?: string, force: boolean = false) => {
    try {
      const response = await api.post("shifts/rotation/run", null, {
        params: { ...(asOf && { asOf }), dryRun: false, force },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to run the rotation";
    }
  },
};

/**
 * Attendance Service
 * Covers:
 *  B - Attendance Roster (/attendance/roster)
 *  C - Punch Recording (/attendance/punch)
 *  D - Attendance Summary & Reports (/attendance/summary, /monthly, /range)
 */
const attendanceService = {
  // ── Section B: Attendance Roster ──────────────────────────────────────────

  /**
   * B1. POST /api/v1/attendance/roster
   * Assign a shift roster to an employee (closes any existing active roster first).
   */
  assignRoster: async (data: {
    empNo: string;
    shiftId: number;
    branchId: number;
    effectiveFrom: string;
    effectiveTo?: string | null;
  }) => {
    try {
      const response = await api.post("attendance/roster", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to assign shift roster";
    }
  },

  /**
   * B2. GET /api/v1/attendance/roster/{empNo}/current
   * Returns the currently active shift roster for the given employee as of today.
   */
  getCurrentRoster: async (empNo: string) => {
    try {
      const response = await api.get(`attendance/roster/${empNo}/current`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch current roster";
    }
  },

  /**
   * B3. GET /api/v1/attendance/roster/{empNo}/history
   * Returns the complete shift roster history for an employee.
   */
  getRosterHistory: async (empNo: string) => {
    try {
      const response = await api.get(`attendance/roster/${empNo}/history`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch roster history";
    }
  },

  // ── Section C: Punch Recording ────────────────────────────────────────────

  /**
   * C1. POST /api/v1/attendance/punch
   * Records an attendance punch (IN or OUT).
   * Backend validates for early punches and sets isEarlyPunch flag.
   * 
   * BACKEND VALIDATION:
   * - Checks if IN punch is before shift start time
   * - Sets isEarlyPunch = true in response if early
   * - Logs early punch attempts for audit
   * 
   * Response includes:
   * - punches[] array with all day's punches
   * - Each punch has: punchTime, punchDirection, isEarlyPunch flag
   * - firstInTime, lastOutTime, totalWorkHours
   * - status (PRESENT, ABSENT, etc)
   */
  overwritePunches: async (data: { empNo: string; attendDate: string; inTime?: string; outTime?: string; remarks?: string; reason: string; }) => { try { const response = await api.post("attendance/punch/overwrite", data); return response.data; } catch (error: any) { throw error.response?.data?.message || "Failed to overwrite punches"; } }, recordPunch: async (data: {
    empNo: string;
    branchId: number;
    punchDirection: "IN" | "OUT";
    punchTime?: string;       // ISO datetime, defaults to current time on server
    deviceId?: string;
    punchLocation?: string;
  }) => {
    try {
      const response = await api.post("attendance/punch", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to record punch";
    }
  },

  recordManualAttendance: async (data: ManualAttendanceRequest) => {
    try {
      const response = await api.post("attendance/summary/manual-entry", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to record manual attendance";
    }
  },

  // ---- Manual punch approval: an entry is a request until it is approved ----

  createManualPunchRequest: async (data: ManualAttendanceRequest) => {
    try {
      const response = await api.post("attendance/manual-punch-requests", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to submit manual punch for approval";
    }
  },

  processManualPunchAction: async (id: number, action: ManualPunchAction) => {
    try {
      const response = await api.post(`attendance/manual-punch-requests/${id}/action`, action);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to process manual punch request";
    }
  },

  cancelManualPunchRequest: async (id: number) => {
    try {
      const response = await api.post(`attendance/manual-punch-requests/${id}/cancel`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to cancel manual punch request";
    }
  },

  getManualPunchRequestById: async (id: number) => {
    try {
      const response = await api.get(`attendance/manual-punch-requests/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch manual punch request";
    }
  },

  getManualPunchRequestsForDay: async (empNo: string, date: string) => {
    try {
      const response = await api.get(`attendance/manual-punch-requests/employee/${empNo}`, { params: { date } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch manual punch requests";
    }
  },

  searchManualPunchRequests: async (params: {
    search?: string;
    status?: string;
    empNo?: string;
    branchId?: number | null;
    departmentId?: number | null;
    fromDate?: string | null;
    toDate?: string | null;
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: "asc" | "desc";
  }) => {
    try {
      const clean: Record<string, any> = {};
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") clean[k] = v;
      });
      const response = await api.get("attendance/manual-punch-requests/search", { params: clean });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to search manual punch requests";
    }
  },

  getManualPunchSummary: async () => {
    try {
      const response = await api.get("attendance/manual-punch-requests/summary");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch manual punch summary";
    }
  },

  deletePunch: async (punchId: number) => {
    try {
      const response = await api.delete(`attendance/punch/${punchId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete punch";
    }
  },

  /**
   * C4. POST /api/v1/attendance/punch/validate
   * Validates a punch request for conflicts (approved leave, holiday, weekoff)
   * Returns validation result with conflict type and details if applicable
   */
  validatePunch: async (
    empNo: string,
    punchDate: string,
    punchDirection: "IN" | "OUT"
  ) => {
    try {
      const response = await api.post("attendance/punch/validate", {
        empNo,
        punchDate,
        punchDirection,
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to validate punch";
    }
  },

  /**
   * C5. POST /api/v1/attendance/punch/confirm
   * Confirms a punch after conflict validation (leave/holiday/weekoff).
   * UPDATED v1.099: Leave is NEVER cancelled — HR resolves conflicts separately.
   * Pass requiresAction + actionType copied directly from validatePunch response.
   */
  confirmPunch: async (data: {
    empNo: string;
    branchId: number;
    punchDirection: "IN" | "OUT";
    punchTime?: string;
    deviceId?: string;
    punchLocation?: string;
    requiresAction: boolean;  // Copied from validatePunch response
    actionType: string;       // Copied from validatePunch response
    reason?: string;
  }) => {
    try {
      const response = await api.post("attendance/punch/confirm", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to confirm punch";
    }
  },

  // ── Section D: Attendance Summary & Reports ───────────────────────────────

  /**
   * D1. GET /api/v1/attendance/summary/{empNo}?date=YYYY-MM-DD
   * Returns the attendance summary for a specific employee on a specific date.
   * Includes punch records, work hours, and status flags.
   */
  getDailySummary: async (empNo: string, date: string) => {
    try {
      const response = await api.get(`attendance/summary/${empNo}`, { params: { date } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch daily attendance summary";
    }
  },

  /**
   * D2. GET /api/v1/attendance/monthly/{empNo}?year=YYYY&month=M
   * Returns all daily attendance summaries for the given employee in the specified month.
   */
  getMonthlySummary: async (empNo: string, year: number, month: number) => {
    try {
      const response = await api.get(`attendance/monthly/${empNo}`, { params: { year, month } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch monthly attendance";
    }
  },

  /**
   * D3. GET /api/v1/attendance/range/{empNo}?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
   * Returns attendance summaries for the employee within the specified date range.
   */
  getRangeSummary: async (empNo: string, startDate: string, endDate: string) => {
    try {
      const response = await api.get(`attendance/range/${empNo}`, { params: { startDate, endDate } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch attendance for date range";
    }
  },

  /**
   * D3a. GET /api/v1/attendance/all/range?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
   * Returns attendance summaries for all employees within the specified date range.
   */
  getAllAttendanceRange: async (startDate: string, endDate: string, departmentId?: number | null, designationId?: number | null, categoryId?: number | null, branchId?: number | null, divisionId?: number | null, shiftId?: number | null) => {
    try {
      const params = new URLSearchParams({ startDate, endDate });
      if (departmentId && departmentId !== -1) params.append("departmentId", String(departmentId));
      if (designationId && designationId !== -1) params.append("designationId", String(designationId));
      if (categoryId && categoryId !== -1) params.append("categoryId", String(categoryId));
      if (branchId && branchId !== -1) params.append("branchId", String(branchId));
      if (divisionId && divisionId !== -1) params.append("divisionId", String(divisionId));
      if (shiftId && shiftId !== -1) params.append("shiftId", String(shiftId));
      const response = await api.get(`attendance/all/range?${params.toString()}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch all attendance for date range";
    }
  },

  /**
   * D3b. GET /api/v1/attendance/reporting/range/{empNo}?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
   * Returns attendance summaries for employees reporting to the specified manager, plus the manager.
   */
  getReportingAttendanceRange: async (empNo: string, startDate: string, endDate: string, departmentId?: number | null, designationId?: number | null, categoryId?: number | null, branchId?: number | null, divisionId?: number | null, shiftId?: number | null) => {
    try {
      const params = new URLSearchParams({ startDate, endDate });
      if (departmentId && departmentId !== -1) params.append("departmentId", String(departmentId));
      if (designationId && designationId !== -1) params.append("designationId", String(designationId));
      if (categoryId && categoryId !== -1) params.append("categoryId", String(categoryId));
      if (branchId && branchId !== -1) params.append("branchId", String(branchId));
      if (divisionId && divisionId !== -1) params.append("divisionId", String(divisionId));
      if (shiftId && shiftId !== -1) params.append("shiftId", String(shiftId));
      const response = await api.get(`attendance/reporting/range/${empNo}?${params.toString()}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch reporting attendance for date range";
    }
  },

  /**
   * D4. POST /api/v1/attendance/summary/{empNo}/process?date=YYYY-MM-DD
   * Recomputes the daily attendance summary for a given date.
   * Useful for corrections after manual punch edits.
   */
  reprocessDailySummary: async (empNo: string, date: string) => {
    try {
      const response = await api.post(`attendance/summary/${empNo}/process`, null, { params: { date } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reprocess daily summary";
    }
  },

  /**
   * D5. POST /api/v1/attendance/import (multipart/form-data)
   * Bulk import attendance punch records from a TXT, CSV, or Excel file.
   * Format: Individual punches: empNo, punchDateTime, punchDirection[, branchId][, location]
   */
  importAttendance: async (file: File) => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await api.post("attendance/import", formData);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.data) {
        throw error.response.data;
      }
      throw error.response?.data?.message || "Failed to import attendance";
    }
  },

  downloadTemplate: async () => {
    try {
      const response = await api.get("attendance/import/template", {
        responseType: 'blob'
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to download template";
    }
  },

  // ── Section E: Allowance & Deduction Management ───────────────────────────────

  /**
   * E1. GET /api/v1/salary/allowance-deduction/assignments
   * Get employees assigned to a variable
   */
  getAssignedEmployees: async (variableName: string, params?: { page?: number; size?: number }) => {
    try {
      const response = await api.get(`salary/allowance-deduction/assignments`, {
        params: {
          variableName,
          page: params?.page ?? 0,
          size: params?.size ?? 10,
        },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch assigned employees";
    }
  },

  /**
   * E7. POST /api/v1/salary/allowance-deduction/assign-employees
   * Assign employees to batch (batch assignment model)
   */
  assignEmployees: async (payload: {
    variableType: string;
    variableName: string;
    variableId: number;
    amount: number;
    effectiveFromDate: string;
    employees: Array<{
      empNo: string;
    }>;
  }) => {
    try {
      const response = await api.post("salary/allowance-deduction/assign-employees", payload);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to assign employees";
    }
  },

  /**
   * E8. PUT /api/v1/salary/allowance-deduction/assignments/{id}
   * Update employee assignment
   */
  updateAssignment: async (
    assignmentId: number,
    payload: {
      amount?: number;
      effectiveFromDate?: string;
      status?: "ACTIVE" | "INACTIVE";
    }
  ) => {
    try {
      const response = await api.put(`salary/allowance-deduction/assignments/${assignmentId}`, payload);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update assignment";
    }
  },

  /**
   * E9. DELETE /api/v1/salary/allowance-deduction/assignments/{id}
   * Remove employee from assignment
   */
  removeAssignment: async (assignmentId: number) => {
    try {
      const response = await api.delete(`salary/allowance-deduction/assignments/${assignmentId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to remove assignment";
    }
  },

  // ── Section F: Attendance Decide (Staging & Review) ─────────────────────

  getPendingDecideRecords: async (params: {
    startDate: string;
    endDate: string;
    search?: string;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    categoryId?: number;
  }) => {
    try {
      const response = await api.get("attendance/decide/pending", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch pending decide records";
    }
  },

  getDecideHistory: async (params: {
    startDate: string;
    endDate: string;
    page?: number;
    size?: number;
    search?: string;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    categoryId?: number;
    // Server-side filter for the overtime approvals screen; ignored when paging.
    otOnly?: boolean;
  }) => {
    try {
      const response = await api.get("attendance/decide/history", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch decide history";
    }
  },

  getIrregularityRanking: async (params: {
    startDate: string;
    endDate: string;
    search?: string;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    categoryId?: number;
    limit?: number;
  }) => {
    try {
      const response = await api.get("attendance/decide/irregularity-ranking", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch the irregularity ranking";
    }
  },

  // Lists (apply=false) or repairs days flagged for action that have no correction to act on.
  repairMissingCorrections: async (params: { startDate: string; endDate: string; apply: boolean }) => {
    try {
      const response = await api.post("attendance/decide/repair-orphans", null, { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to check for missing corrections";
    }
  },

  approveDecideRecord: async (decideId: number, adminRemarks?: string) => {
    try {
      const response = await api.put(`attendance/decide/${decideId}/approve`, null, {
        params: { adminRemarks }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to approve record";
    }
  },

  editDecideRecord: async (decideId: number, data: any) => {
    try {
      const response = await api.put(`attendance/decide/${decideId}/edit`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to edit and approve record";
    }
  },

  rejectDecideRecord: async (decideId: number, adminRemarks?: string) => {
    try {
      const response = await api.put(`attendance/decide/${decideId}/reject`, null, {
        params: { adminRemarks }
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reject record";
    }
  },

  bulkApproveDecide: async (data: { decideIds: number[]; adminRemarks?: string }) => {
    try {
      const response = await api.put("attendance/decide/bulk-approve", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to bulk approve records";
    }
  },

  bulkRejectDecide: async (data: { decideIds: number[]; adminRemarks?: string }) => {
    try {
      const response = await api.put("attendance/decide/bulk-reject", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to bulk reject records";
    }
  },

  revertDecideRecord: async (decideId: number) => {
    try {
      const response = await api.put(`attendance/decide/${decideId}/revert`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to revert record";
    }
  },

  bulkEditDecide: async (data: any) => {
    try {
      const response = await api.put("attendance/decide/bulk-edit", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to bulk edit records";
    }
  },

  // ── Section G: Unregistered Punches (Biometric Staging & Matching) ───────

  getUnregisteredPunches: async (params?: { status?: string; employeeCode?: string; page?: number; size?: number }) => {
    try {
      const response = await api.get("attendance/unregistered-punches", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch unregistered punches";
    }
  },

  getUnregisteredSummary: async () => {
    try {
      const response = await api.get("attendance/unregistered-punches/summary");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch unregistered employees summary";
    }
  },

  reconcileAllUnregistered: async () => {
    try {
      const response = await api.post("attendance/unregistered-punches/reconcile");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reconcile punches";
    }
  },

  reconcileEmployeeUnregistered: async (empNo: string) => {
    try {
      const response = await api.post(`attendance/unregistered-punches/reconcile/${empNo}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reconcile punches for employee";
    }
  },

  mapUnregisteredCode: async (sourceCode: string, targetEmpNo: string, notes?: string) => {
    try {
      const response = await api.post(
        "attendance/unregistered-punches/map-code",
        { targetEmpNo, notes },
        { params: { sourceCode } }
      );
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to map unregistered code";
    }
  },

  mapSingleUnregisteredPunch: async (id: number, targetEmpNo: string, notes?: string) => {
    try {
      const response = await api.post(`attendance/unregistered-punches/${id}/map`, { targetEmpNo, notes });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to map single punch";
    }
  },

  ignoreUnregisteredPunch: async (id: number, reason?: string) => {
    try {
      const response = await api.post(`attendance/unregistered-punches/${id}/ignore`, null, { params: { reason } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to ignore punch";
    }
  },

  // ── Monthly Attendance Summary ──────────────────────────────────────────────
  getMonthlyAttendanceSummaries: async (year: number, month: number, page?: number | null, size?: number | null) => {
    try {
      const query = new URLSearchParams();
      if (page !== undefined && page !== null) query.set('page', String(page));
      if (size !== undefined && size !== null) query.set('size', String(size));
      const url = `attendance/monthly-summary/${year}/${month}${query.toString() ? '?' + query.toString() : ''}`;
      const response = await api.get(url);
      return response.data;
    } catch (error: any) {
      // Let the error reach the screen: an empty list here would look like "no records" on a 401/500.
      throw error.response?.data?.message || error.message || "Failed to fetch monthly attendance summaries";
    }
  },
  getMonthlyAttendanceSummaryForEmployee: async (empNo: string, year: number, month: number) => {
    try {
      const response = await api.get(`attendance/monthly-summary/${empNo}/${year}/${month}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.message || `Failed to fetch monthly attendance summary for ${empNo}`;
    }
  },
  consolidateMonthlySummariesAll: async (year: number, month: number) => {
    try {
      const response = await api.post(`attendance/monthly-summary/consolidate/${year}/${month}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to consolidate attendance";
    }
  },
  getConsolidationStatus: async (year: number, month: number) => {
    try {
      const response = await api.get(`attendance/monthly-summary/consolidate/status/${year}/${month}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch consolidation status";
    }
  },
  consolidateMonthlySummaryOne: async (empNo: string, year: number, month: number) => {
    try {
      const response = await api.post(`attendance/monthly-summary/consolidate/${empNo}/${year}/${month}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || `Failed to consolidate attendance for ${empNo}`;
    }
  },
  finalizeAllMonthlySummaries: async (year: number, month: number) => {
    try {
      const response = await api.post(`attendance/monthly-summary/finalize/${year}/${month}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to finalize attendance";
    }
  },
  finalizeMonthlySummary: async (monthlySummaryId: number) => {
    try {
      const response = await api.post(`attendance/monthly-summary/finalize/${monthlySummaryId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to finalize attendance";
    }
  },
  unfinalizeMonthlySummary: async (monthlySummaryId: number) => {
    try {
      const response = await api.post(`attendance/monthly-summary/unfinalize/${monthlySummaryId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to revert attendance to draft";
    }
  },
};

// ── Section F: Salary Calculation Management ───────────────────────────────
const payrollCalculationService = {
  calculatePreview: async (empIds: string[], payMonth: string) => {
    try {
      const response = await api.post("payroll/salary-calculation/preview", { empIds, payMonth });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to calculate salary preview";
    }
  },
  getProcessedEmployees: async (payMonth: string) => {
    try {
      const response = await api.get("payroll/salary-calculation/processed-status", { params: { payMonth } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch processed status";
    }
  },
  getEmployeesInOpenRuns: async (payMonth: string) => {
    try {
      const response = await api.get("payroll/salary-calculation/in-run-status", { params: { payMonth } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch run status";
    }
  },
  getRuns: async () => {
    try {
      const response = await api.get("payroll/runs");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch payroll runs";
    }
  },
  getRunById: async (id: number) => {
    try {
      const response = await api.get(`payroll/runs/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch payroll run";
    }
  },
  getRunEntries: async (id: number) => {
    try {
      const response = await api.get(`payroll/runs/${id}/entries`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch payroll run entries";
    }
  },
  createRun: async (payMonth: string, runType: string, empIds: string[]) => {
    try {
      const response = await api.post("payroll/runs", {
        payMonth,
        runType,
        empIds
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create payroll run";
    }
  },
  approveRun: async (id: number) => {
    try {
      const response = await api.post(`payroll/runs/${id}/approve`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to approve payroll run";
    }
  },
  publishRun: async (id: number) => {
    try {
      const response = await api.post(`payroll/runs/${id}/publish`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to publish payroll run";
    }
  },
  /**
   * Recall a PUBLISHED run.
   *
   * Payslips are DEACTIVATED and retained, not deleted, so the figures employees were actually paid
   * stay inspectable — and the month becomes free for a new attempt.
   *
   * @param reason         mandatory; recorded permanently in the audit trail
   * @param overrideWindow bypass the recall window (default 24h after publish). Privileged and
   *                       audited — the reason is annotated with [WINDOW OVERRIDE].
   */
  revertRun: async (id: number, reason: string, overrideWindow = false) => {
    try {
      const response = await api.post(`payroll/runs/${id}/revert`, { reason, overrideWindow });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to recall payroll run";
    }
  },

  /**
   * Abandon a DRAFT or COMPUTED run, freeing the month for a new attempt.
   * Entries are deactivated rather than deleted.
   */
  discardRun: async (id: number, reason: string) => {
    try {
      const response = await api.post(`payroll/runs/${id}/discard`, { reason });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to discard payroll run";
    }
  },

  /** Withdraw approval, returning an APPROVED run to COMPUTED so it can be corrected. */
  unapproveRun: async (id: number, reason: string) => {
    try {
      const response = await api.post(`payroll/runs/${id}/unapprove`, { reason });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to withdraw approval";
    }
  },

  /** The audit trail for one run: every transition with actor, timestamp, reason and totals. */
  getRunAudit: async (id: number) => {
    try {
      const response = await api.get(`payroll/runs/${id}/audit`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch run audit trail";
    }
  },

  /** Every attempt for a month, newest first. Only one attempt is ever active. */
  getRunAttempts: async (payMonth: string, runType = "FULL_RUN") => {
    try {
      const response = await api.get("payroll/runs/attempts", { params: { payMonth, runType } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch payroll run attempts";
    }
  },

  /**
   * Download an employee's statutory wage slip PDF for a pay month.
   *
   * Returns a Blob. The payslip only exists once a run is PUBLISHED, so a 404 here means the month
   * has not been published for that employee — surfaced as a clear message rather than a broken
   * download.
   */
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  //  Reports — salary abstract and attendance register
  // ═══════════════════════════════════════════════════════════════════════════════════════════
  //
  // Every download here sets an explicit Accept header. The shared axios instance pins
  // `Accept: application/json` (api.client.ts) while these endpoints are mapped
  // `produces = application/pdf` / `text/csv`, so without it Spring resolves no acceptable
  // representation and the call fails before the controller body runs. curl does not reproduce
  // this, because curl sends no Accept header at all.

  /**
   * The month's wage bill, grouped. `groupBy` is one of DIVISION | DESIGNATION | CATEGORY.
   */
  getSalaryAbstract: async (payMonth: string, groupBy: string, filters?: any) => {
    try {
      const response = await api.get("reports/salary-abstract", { params: { payMonth, groupBy, ...filters } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load the salary abstract";
    }
  },

  /** Salary abstract as a file. `format` is "pdf" or "csv". */
  downloadSalaryAbstract: async (payMonth: string, groupBy: string, format: "pdf" | "csv", filters?: any) => {
    try {
      return await api.get(`reports/salary-abstract/${format}`, {
        params: { payMonth, groupBy, ...filters },
        responseType: "blob",
        headers: { Accept: format === "pdf" ? "application/pdf" : "text/csv" },
      });
    } catch (error: any) {
      throw error.response?.data?.message || `Failed to download the salary abstract (${format})`;
    }
  },

  /** Per-employee salary report for a month (published payslips, plus draft rows from unpublished runs). */
  getSalaryReport: async (payMonth: string, filters?: any) => {
    try {
      const response = await api.get("reports/salary-report", { params: { payMonth, ...filters } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load the salary report";
    }
  },

  /** Salary report as a file. `format` is "pdf" or "csv". */
  downloadSalaryReport: async (payMonth: string, format: "pdf" | "csv", filters?: any) => {
    try {
      return await api.get(`reports/salary-report/${format}`, {
        params: { payMonth, ...filters },
        responseType: "blob",
        headers: { Accept: format === "pdf" ? "application/pdf" : "text/csv" },
      });
    } catch (error: any) {
      throw error.response?.data?.message || `Failed to download the salary report (${format})`;
    }
  },

  /**
   * Attendance register for a date range.
   *
   * `empNos` omitted or empty means every ACTIVE employee. The range is capped server-side at 366
   * days, which is what stops a mistyped year from requesting a decade-wide scan.
   */
  getAttendanceRegister: async (fromDate: string, toDate: string, empNos?: string[]) => {
    try {
      const response = await api.get("reports/attendance-register", {
        params: { fromDate, toDate, ...(empNos && empNos.length ? { empNos } : {}) },
        // Repeat the key (empNos=a&empNos=b) — the Spring @RequestParam List<String> binding
        // expects that, not a bracketed or comma-joined form.
        paramsSerializer: { indexes: null },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load the attendance register";
    }
  },

  /** Attendance register as a file. `format` is "pdf" or "csv". */
  downloadAttendanceRegister: async (
    fromDate: string,
    toDate: string,
    empNos: string[] | undefined,
    format: "pdf" | "csv",
    // Which printable shape of the register. GRID is the A4 landscape muster roll that gets
    // signed; DETAILED is A4 portrait, one page per employee with the punch times. Only
    // meaningful for the PDF — the CSV has a single long form. Omitted => GRID.
    layout?: "GRID" | "DETAILED",
  ) => {
    try {
      return await api.get(`reports/attendance-register/${format}`, {
        params: {
          fromDate,
          toDate,
          ...(empNos && empNos.length ? { empNos } : {}),
          ...(layout ? { layout } : {}),
        },
        paramsSerializer: { indexes: null },
        responseType: "blob",
        headers: { Accept: format === "pdf" ? "application/pdf" : "text/csv" },
      });
    } catch (error: any) {
      // A blob response hides the server's message; recover it so the toast can name the
      // actual cause rather than just reporting that the download failed.
      throw await blobErrorMessage(
        error,
        `Failed to download the attendance register (${format})`,
      );
    }
  },

  downloadPayslipPdf: async (empNo: string, payMonth: string) => {
    try {
      // The FULL response is returned so downloadBlobResponse() can read the server's
      // content-disposition filename rather than guessing one.
      //
      // Accept MUST be overridden. The shared axios instance pins `Accept: application/json`
      // (api.client.ts), but this endpoint is mapped `produces = application/pdf`, so Spring finds
      // no acceptable representation and the request fails before the controller body ever runs.
      // Testing this endpoint with curl hides the problem, because curl sends no Accept header.
      return await api.get(`salary/payslips/${empNo}/${payMonth}/pdf`, {
        responseType: "blob",
        headers: { Accept: "application/pdf" },
      });
    } catch (error: any) {
      if (error.response?.status === 404) {
        throw "No payslip exists yet for this employee and month. A payslip is created when the payroll run is published.";
      }
      throw error.response?.data?.message || "Failed to download the payslip";
    }
  },

  /**
   * Can payroll be run for this month, and if not, exactly what needs fixing?
   *
   * Drives the disabled Run action. The hard prerequisite is attendance finalization — a production
   * run refuses to compute on DRAFT attendance, so the UI must not offer the action until this
   * returns canRun.
   */
  checkEligibility: async (payMonth: string, empIds?: string[], runType = "FULL_RUN") => {
    try {
      const response = await api.get("payroll/salary-calculation/eligibility", {
        params: { payMonth, runType, ...(empIds?.length ? { empIds: empIds.join(",") } : {}) },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to check payroll eligibility";
    }
  },
};

const dashboardService = {
  getSummary: async (month?: string) => {
    try {
      const response = await api.get("dashboard/summary", { params: month ? { month } : {} });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch summary";
    }
  },
  getChartData: async (month?: string) => {
    try {
      const response = await api.get("dashboard/chart", { params: month ? { month } : {} });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch chart data";
    }
  },
  getTopDeductions: async (month?: string) => {
    try {
      const response = await api.get("dashboard/top-deductions", { params: month ? { month } : {} });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch top deductions";
    }
  },
  getRecentRuns: async () => {
    try {
      const response = await api.get("dashboard/recent-runs");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch recent runs";
    }
  },
  getAnalyticsAll: async (dimension?: string, date?: string) => {
    try {
      const params: Record<string, string> = {};
      if (dimension) params.dimension = dimension;
      if (date) params.date = date;
      const response = await api.get("dashboard/analytics/all", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch analytics cards data";
    }
  },
  getCardAnalytics: async (cardKey: string, dimension: string, date?: string) => {
    try {
      const params: Record<string, string> = { cardKey, dimension };
      if (date) params.date = date;
      const response = await api.get("dashboard/analytics/card", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || `Failed to fetch analytics for ${cardKey}`;
    }
  },
  getDivisionWorkAnalytics: async (params?: {
    period?: string;
    divisionId?: number | null;
    salaryCategory?: string | null;
    startDate?: string | null;
    endDate?: string | null;
  }) => {
    try {
      const queryParams: Record<string, string> = {};
      if (params?.period) queryParams.period = params.period;
      if (params?.divisionId) queryParams.divisionId = String(params.divisionId);
      if (params?.salaryCategory) queryParams.salaryCategory = params.salaryCategory;
      if (params?.startDate) queryParams.startDate = params.startDate;
      if (params?.endDate) queryParams.endDate = params.endDate;
      const response = await api.get("dashboard/division-work-analytics", { params: queryParams });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch division work analytics";
    }
  },
  getShiftManpowerAnalytics: async (params?: {
    date?: string | null;
    branchId?: number | null;
    divisionId?: number | null;
    departmentId?: number | null;
    startDate?: string | null;
    endDate?: string | null;
  }) => {
    try {
      const queryParams: Record<string, string> = {};
      if (params?.date) queryParams.date = params.date;
      if (params?.startDate) queryParams.startDate = params.startDate;
      if (params?.endDate) queryParams.endDate = params.endDate;
      if (params?.branchId) queryParams.branchId = String(params.branchId);
      if (params?.divisionId) queryParams.divisionId = String(params.divisionId);
      if (params?.departmentId) queryParams.departmentId = String(params.departmentId);
      const response = await api.get("dashboard/shift-manpower-analytics", { params: queryParams });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch shift manpower analytics";
    }
  },
  getRecruitmentAlertAnalytics: async (params?: {
    date?: string | null;
    branchId?: number | null;
    divisionId?: number | null;
    startDate?: string | null;
    endDate?: string | null;
  }) => {
    try {
      const queryParams: Record<string, string> = {};
      if (params?.date) queryParams.date = params.date;
      if (params?.startDate) queryParams.startDate = params.startDate;
      if (params?.endDate) queryParams.endDate = params.endDate;
      if (params?.branchId) queryParams.branchId = String(params.branchId);
      if (params?.divisionId) queryParams.divisionId = String(params.divisionId);
      const response = await api.get("dashboard/recruitment-alert", { params: queryParams });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch recruitment alert analytics";
    }
  },
  getTurnoverComparisonAnalytics: async (params?: {
    month?: string | null;
    branchId?: number | null;
    divisionId?: number | null;
  }) => {
    try {
      const queryParams: Record<string, string> = {};
      if (params?.month) queryParams.month = params.month;
      if (params?.branchId) queryParams.branchId = String(params.branchId);
      if (params?.divisionId) queryParams.divisionId = String(params.divisionId);
      const response = await api.get("dashboard/turnover-comparison", { params: queryParams });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch turnover comparison analytics";
    }
  },
};

const employeeTabsService = {
  // ─── 1. Salary Details ────────────────────────────────────────────────────────
  getSalaryAssignment: async (empNo: string) => {
    try {
      const response = await api.get(`salary/assignment/${empNo}/current`);
      return response.data?.data !== undefined ? response.data.data : response.data;
    } catch (error: any) {
      if (error.response?.status === 404 || error.response?.status === 400) {
        return null; // Return null instead of throwing error when no assignment exists
      }
      throw error.response?.data?.message || "Failed to fetch salary details";
    }
  },

  getSalaryAssignmentHistory: async (empNo: string) => {
    try {
      const response = await api.get(`salary/assignment/${empNo}/history`);
      return response.data?.data !== undefined ? response.data.data : response.data;
    } catch (error: any) {
      return [];
    }
  },

  downloadSalaryCertificate: async (empNo: string) => {
    try {
      const response = await api.get(`salary/assignment/${empNo}/salary-certificate/download`, {
        responseType: "blob",
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to download salary certificate";
    }
  },


  // ─── 2. Investments ───────────────────────────────────────────────────────────
  getItDeclarations: async (empNo: string, fyYear: string) => {
    try {
      const response = await api.get("salary/it-declaration", { params: { empNo, fy: fyYear } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch IT declarations";
    }
  },
  createOrGetDraftItDeclaration: async (empNo: string, fy: string) => {
    try {
      const response = await api.post("salary/it-declaration", null, { params: { empNo, fy } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create IT declaration draft";
    }
  },
  getAllItDeclarations: async (fy: string) => {
    try {
      const response = await api.get("salary/it-declaration/all", { params: { fy } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch all IT declarations";
    }
  },
  updateItDeclaration: async (id: number, data: any) => {
    try {
      const response = await api.put(`salary/it-declaration/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update IT declaration";
    }
  },
  submitItDeclaration: async (id: number) => {
    try {
      const response = await api.put(`salary/it-declaration/${id}/submit`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to submit IT declaration";
    }
  },
  approveItDeclaration: async (id: number) => {
    try {
      const response = await api.put(`salary/it-declaration/${id}/approve`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to approve IT declaration";
    }
  },
  rejectItDeclaration: async (id: number, remarks?: string) => {
    try {
      const response = await api.put(`salary/it-declaration/${id}/reject`, { remarks });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reject IT declaration";
    }
  },
  getPoi: async (empNo: string, fyYear: string) => {
    try {
      const response = await api.get("salary/poi", { params: { empNo, fy: fyYear } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch Proof of Investments";
    }
  },
  getAllPoi: async (fy: string) => {
    try {
      const response = await api.get("salary/poi/all", { params: { fy } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch all Proof of Investments";
    }
  },
  uploadPoi: async (empNo: string, fy: string, section: string, amountClaimed: number, remarks: string, file: File, docTypeLookupId?: number, declarationId?: number) => {
    try {
      const formData = new FormData();
      formData.append("empNo", empNo);
      formData.append("fy", fy);
      formData.append("section", section);
      formData.append("amountClaimed", amountClaimed.toString());
      if (docTypeLookupId) formData.append("docTypeLookupId", docTypeLookupId.toString());
      if (declarationId) formData.append("declarationId", declarationId.toString());
      if (remarks) formData.append("remarks", remarks);
      formData.append("file", file);

      const response = await api.post("salary/poi", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to upload Proof of Investment";
    }
  },
  verifyPoi: async (id: number) => {
    try {
      const response = await api.put(`salary/poi/${id}/verify`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to verify POI";
    }
  },
  rejectPoi: async (id: number, remarks?: string) => {
    try {
      const response = await api.put(`salary/poi/${id}/reject`, { remarks });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reject POI";
    }
  },

  // ─── 3. Payslips & Forms ──────────────────────────────────────────────────────
  // One employee's payslips for the financial year starting April of `startYear`.
  getPayslipsForYear: async (empNo: string, startYear: number) => {
    try {
      const response = await api.get(`salary/payslips/history/${empNo}/year/${startYear}`);
      return response.data?.data ?? [];
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch payslips";
    }
  },

  getLoans: async (empNo: string, page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("salary/loans", { params: { empNo, page, size } });
      return response.data?.data?.content ?? [];
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch loans";
    }
  },
};

/**
 * Employee Excel Import Service
 * Handles template download, validation, result Excel download, and confirm import
 */
const employeeImportService = {
  /**
   * Download the official Excel template with tooltips, dropdowns & instructions sheet
   */
  downloadTemplate: async (): Promise<Blob> => {
    const response = await api.get("employees/import/template", {
      responseType: "blob",
    });
    return response.data;
  },

  /**
   * Phase 1: Upload Excel and get a row-by-row JSON validation report
   */
  validateImport: async (file: File): Promise<any> => {
    const formData = new FormData();
    formData.append("file", file);
    // SECURITY NOTE: the JWT is currently kept in localStorage, which any script running on the page can read.
    // Risk: an XSS flaw could steal the token (the CSP in security-headers.conf reduces this risk but does not remove it).
    // Planned fix: move the token to an httpOnly + Secure + SameSite cookie set by the API, with the API reading
    // the cookie in JwtAuthenticationFilter and a CSRF token required on state-changing calls.
    // Tracked as a follow-up; do not add new token reads/writes elsewhere in the meantime.
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API_BASE_URL}employees/import/validate`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || `Validation failed with status ${response.status}`);
      }
      return await response.json();
    } catch (error: any) {
      throw error.message || "Validation failed";
    }
  },

  /**
   * Download the color-coded result Excel (GREEN = valid, RED = failed)
   */
  downloadResultExcel: async (file: File): Promise<Blob> => {
    const formData = new FormData();
    formData.append("file", file);
    // SECURITY NOTE: the JWT is currently kept in localStorage, which any script running on the page can read.
    // Risk: an XSS flaw could steal the token (the CSP in security-headers.conf reduces this risk but does not remove it).
    // Planned fix: move the token to an httpOnly + Secure + SameSite cookie set by the API, with the API reading
    // the cookie in JwtAuthenticationFilter and a CSRF token required on state-changing calls.
    // Tracked as a follow-up; do not add new token reads/writes elsewhere in the meantime.
    const token = localStorage.getItem("token");
    const response = await fetch(`${API_BASE_URL}employees/import/validate/result-excel`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: formData
    });
    if (!response.ok) {
      throw new Error(`Download failed with status ${response.status}`);
    }
    return await response.blob();
  },

  /**
   * Phase 2: Confirm and save all valid rows using the token from validateImport
   */
  confirmImport: async (token: string): Promise<any> => {
    try {
      const response = await api.post(`employees/import/confirm/${token}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Import confirmation failed";
    }
  },
};

/**
 * Attendance Device Service (Face Recognition Kiosk Management)
 */
const deviceService = {
  getDevices: async (search: string = "", page: number = 0, size: number = 10) => {
    try {
      const response = await api.get("attendance-devices", { params: { search, page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch devices";
    }
  },

  getDeviceById: async (deviceId: number) => {
    try {
      const response = await api.get(`attendance-devices/${deviceId}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch device";
    }
  },

  registerDevice: async (data: {
    deviceNo?: number;
    deviceName: string;
    deviceType?: string;
    esslSerial?: string;
    deviceUsername: string;
    password: string;
    pin: string;
    locationId?: number;
    branchId?: number;
  }) => {
    try {
      const response = await api.post("attendance-devices", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to register device";
    }
  },

  updateDevice: async (deviceId: number, data: {
    deviceNo?: number;
    deviceName?: string;
    deviceType?: string;
    esslSerial?: string;
    locationId?: number;
    branchId?: number;
    isActive?: boolean;
  }) => {
    try {
      const response = await api.put(`attendance-devices/${deviceId}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update device";
    }
  },

  toggleDeviceStatus: async (deviceId: number, isActive: boolean) => {
    try {
      const response = await api.put(`attendance-devices/${deviceId}`, { isActive });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update device status";
    }
  },

  resetDevicePassword: async (deviceId: number, newPassword: string) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/reset-password`, { password: newPassword });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reset device password";
    }
  },

  // ---- Biometric machines that push punches to the server ----
  getMachines: async (params: { search?: string; status?: string; kind?: string; page?: number; size?: number }) => {
    try {
      const response = await api.get("attendance-devices", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch machines";
    }
  },

  getMachineSummary: async () => {
    try {
      const response = await api.get("attendance-devices/summary");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch machine summary";
    }
  },

  getMachineDetail: async (deviceId: number) => {
    try {
      const response = await api.get(`attendance-devices/${deviceId}/detail`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch machine";
    }
  },

  preRegisterMachine: async (data: {
    esslSerial: string;
    deviceName: string;
    branchId: number;
    deviceType: string;
    deviceTimezone?: string;
    locationId?: string;
    deviceNo?: number;
  }) => {
    try {
      const response = await api.post("attendance-devices/machines", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to add machine";
    }
  },

  approveMachine: async (deviceId: number, data: {
    deviceName: string;
    branchId: number;
    deviceType: string;
    deviceTimezone?: string;
    locationId?: string;
    deviceNo?: number;
    serialVerified: boolean;
  }) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/approve`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to approve machine";
    }
  },

  /** action: reject | suspend | archive take a reason; resume | restore take none. */
  machineAction: async (
    deviceId: number,
    action: "reject" | "suspend" | "resume" | "archive" | "restore",
    reason?: string
  ) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/${action}`, reason ? { reason } : {});
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || `Failed to ${action} machine`;
    }
  },

  /** Accepts the address that was shown; refused if the machine has moved again since. */
  acceptMachineAddress: async (deviceId: number, ip: string) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/accept-ip`, { ip });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to accept the new address";
    }
  },

  setMachineProcessing: async (deviceId: number, enabled: boolean, countFrom?: string) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/processing`, { enabled, countFrom });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to change processing";
    }
  },

  queueMachineCommand: async (deviceId: number, data: { commandType: string; fromTime?: string; toTime?: string }) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/commands`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to queue command";
    }
  },

  getMachineCommands: async (deviceId: number) => {
    try {
      const response = await api.get(`attendance-devices/${deviceId}/commands`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch commands";
    }
  },

  getMachineEvents: async (deviceId: number, page: number = 0, size: number = 20) => {
    try {
      const response = await api.get(`attendance-devices/${deviceId}/events`, { params: { page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch events";
    }
  },

  getMachinePunches: async (deviceId: number, status?: string, page: number = 0, size: number = 20) => {
    try {
      const response = await api.get(`attendance-devices/${deviceId}/punches`, { params: { status, page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch punches";
    }
  },

  getMachineHealth: async (deviceId: number, hours: number = 24) => {
    try {
      const response = await api.get(`attendance-devices/${deviceId}/health`, { params: { hours } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch health";
    }
  },

  getMachineConnectivity: async (deviceId: number, days: number = 30) => {
    try {
      const response = await api.get(`attendance-devices/${deviceId}/connectivity`, { params: { days } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch the online and offline history";
    }
  },

  getPunchesNeedingReview: async (limit: number = 100) => {
    try {
      const response = await api.get("attendance-devices/inbox/review", { params: { limit } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch punches needing review";
    }
  },

  getUnreadableLines: async (limit: number = 100) => {
    try {
      const response = await api.get("attendance-devices/inbox/unreadable", { params: { limit } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch unreadable lines";
    }
  },

  dismissUnreadableLine: async (lineId: number) => {
    try {
      const response = await api.post(`attendance-devices/inbox/unreadable/${lineId}/dismiss`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to mark the line as looked at";
    }
  },

  retryHeldPunch: async (inboxId: number) => {
    try {
      const response = await api.post(`attendance-devices/inbox/${inboxId}/retry`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to retry punch";
    }
  },

  /** Puts back every punch that failed because of a system problem; held ones are left alone. */
  retryFailedPunches: async () => {
    try {
      const response = await api.post("attendance-devices/inbox/retry-failed");
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to retry the punches";
    }
  },

  // ---- People on a machine (machine control page) ----
  getMachinePeople: async (deviceId: number) => {
    try {
      const response = await api.get(`attendance-devices/${deviceId}/people`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch the people on the machine";
    }
  },

  readMachinePeople: async (deviceId: number) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/people/read`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to ask the machine for its list";
    }
  },

  addMachinePeople: async (deviceId: number, empNos: string[]) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/people/add`, { empNos });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to add people to the machine";
    }
  },

  removeMachinePeople: async (deviceId: number, empNos: string[]) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/people/remove`, { empNos });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to remove people from the machine";
    }
  },

  readMachineFingerprints: async (deviceId: number, empNos: string[]) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/people/read-fingerprints`, { empNos });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to ask the machine for fingerprints";
    }
  },

  readMachineFaces: async (deviceId: number, empNos: string[]) => {
    try {
      const response = await api.post(`attendance-devices/${deviceId}/people/read-faces`, { empNos });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to ask the machine for faces";
    }
  },

  copyMachinePeople: async (data: {
    fromDeviceId: number;
    toDeviceIds: number[];
    empNos: string[];
    copyAdmin: boolean;
    readFingerprints: boolean;
  }) => {
    try {
      const response = await api.post(`attendance-devices/machine-people/copy-people`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to copy the people";
    }
  },

  getMachineCopies: async (deviceId: number) => {
    try {
      const response = await api.get(`attendance-devices/${deviceId}/copies`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load the copies";
    }
  },

};

const cronJobService = {
  getJobHealth: async () => {
    try {
      const response = await api.get('system/jobs/health');
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch cron health";
    }
  },

  getJobHistory: async (params?: {
    jobType?: string;
    status?: string;
    triggerType?: string;
    period?: string;
    page?: number;
    size?: number;
  }) => {
    try {
      const response = await api.get('system/jobs/history', { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch job history";
    }
  },

  getJobSummaryByDate: async (date: string, jobType?: string) => {
    try {
      const response = await api.get('system/jobs/summary-by-date', {
        params: { date, jobType },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch job summary for date";
    }
  },

  getJobById: async (id: number) => {
    try {
      const response = await api.get(`system/jobs/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch job details";
    }
  },

  runJob: async (payload: {
    jobType: string;
    targetDate?: string;
    startDate?: string;
    endDate?: string;
    year?: number;
    month?: number;
    empNo?: string;
  }) => {
    try {
      const response = await api.post('system/jobs/run', payload);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to trigger job run";
    }
  },
};

const performanceLogService = {
  createLog: async (data: any) => {
    try {
      const response = await api.post('performance-logs', data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.response?.data?.errmessage || "Failed to create performance log";
    }
  },
  getLogs: async (params?: { search?: string; startDate?: string; endDate?: string; branchId?: number; divisionId?: number; departmentId?: number; designationId?: number; categoryId?: number; gender?: string; accommodationId?: number; page?: number; size?: number }) => {
    try {
      const response = await api.get('performance-logs', { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.response?.data?.errmessage || "Failed to fetch performance logs";
    }
  },
  getLogsByEmployee: async (empNo: string, page = 0, size = 10) => {
    try {
      const response = await api.get(`performance-logs/employee/${empNo}`, { params: { page, size } });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.response?.data?.errmessage || "Failed to fetch employee performance logs";
    }
  },
  updateLog: async (id: number, data: any) => {
    try {
      const response = await api.put(`performance-logs/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.response?.data?.errmessage || "Failed to update performance log";
    }
  },
  deleteLog: async (id: number) => {
    try {
      const response = await api.delete(`performance-logs/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || error.response?.data?.errmessage || "Failed to delete performance log";
    }
  }
};

const bonusMasterService = {
  getBonusMasters: async (params?: {
    searchTerm?: string;
    branchId?: number;
    salaryCategoryId?: number;
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: string;
  }) => {
    try {
      const response = await api.get("master/bonus", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch Bonus Masters";
    }
  },

  getBonusMasterById: async (id: number | string) => {
    try {
      const response = await api.get(`master/bonus/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch Bonus Master details";
    }
  },

  createBonusMaster: async (data: {
    branchId: number;
    salaryCategoryId: number;
    fromMonth: string;
    toMonth: string;
    bonusPercentage: number;
    exGratia: number;
  }) => {
    try {
      const response = await api.post("master/bonus", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to create Bonus Master";
    }
  },

  updateBonusMaster: async (
    id: number | string,
    data: {
      branchId: number;
      salaryCategoryId: number;
      fromMonth: string;
      toMonth: string;
      bonusPercentage: number;
      exGratia: number;
    }
  ) => {
    try {
      const response = await api.put(`master/bonus/${id}`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update Bonus Master";
    }
  },

  deleteBonusMaster: async (id: number | string) => {
    try {
      const response = await api.delete(`master/bonus/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete Bonus Master";
    }
  },
};

const bonusCalculationService = {
  getBonusList: async (params: {
    companyId?: number;
    year?: number;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    salaryCategoryId?: number;
    gender?: string;
    accommodationId?: number;
    searchTerm?: string;
    status?: string;
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: string;
  }) => {
    try {
      const response = await api.get("salary/bonus", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load Employee Bonus records";
    }
  },

  getBonusDetail: async (id: number | string) => {
    try {
      const response = await api.get(`salary/bonus/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load Bonus details";
    }
  },

  calculateBonus: async (data: {
    companyId: number;
    calculationYear: number;
    empNos?: string[];
  }) => {
    try {
      const response = await api.post("salary/bonus/calculate", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to calculate Bonus";
    }
  },

  updateOpeningSalary: async (
    id: number | string,
    data: {
      openingEarningSalary: number;
      remarks?: string;
    }
  ) => {
    try {
      const response = await api.put(`salary/bonus/${id}/opening-salary`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update Opening Earning Salary";
    }
  },

  updateStatus: async (
    id: number | string,
    data: {
      status: string;
      isPaid?: boolean;
    }
  ) => {
    try {
      const response = await api.put(`salary/bonus/${id}/status`, data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update Bonus status";
    }
  },

  calculatePayout: async (data: {
    calculationYear: number;
    companyId?: number;
    empNos: string[];
  }) => {
    try {
      const response = await api.post("salary/bonus/payout", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to process Bonus payout";
    }
  },

  resetPayout: async (data: {
    calculationYear: number;
    companyId?: number;
    empNos: string[];
  }) => {
    try {
      const response = await api.post("salary/bonus/reset", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reset Bonus payout";
    }
  },

  getCompanyConfig: async (companyId: number, year?: number) => {
    try {
      const response = await api.get("salary/bonus/config", {
        params: { companyId, year },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to get Company Bonus configuration";
    }
  },
};

/**
 * Overtime Payment Calculation Service
 */
const overtimeCalculationService = {
  getOvertimeList: async (params: {
    companyId?: number;
    year?: number;
    month?: number;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    salaryCategoryId?: number;
    gender?: string;
    accommodationId?: number;
    searchTerm?: string;
    status?: string;
    minOvertimeHours?: number;
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: string;
  }) => {
    try {
      const response = await api.get("overtime/calculation", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load Overtime Calculation records";
    }
  },

  getDaywiseDetails: async (id: number | string) => {
    try {
      const response = await api.get(`overtime/calculation/${id}/daywise`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to load Day-wise Overtime details";
    }
  },

  syncOvertime: async (data: {
    companyId: number;
    calculationYear: number;
    calculationMonth: number;
    empNos?: string[];
    rateMultiplierOverride?: string;
  }) => {
    try {
      const response = await api.post("overtime/calculation/sync", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to sync Overtime calculations";
    }
  },

  calculatePayout: async (data: {
    companyId: number;
    calculationYear: number;
    calculationMonth: number;
    empNos: string[];
    rateMultiplier?: string;
  }) => {
    try {
      const response = await api.post("overtime/calculation/calculate", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to calculate Overtime payout";
    }
  },

  savePayout: async (data: {
    companyId: number;
    calculationYear: number;
    calculationMonth: number;
    empNos: string[];
  }) => {
    try {
      const response = await api.post("overtime/calculation/save", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to save Overtime payout";
    }
  },

  resetPayout: async (data: {
    companyId: number;
    calculationYear: number;
    calculationMonth: number;
    empNos: string[];
  }) => {
    try {
      const response = await api.post("overtime/calculation/reset", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to reset Overtime payout";
    }
  },

  deleteOvertime: async (id: number | string) => {
    try {
      const response = await api.delete(`overtime/calculation/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete Overtime Calculation record";
    }
  },

  deleteOvertimeBatch: async (data: {
    ids?: (number | string)[];
    empNos?: string[];
    companyId?: number;
    calculationYear?: number;
    calculationMonth?: number;
  }) => {
    try {
      const response = await api.post("overtime/calculation/delete-batch", data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete selected Overtime Calculation records";
    }
  },
};


/**
 * Payment Distribution Service
 */
const paymentDistributionService = {
  getPeriods: async (earningType: string = "SALARY") => {
    try {
      const response = await api.get("salary/payment-distribution/periods", {
        params: { earningType },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch earning periods";
    }
  },

  getPendingCandidates: async (params: {
    earningsType: string;
    earningPeriod?: string;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    salaryCategoryId?: number;
    gender?: string;
    accommodationId?: number;
    searchTerm?: string;
    paidDate?: string;
    page?: number;
    size?: number;
  }) => {
    try {
      const response = await api.get("salary/payment-distribution/pending", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch pending payment candidates";
    }
  },

  saveDistribution: async (payload: {
    earningsType: string;
    earningPeriod: string;
    paidDate?: string;
    targetStatus?: string;
    companyId?: number;
    companyName?: string;
    companyBankAccountId?: number;
    companyBankName?: string;
    companyBankAcNo?: string;
    companyBankIfsc?: string;
    items: any[];
  }) => {
    try {
      const response = await api.post("salary/payment-distribution/save", payload);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to save payment distribution";
    }
  },

  getHistory: async (params?: {
    earningsType?: string;
    earningPeriod?: string;
    companyId?: number;
    searchTerm?: string;
    paidDate?: string;
    page?: number;
    size?: number;
    sortBy?: string;
    sortDir?: string;
  }) => {
    try {
      const response = await api.get("salary/payment-distribution/history", { params });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to fetch distribution history";
    }
  },

  updateStatus: async (id: number, targetStatus: string, remarks?: string) => {
    try {
      const response = await api.patch(`salary/payment-distribution/${id}/status`, null, {
        params: { targetStatus, remarks },
      });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update payment status";
    }
  },

  updateBulkStatus: async (payload: { ids: number[]; targetStatus: string; remarks?: string }) => {
    try {
      const response = await api.put("salary/payment-distribution/status", payload);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to update payment statuses";
    }
  },

  deleteDistribution: async (id: number) => {
    try {
      const response = await api.delete(`salary/payment-distribution/${id}`);
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete payment distribution record";
    }
  },

  deleteBulkDistribution: async (ids: number[]) => {
    try {
      const response = await api.delete("salary/payment-distribution/bulk", { data: ids });
      return response.data;
    } catch (error: any) {
      throw error.response?.data?.message || "Failed to delete payment distribution records";
    }
  },
};

export {
  authService,
  userService,
  superAdmin,
  api,
  Salary,
  fileUploadService,
  leaveService,
  permissionService,
  overtimeService,
  shiftRosterService,
  shiftRotationService,
  attendanceService,
  payrollCalculationService,
  dashboardService,
  employeeTabsService,
  employeeImportService,
  deviceService,
  cronJobService,
  performanceLogService,
  bonusMasterService,
  bonusCalculationService,
  paymentDistributionService,
  overtimeCalculationService,
};

