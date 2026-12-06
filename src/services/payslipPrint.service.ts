import { api } from "./api.client";

/** Bulk payslip printing: the month's payslips grouped, and one PDF of the lot. Calls reject with a readable message. */

export type PayslipGrouping = "DIVISION" | "SALARY_CATEGORY" | "ACCOMMODATION";

export interface PayslipPrintFilters {
  payMonth: string;
  groupBy: PayslipGrouping;
  branchId?: number;
  divisionId?: number;
  salaryCategoryId?: number;
  accommodationId?: number;
  search?: string;
}

export interface PayslipPrintRow {
  payslipId: number;
  empNo: string;
  empName: string;
  designation: string;
  division: string;
  salaryCategory: string;
  accommodation: string;
  paidDays: number | null;
  gross: number | null;
  deductions: number | null;
  net: number | null;
}

export interface PayslipPrintGroup {
  name: string;
  count: number;
  netTotal: number;
  rows: PayslipPrintRow[];
}

export interface PayslipPrintPlan {
  payMonth: string;
  payMonthLabel: string;
  grouping: PayslipGrouping;
  groupingLabel: string;
  total: number;
  /** Payslips of the month that are not published, so are left out of the print. */
  excluded: number;
  groups: PayslipPrintGroup[];
}

export interface PayslipPrintJob {
  jobId: number;
  status: "RUNNING" | "COMPLETED" | "FAILED";
  total: number;
  ok: number;
  failed: number;
  /** Which payslips could not be produced; empty when none failed. */
  remarks?: string | null;
  ready: boolean;
}

/** A failed download arrives as a blob too, so the server's message has to be read out of it. */
const messageFrom = async (error: any, fallback: string): Promise<string> => {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text())?.message || fallback;
    } catch {
      return fallback;
    }
  }
  return data?.message || fallback;
};

export const payslipPrintService = {
  preview: async (filters: PayslipPrintFilters): Promise<PayslipPrintPlan> => {
    try {
      const response = await api.get("salary/payslip-print/preview", { params: filters });
      return response.data?.data ?? response.data;
    } catch (error: any) {
      throw await messageFrom(error, "Failed to load the payslips");
    }
  },

  /** Queues the PDF. `groups` limits it to those groups; leave it out for every group. */
  start: async (filters: PayslipPrintFilters, groups?: string[]): Promise<PayslipPrintJob> => {
    try {
      const response = await api.post("salary/payslip-print/export", { ...filters, groups });
      return response.data?.data ?? response.data;
    } catch (error: any) {
      throw await messageFrom(error, "Failed to start the payslip PDF");
    }
  },

  status: async (jobId: number): Promise<PayslipPrintJob> => {
    try {
      const response = await api.get(`salary/payslip-print/export/${jobId}`);
      return response.data?.data ?? response.data;
    } catch (error: any) {
      throw await messageFrom(error, "Failed to check the payslip PDF");
    }
  },

  /** The full response, so the server's file name is used for the download. */
  download: async (jobId: number) => {
    try {
      return await api.get(`salary/payslip-print/export/${jobId}/download`, {
        responseType: "blob",
        headers: { Accept: "application/pdf" },
      });
    } catch (error: any) {
      throw await messageFrom(error, "Failed to download the payslip PDF");
    }
  },
};
