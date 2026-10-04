import { api } from "./api.client";

/**
 * Permission service — plain object export, no class wrapper.
 * All methods interact with backend REST permission endpoints.
 */
export const permissionService = {
  /**
   * Get all permissions for a user from API.
   * Returns dynamic permission array based on user's role and assignments.
   */
  getUserPermissions: async (userId: string): Promise<string[]> => {
    try {
      // Backend REST endpoint: GET /api/v1/users/{userId}/permissions
      const response = await api.get(`users/${userId}/permissions`);

      // ApiResponse: { status: "success", data: PermissionResponse[] }
      if (response.data?.status === "success" && Array.isArray(response.data.data)) {
        const permissions: any[] = response.data.data;
        return permissions.map((p) => p.permCode).filter(Boolean);
      }

      // A reply we cannot read is a failure, not "no permissions".
      throw new Error("Unexpected permissions response");
    } catch (error: unknown) {
      const status = (error as any)?.response?.status;
      if (status === 403) {
        // A real "no access" answer: the empty list is correct.
        return [];
      }
      // 401 (session ended, handled by the interceptor / AppContext), network errors
      // and 5xx: rethrow so callers keep the previously stored permissions instead
      // of overwriting them with [] and bouncing the user to /unauthorized.
      throw error;
    }
  },
};
