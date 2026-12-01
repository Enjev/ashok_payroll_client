import { api } from "./api.client";

/** One employee, one pay month: every part of the month on one screen (read only). */
export interface EmployeeMonthView {
  employee: { empNo: string; empName: string; status: string; salaryCategory?: string | null };
  payMonth: string;
  attendance: null | {
    status: string; stale: boolean; workingDays?: number; presentDays?: number; absentDays?: number;
    leaveDays?: number; lopDays?: number; holidayWorkedDays?: number; weekOffDays?: number;
    finalizedBy?: string | null; finalizedAt?: string | null;
  };
  overtimeRequests: { id: number; date: string; minutes: number; status: string }[];
  overtimePay: null | { status: string; saved: boolean; hours: number; amount: number; paidAmount: number };
  allowancesDeductions: { name: string; type: string; amount: number; status: string }[];
  elGrant: null | { days: number; amount: number; status: string; paymentMode: string };
  payrollRun: null | {
    runId: number; runStatus: string; workingDays?: number; paidDays: number; lopDays: number;
    gross: number; deductions: number; netPay: number;
    lines: { name: string; type: string; amount: number }[];
  };
  payslip: null | { id: number; status: string; netPay: number; publishedAt?: string | null };
  bonus: null | { year: number; bonusAmount: number; exGratiaAmount: number; status: string; markedPaid: boolean };
  payments: { type: string; period: string; amount: number; paidDate?: string | null; status: string }[];
}

export const employeeMonthService = {
  get: async (empNo: string, payMonth: string): Promise<EmployeeMonthView> => {
    try {
      const res = await api.get(`/payroll/employee-month/${encodeURIComponent(empNo)}/${payMonth}`);
      return res.data?.data as EmployeeMonthView;
    } catch (error: any) {
      throw error?.response?.data?.message || "Failed to load the employee's month";
    }
  },
};
