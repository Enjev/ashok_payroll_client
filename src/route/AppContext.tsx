import React, { createContext, ReactNode, useContext, useState, useCallback, useEffect } from "react";
import { permissionService } from "../services/permission.services";
import { userService, authService } from "../services/api.services";
import toastService from "../utils/toastService";
import config from "../config.json";
import { Account, isSupport } from "../utils/account";

// Define types for authentication state
interface User extends Account {
    org_id: number;
    user_id: number;
    first_name: string;
    last_name: string;
    middle_name?: string;
    email: string;
    employeePhotoId?: string;
}

interface AuthContextType {
    user: User | null;
    isAuthenticated: boolean;
    permissions: string[];
    isLoadingPermissions: boolean;
    permissionsError: string | null;
    login: (userData: User) => void;
    logout: () => Promise<void>;
    setPermissions: (permissions: string[]) => void;
    hasPermission: (permission: string) => boolean;
    hasAnyPermission: (permissions: string[]) => boolean;
    /**
     * Fetch the latest permissions for the current user from the backend
     * and update context + localStorage.
     */
    refreshPermissions: () => Promise<void>;
}

// Create Auth Context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Provider component
interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
    const [user, setUser] = useState<User | null>(() => {
        const storedUser = localStorage.getItem("user");
        return storedUser ? JSON.parse(storedUser) : null;
    });

    const [permissions, setPermissionsState] = useState<string[]>(() => {
        const storedPermissions = localStorage.getItem("permissions");
        return storedPermissions ? JSON.parse(storedPermissions) : [];
    });

    const [isLoadingPermissions, setIsLoadingPermissions] = useState<boolean>(() => {
        const storedUser = localStorage.getItem("user");
        return storedUser ? true : false;
    });
    const [permissionsError, setPermissionsError] = useState<string | null>(null);

    const login = (userData: User) => {
        setUser(userData);
        localStorage.setItem("user", JSON.stringify(userData));
    };

    const logout = async () => {
        try {
            await authService.logout();
        } catch (error) {
            console.error("Error during logout", error);
        }
        setUser(null);
        setPermissionsState([]);
        setPermissionsError(null);
        setIsLoadingPermissions(false);
        localStorage.removeItem("user");
        localStorage.removeItem("permissions");
        localStorage.removeItem("token");
    };
    const setPermissions = useCallback((newPermissions: string[]) => {
        setPermissionsState(newPermissions);
        localStorage.setItem("permissions", JSON.stringify(newPermissions));
    }, []);

    const hasPermission = useCallback((permission: string): boolean => {
        if (!config.permissionsRequired) return true; // Bypass check if config says so
        if (!permission || !Array.isArray(permissions)) return false;
        return permissions.includes(permission);
    }, [permissions]);

    const hasAnyPermission = useCallback((permissionList: string[]): boolean => {
        if (!config.permissionsRequired) return true; // Bypass check if config says so
        if (!Array.isArray(permissionList) || permissionList.length === 0) return false;
        return permissionList.some((permission) => hasPermission(permission));
    }, [hasPermission]);

    /**
     * Refresh permissions from backend for the current user.
     * This can be called manually (e.g. from a "Refresh permissions" action)
     * and is also used on login / app load to keep permissions in sync.
     */
    const refreshPermissions = useCallback(async (): Promise<void> => {
        if (!user) {
            setPermissionsState([]);
            localStorage.removeItem("permissions");
            setIsLoadingPermissions(false);
            setPermissionsError(null);
            return;
        }

        setIsLoadingPermissions(true);
        setPermissionsError(null);

        try {
            const latestPermissions = await permissionService.getUserPermissions(
                String(user.user_id)
            );
            setPermissions(latestPermissions);
            setPermissionsError(null);
        } catch (error: unknown) {
            const status = (error as any)?.response?.status;
            if (status === 401) {
                // The session died (token expired / invalidated) while refreshing.
                // Drop the stale auth state here as well: keeping `user` set left
                // isAuthenticated true with empty permissions, so route guards
                // raced the interceptor's /login redirect and sometimes landed on
                // /unauthorized instead of the login page.
                setUser(null);
                setPermissionsState([]);
                setPermissionsError(null);
                setIsLoadingPermissions(false);
                localStorage.removeItem("user");
                localStorage.removeItem("permissions");
                localStorage.removeItem("token");
                return;
            }
            const msg = error instanceof Error ? error.message : String(error);
            const errorMessage = (error as any)?.response?.data?.message || msg || "Failed to fetch permissions";
            setPermissionsError(errorMessage);
            // Keep existing permissions on error (don't clear them) and tell the
            // user, without blocking, that the list may be out of date.
            toastService.warning("Could not refresh your permissions. Showing the last known access.");
        } finally {
            setIsLoadingPermissions(false);
        }
    }, [user, setPermissions]);

    // Keep permissions in sync whenever a user is present (on login or reload)
    useEffect(() => {
        if (user) {
            // Fire and forget; errors are logged inside refreshPermissions
            void refreshPermissions();
        }
    }, [user, refreshPermissions]);

    // Global profile check - ensure empNo is stored in state and localStorage
    useEffect(() => {
        const ensureUserProfileInLocalStorage = async () => {
            if (user && !user.empNo && !isSupport(user)) {
                try {
                    let updatedUser = { ...user };
                    let changed = false;

                    // Fetch basic profile if empNo is missing
                    if (!user.empNo) {
                        const userProfile = await userService.getUserProfile();
                        if (userProfile?.empNo) {
                            updatedUser.empNo = userProfile.empNo;
                            changed = true;
                        }
                    }

                    if (changed) {
                        setUser(updatedUser);
                        localStorage.setItem("user", JSON.stringify(updatedUser));
                    }
                } catch (_error) {
                    // Silently fail - will be fetched on next login
                }
            }
        };

        ensureUserProfileInLocalStorage();
    }, [user]); // Re-run if user changes

    return (
        <AuthContext.Provider
            value={{
                user,
                isAuthenticated: user !== null,
                permissions,
                isLoadingPermissions,
                permissionsError,
                login,
                logout,
                setPermissions,
                hasPermission,
                hasAnyPermission,
                refreshPermissions
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

// Custom hook to use authentication context
export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
