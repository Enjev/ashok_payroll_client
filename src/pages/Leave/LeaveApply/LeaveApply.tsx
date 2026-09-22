import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { HomeOutlined, TableOutlined, AppstoreOutlined, ArrowLeftOutlined } from "@ant-design/icons";
import { Breadcrumb, Col, Grid, Row, Tabs, Typography, Flex, Button, Space, Switch } from "antd";
import ApplyLeaveForm from "./ApplyLeaveForm";
import LeaveHistoryTable from "./LeaveHistory/LeaveHistoryTable";
import { usePermissions } from "../../../hooks/usePermission";
import "../../Shift/Shift.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const LeaveApplyPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewType, setViewType] = useState<"table" | "card">("table");

  const activeTab = searchParams.get("view") || "apply";

  const handleTabChange = (key: string) => {
    setSearchParams({ view: key });
  };

  const tabItems = [
    {
      key: "apply",
      label: "Apply Leave",
      children: <ApplyLeaveForm />,
    },
    {
      key: "history",
      label: "My History",
      children: <LeaveHistoryTable viewType={viewType} setViewType={setViewType} />,
    },
  ];

  return (
    <div
      className={`leave-apply-page ${isMobile ? "shift-page-container-mobile" : "shift-page-container"}`}
      style={{ padding: isMobile ? 16 : 24, background: "#ffffff", minHeight: "100vh", overflowX: "hidden" }}
    >
      {/* Header Section */}
      <Row gutter={[16, 16]} align="middle" className="shift-header-row">
        <Col span={24}>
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
                                    Leave Management
                                  </Title>
                                  <Breadcrumb
                                    className="shift-breadcrumb-pointer"
                                    items={[
                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                      { title: "Leave Management" },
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
                    Leave Management
                  </Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Leave Management" },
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
      <div style={{ background: "white" }}>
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
    </div>
  );
};

export default LeaveApplyPage;
