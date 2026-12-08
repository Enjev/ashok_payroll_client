/**
 * What kind of login this is. Support logins belong to the vendor's team: they have no employee
 * record, so there is no profile, payslip or leave of their own.
 */
export interface Account {
  empNo?: string;
  username?: string;
  userType?: "EMPLOYEE" | "SUPPORT";
  supportLevel?: "FULL" | "RESTRICTED";
  fullName?: string;
  roles?: string[];
  forcePwChange?: boolean;
}

export const isSupport = (user?: Account | null): boolean => user?.userType === "SUPPORT";

export const isFullSupport = (user?: Account | null): boolean => isSupport(user) && user?.supportLevel === "FULL";

/** Change history is for the company's main admin and full support, as on the server. */
export const canViewChangeHistory = (user?: Account | null): boolean =>
  isFullSupport(user) || !!user?.roles?.includes("SUPER_ADMIN");

/** A support person on a temporary password sets their own before doing anything else. */
export const mustChangePassword = (user?: Account | null): boolean => isSupport(user) && !!user?.forcePwChange;

/** The parts of the login response that decide the above, to keep with the signed-in user. */
export const accountFields = (userInfo: any): Account => ({
  username: userInfo?.username,
  userType: userInfo?.userType,
  supportLevel: userInfo?.supportLevel,
  fullName: userInfo?.fullName,
  roles: userInfo?.roles,
  forcePwChange: userInfo?.forcePwChange,
});
