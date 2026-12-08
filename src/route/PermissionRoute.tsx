import React from 'react';
import { Navigate } from 'react-router-dom';
import { usePermissions } from '../hooks/usePermission';
import { Spin, Alert } from 'antd';
import { useAuth } from '../route/AppContext';
import { canOpenPage } from '../constants/pageAccess';
import { isSupport } from '../utils/account';
import './PermissionRoute.css';

interface PermissionRouteProps {
  children: React.ReactNode;
  /** Route path as registered in PAGE_ACCESS (constants/pageAccess.ts). Preferred over the props below. */
  page?: string;
  permission?: string;
  permissionsAny?: string[];
  redirectTo?: string;
  showError?: boolean;
}

export const PermissionRoute: React.FC<PermissionRouteProps> = ({
  children,
  page,
  permission,
  permissionsAny,
  redirectTo = '/unauthorized',
  showError = false
}) => {
  const { hasPermission, isLoading, error } = usePermissions();
  const { isAuthenticated, user } = useAuth();

  if (isLoading) {
    return (
      <div className="permission-route-loading">
        <Spin size="large" />
      </div>
    );
  }

  if (error && showError) {
    return (
      <Alert
        message="Permission System Error"
        description={error}
        type="error"
        showIcon
        className="permission-route-error"
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  let hasAccess: boolean;
  if (page !== undefined) {
    hasAccess = canOpenPage(page, hasPermission, isSupport(user));
  } else if (permissionsAny && permissionsAny.length > 0) {
    hasAccess = permissionsAny.some((perm) => hasPermission(perm));
  } else {
    hasAccess = permission ? hasPermission(permission) : false;
  }

  if (!hasAccess) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
