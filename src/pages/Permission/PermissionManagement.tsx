import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeftOutlined, HomeOutlined, TableOutlined, AppstoreOutlined } from "@ant-design/icons";
import { Breadcrumb, Button, Card, Col, Grid, Row, Tabs, Typography, Flex, Space, Switch } from "antd";
import ApplyPermission from "./ApplyPermission/ApplyPermission";
import PermissionHistory from "./PermissionHistory/PermissionHistory";
import PermissionApprovals from "./PermissionApproval/PermissionApprovals";
import "./PermissionManagement.css";
import "../Shift/Shift.css";
import { usePermissions } from "../../hooks/usePermission";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const PermissionManagement: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewType, setViewType] = useState<"table" | "card">("table");

  const activeTab = searchParams.get("tab") || "apply";

  const handleTabChange = (key: string) => {
    setSearchParams({ tab: key });
  };

  const tabItems = [
    {
      key: "apply",
      label: "Apply Permission/On-Duty",
      children: <ApplyPermission />,
    },
    {
      key: "history",
      label: "My History",
      children: <PermissionHistory viewType={viewType} setViewType={setViewType} />,
    },
  ];

  return (
    <div
      className={`permission-management-container ${isMobile ? "shift-page-container-mobile" : "shift-page-container"}`}
      style={{ padding: isMobile ? 16 : 24, background: "#ffffff", minHeight: "100vh" }}
    >
      {/* Header */}
      <Row gutter={[16, 16]} align="middle" className="shift-header-row">
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
                  <div>
                                  <Title level={3} className="shift-title">
                                    Permission / On-Duty Management
                                  </Title>
                                  <Breadcrumb
                                    className="shift-breadcrumb-pointer"
                                    items={[
                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                      { title: "Permission Management" },
                                    ]}
                                  />
                                </div>
                </Flex>
                {activeTab === "history" && (
                                  <Space>
                                    <TableOutlined />
                                    <Switch
                                      checked={viewType === "table"}
                                      onChange={(checked) => setViewType(checked ? "table" : "card")}
                                      checkedChildren="Table"
                                      unCheckedChildren="Card"
                                    />
                                    <AppstoreOutlined />
                                  </Space>
                                )}
              </Flex>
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
                  <Title level={2} className="shift-title">
                    Permission / On-Duty Management
                  </Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Permission Management" },
                    ]}
                  />
                </div>
              </Flex>
              
              <Flex align="center" gap="middle">
                {activeTab === "history" && (
                  <Space>
                    <TableOutlined />
                    <Switch
                      checked={viewType === "table"}
                      onChange={(checked) => setViewType(checked ? "table" : "card")}
                      checkedChildren="Table"
                      unCheckedChildren="Card"
                    />
                    <AppstoreOutlined />
                  </Space>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        items={tabItems}
        type="line"
        size="large"
        tabBarStyle={{
          marginBottom: 0,
          paddingLeft: 24,
          background: "white",
          borderBottom: "1px solid #f0f0f0"
        }}
      />
    </div>
  );
};

export default PermissionManagement;
