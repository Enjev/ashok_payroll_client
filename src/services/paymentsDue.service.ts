import { api } from "./api.client";

export interface TrackSummary {
  track: "SALARY" | "BONUS" | "EL" | "SETTLEMENT" | string;
  count: number;
  amount: number;
  overdueCount: number;
  overdueAmount: number;
  oldestDaysOverdue: number;
}

export interface DueItem {
  track: string;
  empNo: string;
  empName: string;
  period: string;
  amount: number;
  dueDate?: string | null;
  daysOverdue: number;
}

/** Money owed but not yet paid, per payment track. Rejects with the server's message string. */
export const paymentsDueService = {
  summary: async (): Promise<TrackSummary[]> => {
    try {
      const res = await api.get("salary/payments-due/summary");
      return res.data?.data || [];
    } catch (error: any) {
      throw error?.response?.data?.message || "Failed to load payments due";
    }
  },
  items: async (track: string): Promise<DueItem[]> => {
    try {
      const res = await api.get("salary/payments-due", { params: { track } });
      return res.data?.data || [];
    } catch (error: any) {
      throw error?.response?.data?.message || "Failed to load payments due";
    }
  },
};
