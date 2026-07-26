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

      return [];
    } catch (_error: unknown) {
      // Return empty array instead of throwing to prevent app crash on login
      return [];
    }
  },
};
