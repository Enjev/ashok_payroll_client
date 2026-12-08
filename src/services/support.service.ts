import { api } from "./api.client";

/** Support accounts, locked sign-ins and change history. Errors are shown by the API client. */

export type SupportLevel = "FULL" | "RESTRICTED";

export interface SupportAccount {
  userId: number;
  username: string;
  fullName: string;
  email: string;
  supportLevel: SupportLevel;
  isActive: boolean;
  lastLoginAt?: string | null;
  forcePwChange?: boolean;
  otpLockoutUntil?: string | null;
}

export interface UserAccount {
  userId: number;
  username: string;
  empNo?: string | null;
  fullName?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  otpLockoutUntil?: string | null;
}

export interface ChangeEntry {
  id: number;
  occurredAt: string;
  action: string;
  tableName?: string | null;
  recordKey?: string | null;
  oldValues?: string | null;
  newValues?: string | null;
  username: string;
  userType?: string | null;
  ipAddress?: string | null;
  requestPath?: string | null;
}

export interface ChangeFilter {
  from?: string;
  to?: string;
  username?: string;
  userType?: string;
  action?: string;
  table?: string;
  recordKey?: string;
  page: number;
  size: number;
}

const data = (response: any) => response.data?.data;

export const supportAccountService = {
  list: async (): Promise<SupportAccount[]> => data(await api.get("support/accounts")) ?? [],
  create: async (body: { username: string; fullName: string; email: string; supportLevel: SupportLevel; password: string }) =>
    data(await api.post("support/accounts", body)),
  update: async (userId: number, body: Partial<Pick<SupportAccount, "fullName" | "email" | "supportLevel" | "isActive">>) =>
    data(await api.put(`support/accounts/${userId}`, body)),
  resetPassword: async (userId: number, newPassword: string) =>
    data(await api.post(`support/accounts/${userId}/password`, { newPassword })),
};

export const signInService = {
  users: async (): Promise<UserAccount[]> => data(await api.get("users")) ?? [],
  unlock: async (userId: number) => data(await api.post(`users/${userId}/unlock-otp`)),
};

export const changeHistoryService = {
  search: async (filter: ChangeFilter): Promise<{ content: ChangeEntry[]; total: number }> =>
    data(await api.get("change-log", { params: filter })) ?? { content: [], total: 0 },
  tables: async (): Promise<string[]> => data(await api.get("change-log/tables")) ?? [],
};
