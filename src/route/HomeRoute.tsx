import React from "react";
import { Navigate } from "react-router-dom";
import { Spin } from "antd";
import { useAuth } from "./AppContext";
import { usePermissions } from "../hooks/usePermission";
import { canOpenPage } from "../constants/pageAccess";
import { isSupport } from "../utils/account";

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
export const pickHomeRoute = (permissions: string[] | null | undefined, support = false): string | null => {
  const perms = Array.isArray(permissions) ? permissions : [];
  const has = (p: string) => perms.includes(p);

  // First page, in this order, that the session's view permissions allow. Reading the same registry
  // as the routes and the menu guarantees the landing page is never one the guard would bounce.
  const candidates: Array<[string, string]> = [
    ["dashboard/:sectionKey", "/"],
    ["attendance/register", "/attendance/register"],
    ["attendance", "/attendance"],
    ["attendance/work-management", "/attendance/work-management"],
    ["employee/worker-promotion", "/employee/worker-promotion"],
    ["employee", "/employee"],
    ["leave/apply", "/leave/apply"],
    ["leave/calendar", "/leave/calendar"],
    ["permission", "/permission"],
    ["salary/payslips", "/salary/payslips"],
    ["shift/roster", "/shift/roster"],
    ["payrollsettings", "/payrollsettings"],
    ["superadmin/role-permissions-again", "/superadmin/role-permissions-again"],
    ["employee/log-performance", "/employee/log-performance"],
  ];
  for (const [page, route] of candidates) {
    if (canOpenPage(page, has, support)) return route;
  }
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
  const { isAuthenticated, permissions, isLoadingPermissions, user } = useAuth();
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

  const target = pickHomeRoute(permissions, isSupport(user));
  return <Navigate to={target ?? "/unauthorized"} replace />;
};
