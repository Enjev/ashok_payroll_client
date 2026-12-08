import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AppContext";
import { Spin } from "antd";
import { mustChangePassword } from "../utils/account";

const ProtectedRoute: React.FC = () => {
    const { isAuthenticated, isLoadingPermissions, user } = useAuth();
    const { pathname } = useLocation();

    if (isLoadingPermissions) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <Spin size="large" />
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    // Changing the password signs out, and the next sign-in no longer carries the flag.
    if (mustChangePassword(user) && pathname !== "/change-password") {
        return <Navigate to="/change-password" replace />;
    }

    return <Outlet />;
};

export { ProtectedRoute };
