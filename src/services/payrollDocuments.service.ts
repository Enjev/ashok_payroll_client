import { api } from "./api.client";

/** Monthly bank, cash, ESI and PF documents. Calls reject with a readable message string. */

export type DocumentKey = "bank-neft" | "bank-transfer" | "cash-payment" | "esi-upload" | "pf-upload" | "pf-esi-abstract";

export interface DocumentFilters {
  payMonth: string;
  runId?: number;
  branchId?: number;
  includeDraft: boolean;
  standardDays: number;
  /** The company account salary is paid from; it decides what counts as Transfer. */
  companyBankAccountId?: number;
}

export type PaymentMode = "NEFT" | "TRANSFER" | "CASH";

export interface MarkPaidRequest {
  payMonth: string;
  runId?: number;
  branchId?: number;
  companyBankAccountId: number;
  paidDate: string;
  modes: PaymentMode[];
  expectedCount: number;
  expectedTotal: number;
}

export interface CompanyAccount {
  bankAccountId: number;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  purpose: string;
}

export interface PaidRow {
  empNo: string;
  empName: string;
  paymentMode: PaymentMode | "";
  amount: number;
  paidDate: string;
  status: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  companyBankName: string;
  companyAccountNumber: string;
  companyIfscCode: string;
}

export interface BankRow {
  serialNo: number;
  empNo: string;
  receiver: string;
  city: string;
  accountNumber: string;
  payment: number;
  ifscCode: string;
  bankName: string;
  mailId: string;
  draft: boolean;
  paid: boolean;
}

export interface CashRow {
  serialNo: number;
  empNo: string;
  empName: string;
  amount: number;
  reason: string;
  draft: boolean;
  paid: boolean;
}

export interface EsiRow {
  serialNo: number;
  empNo: string;
  esiNo: string;
  insuredPerson: string;
  paidDays: number;
  totalWages: number;
  reason: number;
  lastWorkingDay: string;
  draft: boolean;
}

export interface PfRow {
  empNo: string;
  uan: string;
  memberName: string;
  grossWages: number;
  epfWages: number;
  epsWages: number;
  employeeContribution: number;
  epsContribution: number;
  epfDifference: number;
  ncpDays: number;
  draft: boolean;
}

export interface DocumentIssue {
  type: string;
  empNo?: string | null;
  empName?: string | null;
  amount?: number | null;
  message: string;
}

export interface RunOption {
  runId: number;
  runType: string;
  status: string;
  attemptNo?: number | null;
  remarks?: string | null;
}

export interface PayrollDocuments {
  payMonth: string;
  payMonthLabel: string;
  companyName: string;
  transferIfscPrefix: string;
  standardWorkingDays: number;
  hasDraft: boolean;
  runs: RunOption[];
  companyAccounts: CompanyAccount[];
  companyBankAccountId?: number | null;
  paid: PaidRow[];
  neft: { rows: BankRow[]; total: number };
  transfer: { rows: BankRow[]; total: number };
  cash: { rows: CashRow[]; total: number };
  esiRows: EsiRow[];
  pfRows: PfRow[];
  pfAbstract: {
    pfGrossPay: number; persons: number; employeeContribution: number; pensionContribution: number;
    employerContribution: number; adminCharges: number; edliCharges: number; edliAdminCharges: number; total: number;
  };
  esiAbstract: {
    esiGrossPay: number; persons: number; employeeContribution: number; employerContribution: number; total: number;
  };
  issues: DocumentIssue[];
}

const ACCEPT = {
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;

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

export const payrollDocumentsService = {
  preview: async (filters: DocumentFilters): Promise<PayrollDocuments> => {
    try {
      const response = await api.get("reports/payroll-documents", { params: filters });
      return response.data?.data ?? response.data;
    } catch (error: any) {
      throw await messageFrom(error, "Failed to load the payroll documents");
    }
  },

  markPaid: async (request: MarkPaidRequest): Promise<number> => {
    try {
      const response = await api.post("reports/payroll-documents/mark-paid", request);
      return response.data?.data ?? response.data;
    } catch (error: any) {
      throw await messageFrom(error, "Failed to record the payments");
    }
  },

  download: async (document: DocumentKey, format: "pdf" | "xlsx", filters: DocumentFilters) => {
    try {
      return await api.get(`reports/payroll-documents/${document}/${format}`, {
        params: filters,
        responseType: "blob",
        headers: { Accept: ACCEPT[format] },
      });
    } catch (error: any) {
      throw await messageFrom(error, `Failed to download the ${format === "pdf" ? "PDF" : "Excel file"}`);
    }
  },
};
