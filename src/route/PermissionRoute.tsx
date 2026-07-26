import React from 'react';
import { Navigate } from 'react-router-dom';
import { usePermissions } from '../hooks/usePermission';
import { Spin, Alert } from 'antd';
import { useAuth } from '../route/AppContext';
import config from '../config.json';
import './PermissionRoute.css';

interface PermissionRouteProps {
  children: React.ReactNode;
  permission?: string;
  permissionsAny?: string[];
  redirectTo?: string;
  showError?: boolean;
}

export const PermissionRoute: React.FC<PermissionRouteProps> = ({
  children,
  permission,
  permissionsAny,
  redirectTo = '/unauthorized',
  showError = false
}) => {
  const { hasPermission, isLoading, error } = usePermissions();
  const { isAuthenticated } = useAuth();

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

  const hasAccess = permissionsAny && permissionsAny.length > 0
    ? permissionsAny.some((perm) => hasPermission(perm))
    : (permission ? hasPermission(permission) : false);

  if (!hasAccess) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
