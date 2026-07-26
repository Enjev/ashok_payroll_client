import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AppContext";

const LoginGuard: React.FC = () => {
    const { isAuthenticated } = useAuth();

    return isAuthenticated ? <Navigate to="/" replace /> : <Outlet />;
};

export { LoginGuard };
