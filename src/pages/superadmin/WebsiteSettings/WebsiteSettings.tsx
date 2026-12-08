import React from "react";
import { useNavigate } from "react-router-dom";
import { Row, Col, Card, Typography, Breadcrumb, Flex, Grid } from "antd";
import {
  IdcardOutlined,
  ApartmentOutlined,
  SafetyCertificateOutlined,
  KeyOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  FieldTimeOutlined,
  HistoryOutlined,
  TeamOutlined,
  UnlockOutlined,
} from "@ant-design/icons";
import { useAuth } from "../../../route/AppContext";
import { canViewChangeHistory, isFullSupport } from "../../../utils/account";
import { PAGE_ACCESS, satisfiesAccess } from "../../../constants/pageAccess";
import { usePermissions } from "../../../hooks/usePermission";
import "./WebsiteSettings.css";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const modules = [
  {
    name: "Roles",
    title: "Roles",
    path: "/superadmin/roles",
    color: "#1890ff",
    bgColor: "#e6f7ff", // Using Antd light blue matching Reports
    icon: <IdcardOutlined />,
    description: "Manage user roles and permissions",
  },
  {
    name: "Entities & Operations",
    title: "Entities & Operations",
    path: "/superadmin/entity-operation-setup",
    color: "#fa8c16",
    bgColor: "#fff7e6",
    icon: <ApartmentOutlined />,
    description: "Define entities, operations, and map them",
  },
  {
    name: "Role Permissions",
    title: "Role Permissions",
    path: "/superadmin/role-permissions-again",
    color: "#13c2c2",
    bgColor: "#e6fffb",
    icon: <KeyOutlined />,
    description: "Set permissions for each role",
  },
  {
    name: "Access Roles",
    title: "Access Roles",
    path: "/superadmin/access-roles",
    color: "#722ed1",
    bgColor: "#f9f0ff",
    icon: <SafetyCertificateOutlined />,
    description: "Manage access roles and the role each one uses",
  },
  {
    name: "Cron Jobs",
    title: "Cron Job Runner",
    path: "/superadmin/cron-jobs",
    color: "#eb2f96",
    bgColor: "#fff0f6",
    icon: <FieldTimeOutlined />,
    description: "Execute, monitor & view health of background cron jobs",
  },
];

const changeHistory = {
  name: "Change History",
  title: "Change History",
  path: "/superadmin/change-history",
  color: "#2f54eb",
  bgColor: "#f0f5ff",
  icon: <HistoryOutlined />,
  description: "See who changed what, and every sign-in",
};

const lockedSignIns = {
  name: "Locked Sign-ins",
  title: "Locked Sign-ins",
  path: "/superadmin/locked-sign-ins",
  color: "#d48806",
  bgColor: "#fffbe6",
  icon: <UnlockOutlined />,
  description: "Unlock people blocked after wrong one-time codes",
};

const supportAccounts = {
  name: "Support Accounts",
  title: "Support Accounts",
  path: "/superadmin/support-accounts",
  color: "#531dab",
  bgColor: "#f9f0ff",
  icon: <TeamOutlined />,
  description: "Add, change and switch off support logins",
};

const WebsiteSettings: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();
  const { user } = useAuth();
  const cards = [
    ...modules,
    ...(canViewChangeHistory(user) ? [changeHistory] : []),
    ...(satisfiesAccess(PAGE_ACCESS["superadmin/locked-sign-ins"], hasPermission) ? [lockedSignIns] : []),
    ...(isFullSupport(user) ? [supportAccounts] : []),
  ];

  if (!hasPermission('WEBSITE_SETTINGS:VIEW_ALL')) {
    return (
      <div style={{ textAlign: 'center', marginTop: '50px' }}>
        <Title level={3}>Access Denied</Title>
        <Text>You do not have permission to view this page.</Text>
      </div>
    );
  }

  return (
    <div className="website-settings-container">
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="flex-start" align="center">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
              </Flex>
              <div>
                <Title level={3} style={{ margin: 0 }}>Web Settings</Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Web Settings" },
                  ]}
                />
              </div>
            </Flex>
          ) : (
            <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} style={{ margin: 0 }}>Web Settings</Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Web Settings" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Row gutter={[24, 24]}>
        {cards.map((mod, index) => (
          <Col xs={24} sm={12} lg={8} xl={6} key={index}>
            <Card
              className="website-settings-card"
              onClick={() => navigate(mod.path)}
              styles={{ body: { padding: 24 } }}
            >
              <div
                className="website-settings-icon-container"
                style={{ backgroundColor: mod.bgColor, color: mod.color }}
              >
                {mod.icon}
              </div>
              <Title level={4} style={{ marginBottom: 8 }}>{mod.title}</Title>
              <Text type="secondary">{mod.description}</Text>
            </Card>
          </Col>
        ))}
      </Row>
    </div>
  );
};

export default WebsiteSettings;
