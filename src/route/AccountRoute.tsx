import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "./AppContext";
import { Account } from "../utils/account";

interface AccountRouteProps {
  children: React.ReactNode;
  /** For pages decided by what kind of login this is, which no role permission can grant. */
  allow: (user: Account | null) => boolean;
}

export const AccountRoute: React.FC<AccountRouteProps> = ({ children, allow }) => {
  const { user } = useAuth();
  return allow(user) ? <>{children}</> : <Navigate to="/unauthorized" replace />;
};
