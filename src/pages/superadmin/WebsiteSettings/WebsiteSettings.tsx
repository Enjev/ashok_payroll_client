import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./WebsiteSettings.css";

const modules = [
  {
    name: "Roles",
    path: "/superadmin/roles",
    //path:"/api/v1/getAllRoles",
    color: "#1976d2",
    description: "Manage user roles and permissions",
  },
  {
    name: "Entity",
    path: "/superadmin/entity",
    color: "#388e3c",
    description: "Define entities for your system",
  },
  {
    name: "Operation",
    path: "/superadmin/operation",
    color: "#f57c00",
    description: "Configure operations for entities",
  },
  {
    name: "Entity And Operation",
    path: "/superadmin/entity-and-operation",
    color: "#7b1fa2",
    description: "Map entities to operations",
  },
  {
    name: "Access Roles",
    path: "/superadmin/access-roles",
    color: "#c62828",
    description: "Set access roles for users",
  },
  
  {
    name: "Role Permissions",
    path: "/superadmin/role-permissions-again",
    color: "#6a1b9a",
    description: "Set permissions for each role",
  },
];

const WebsiteSettings: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="dashboard-container">
      <div className="dashboard-header-paper">
        <h1 className="dashboard-title">Website Settings</h1>
        <p className="dashboard-subtitle">
          Superadmin: Manage all website settings and permissions.
        </p>
      </div>
      <div className="website-settings-grid">
        {modules.map((mod) => (
          <div
            className="website-settings-module-card"
            key={mod.name}
            style={{ borderColor: mod.color }}
            onClick={() => navigate(mod.path)}
          >
            <div className="dashboard-module-content">
              <div
                className="dashboard-module-icon"
                style={{ color: mod.color, fontSize: 40 }}
              >
                {/* You can add icons here if desired */}
                <span style={{ fontWeight: 700, fontSize: 32 }}>
                  {mod.name[0]}
                </span>
              </div>
              <div className="dashboard-module-title">{mod.name}</div>
              <div className="dashboard-module-description">
                {mod.description}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WebsiteSettings;
