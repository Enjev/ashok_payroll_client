import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AppContext";
import { Spin } from "antd";

const ProtectedRoute: React.FC = () => {
    const { isAuthenticated, isLoadingPermissions } = useAuth();

    if (isLoadingPermissions) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <Spin size="large" />
            </div>
        );
    }

    return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
};

export { ProtectedRoute };
