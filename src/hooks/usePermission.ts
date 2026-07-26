import { useCallback, useMemo } from "react";
import { useAuth } from "../route/AppContext";

// =============================================================================
// PERMISSION TYPES
// =============================================================================

/**
 * Permission codes should be used directly as strings in components/pages.
 * Format: ENTITY:OPERATION (e.g., 'EMPLOYEE:VIEW_ALL')
 * Must match auth_permission.perm_code values in database EXACTLY
 * All permissions come from the backend.
 */
export type PermissionCode = string;

// Hook return interface
export interface UsePermissionsReturn {
  permissions: string[];
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasAllPermissions: (permissions: string[]) => boolean;
  checkUrlAccess: (module: string) => boolean;
  checkModuleAccess: (module: string, actions: string[]) => boolean;
  isLoading: boolean;
  error: string | null;
  refetchPermissions: () => Promise<void>;
  forceRefreshPermissions: () => Promise<void>;
  clearPermissions: () => void;
}

// Main permission hook
export const usePermissions = (): UsePermissionsReturn => {
  const {
    permissions,
    hasPermission: contextHasPermission,
    hasAnyPermission: contextHasAnyPermission,
    refreshPermissions,
    isLoadingPermissions,
    permissionsError,
  } = useAuth();

  // Use real loading/error state from AuthContext
  const isLoading = isLoadingPermissions;
  const error = permissionsError;

  /**
   * Check if user has a specific permission
   */
  const hasPermission = useCallback(
    (permission: string): boolean => {
      return contextHasPermission(permission);
    },
    [contextHasPermission]
  );

  /**
   * Check if user has any of the specified permissions
   */
  const hasAnyPermission = useCallback(
    (permissionList: string[]): boolean => {
      return contextHasAnyPermission(permissionList);
    },
    [contextHasAnyPermission]
  );

  /**
   * Check if user has all of the specified permissions
   */
  const hasAllPermissions = useCallback(
    (permissionList: string[]): boolean => {
      if (!Array.isArray(permissionList) || permissionList.length === 0)
        return false;
      return permissionList.every((permission) => hasPermission(permission));
    },
    [hasPermission]
  );

  /**
   * Check if user can access URLs for a specific entity (checks VIEW_ALL permission)
   */
  const checkUrlAccess = useCallback(
    (entity: string): boolean => {
      if (!entity) return false;
      return hasPermission(`${entity}:VIEW_ALL`);
    },
    [hasPermission]
  );

  /**
   * Check if user has access to an entity with specific operations
   */
  const checkModuleAccess = useCallback(
    (entity: string, operations: string[]): boolean => {
      if (!entity || !Array.isArray(operations)) return false;
      const entityPermissions = operations.map((operation) => `${entity}:${operation}`);
      return hasAnyPermission(entityPermissions);
    },
    [hasAnyPermission]
  );

  /**
   * Manually refetch permissions from API (delegates to AuthContext)
   * This is kept for backward compatibility but should rarely be needed
   */
  const refetchPermissions = useCallback(async () => {
    // Ask AuthContext to re-sync permissions from backend for current user
    await refreshPermissions();
  }, [refreshPermissions]);

  /**
   * Force refresh permissions from API (delegates to AuthContext)
   */
  const forceRefreshPermissions = useCallback(async () => {
    // For now, force-refresh is same as refetch (always hits backend via AuthContext)
    await refreshPermissions();
  }, [refreshPermissions]);

  /**
   * Clear all permissions (delegates to AuthContext logout)
   */
  const clearPermissions = useCallback(() => {
    // Permissions are cleared via AuthContext logout
    // clearPermissions is deprecated - use logout from AuthContext
  }, []);

  // Memoized return value to prevent unnecessary re-renders
  const returnValue = useMemo(
    () => ({
      permissions,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      checkUrlAccess,
      checkModuleAccess,
      isLoading,
      error,
      refetchPermissions,
      forceRefreshPermissions,
      clearPermissions,
    }),
    [
      permissions,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      checkUrlAccess,
      checkModuleAccess,
      isLoading,
      error,
      refetchPermissions,
      forceRefreshPermissions,
      clearPermissions,
    ]
  );

  return returnValue;
};

// Utility functions for permission checking
export const PermissionUtils = {
  /**
   * Create permission string from entity and operation
   */
  createPermission: (entity: string, operation: string): string => {
    return `${entity}:${operation}`;
  },

  /**
   * Parse permission string into entity and operation
   */
  parsePermission: (
    permission: string
  ): { entity: string; operation: string } | null => {
    const parts = permission.split(":");
    if (parts.length !== 2) return null;
    return { entity: parts[0], operation: parts[1] };
  },

  /**
   * Get all permissions for an entity
   */
  getEntityPermissions: (entity: string, operations: string[]): string[] => {
    return operations.map((operation) => `${entity}:${operation}`);
  },

  /**
   * Check if permission string is valid
   */
  isValidPermission: (permission: string): boolean => {
    const parts = permission.split(":");
    return parts.length === 2 && parts[0].length > 0 && parts[1].length > 0;
  },
};