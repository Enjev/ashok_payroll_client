import React from "react";
import { Navigate } from "react-router-dom";
import { Spin } from "antd";
import { useAuth } from "./AppContext";
import { usePermissions } from "../hooks/usePermission";

/**
 * The first route a session may land on, picked from its permissions in the same
 * priority order the login screen uses (dashboard, attendance, work management,
 * worker promotion, ...). Returns null when the session holds none of these, and
 * the caller decides the fallback.
 *
 * "/" used to be a hard DASHBOARD:VIEW_ALL gate: any role without dashboard
 * permission was bounced to /unauthorized even though it had pages it could
 * open. Both the root route and the post-login redirect ask this helper instead,
 * so a session always ends up on a page its permissions actually allow.
 */
export const pickHomeRoute = (permissions: string[] | null | undefined): string | null => {
  const perms = Array.isArray(permissions) ? permissions : [];
  const has = (p: string) => perms.includes(p);
  const hasAny = (list: string[]) => list.some(has);
  const hasPrefix = (prefix: string) => perms.some((p) => p.startsWith(prefix));

  if (has("DASHBOARD:VIEW_ALL")) return "/";
  if (hasAny(["ATTENDANCE:ADMIN", "ATTENDANCE:VIEW_ALL", "ATTENDANCE_REGISTER:VIEW_ALL"]))
    return "/attendance/register";
  if (has("ATTENDANCE:VIEW_OWN")) return "/attendance";
  if (hasPrefix("WORK_MANAGEMENT:")) return "/attendance/work-management";
  if (
    hasAny([
      "WORKER_PROMOTION:VIEW",
      "WORKER_PROMOTION:VIEW_ALL",
      "WORKER_PROMOTION:APPROVE",
      "WORKER_PROMOTION:REVIEW",
      "WORKER_PROMOTION:CREATE",
      "WEBSITE_SETTINGS:VIEW_ALL",
    ])
  )
    return "/employee/worker-promotion";
  if (
    hasAny([
      "EMPLOYEE:VIEW_ALL",
      "EMPLOYEE:VIEW_BRANCHWISE",
      "EMPLOYEE:VIEW_DIVISIONWISE",
      "EMPLOYEE:VIEW_DEPARTMENTWISE",
      "EMPLOYEE:VIEW_OWN",
    ])
  )
    return "/employee";
  if (hasAny(["SHIFT_ROSTER:VIEW_ALL", "SHIFT:VIEW_ALL"])) return "/shift/roster";
  if (has("PAYROLL_SETTINGS:VIEW_ALL")) return "/payrollsettings";
  if (has("WEBSITE_SETTINGS:VIEW_ALL")) return "/superadmin/role-permissions-again";
  if (hasAny(["PERFORMANCE_LOG:CREATE", "WORKER:APPLY"])) return "/employee/log-performance";
  return null;
};

interface HomeRouteProps {
  /** The dashboard tree, rendered in place for sessions that may see it. */
  children: React.ReactNode;
}

/**
 * Root route element: renders the dashboard for sessions holding
 * DASHBOARD:VIEW_ALL and redirects everyone else to their first accessible page
 * instead of /unauthorized. Unauthenticated sessions go to /login.
 */
export const HomeRoute: React.FC<HomeRouteProps> = ({ children }) => {
  const { isAuthenticated, permissions, isLoadingPermissions } = useAuth();
  const { hasPermission } = usePermissions();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (isLoadingPermissions) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
        <Spin size="large" />
      </div>
    );
  }

  if (hasPermission("DASHBOARD:VIEW_ALL")) {
    return <>{children}</>;
  }

  const target = pickHomeRoute(permissions);
  return <Navigate to={target ?? "/unauthorized"} replace />;
};
