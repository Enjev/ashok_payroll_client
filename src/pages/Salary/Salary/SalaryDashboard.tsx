import React from "react";
import { Breadcrumb, Card, Col, Row, Typography, Grid, Flex } from "antd";
import { BankOutlined, CalculatorOutlined, DollarOutlined, FileTextOutlined, HomeOutlined, ControlOutlined, CheckSquareOutlined, UnorderedListOutlined, BarChartOutlined, ArrowLeftOutlined, GiftOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { usePermissions } from "../../../hooks/usePermission";
import { accessForPath, satisfiesAccess } from "../../../constants/pageAccess";
import { usePayrollProcessConfig } from "../../../hooks/usePayrollProcessConfig";
import "./SalaryDashboard.css";

const { Title, Text } = Typography;

const SalaryDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  // A tile shows only when the page behind it would open (same registry as the route guard).
  const can = (path: string) => satisfiesAccess(accessForPath(path), hasPermission);
  // Same rule as the side menu for the old Run Payroll page; Payroll Process replaces it.
  const processConfig = usePayrollProcessConfig();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const cards = [
    {
      key: "bonus",
      title: "Bonus",
      description: "Employee bonus calculation, 12-month earnings, and payout tracking.",
      path: "/salary/bonus",
      icon: <GiftOutlined />,
      color: "#fa541c",
      bgColor: "#fff2e8",
      allow: can("/salary/bonus"),
    },
    {
      key: "allowance-deduction",
      title: "Allowance & Deductions",
      description: "Manage allowances and deductions assignments for employees.",
      path: "/salary/allowance-deduction",
      icon: <DollarOutlined />,
      color: "#722ed1",
      bgColor: "#f9f0ff",
      allow: can("/salary/allowance-deduction"),
    },
    {
      key: "assignment",
      title: "Salary Assignments",
      description: "Create contract salary, revisions, and one-off adjustments.",
      path: "/salary/assignment",
      icon: <CalculatorOutlined />,
      color: "#1890ff",
      bgColor: "#e6f7ff",
      allow: can("/salary/assignment"),
    },
    {
      key: "calculation",
      title: "Salary Calculation",
      description: "Run monthly payroll and calculate gross/net payouts.",
      path: "/salary/calculation",
      icon: <ControlOutlined />,
      color: "#eb2f96",
      bgColor: "#fff0f6",
      allow: !!processConfig?.legacyPagesVisible && can("/salary/calculation"),
    },
    {
      key: "process",
      title: "Payroll Process",
      description: "Run monthly payroll step by step, batch by batch.",
      path: "/salary/process",
      icon: <ControlOutlined />,
      color: "#eb2f96",
      bgColor: "#fff0f6",
      allow: !!processConfig && !processConfig.legacyPagesVisible && can("/salary/process"),
    },
    {
      key: "payslips",
      title: "Payslips",
      description: "View payslip history and YTD summary by financial year.",
      path: "/salary/payslips",
      icon: <FileTextOutlined />,
      color: "#52c41a",
      bgColor: "#f6ffed",
      allow: can("/salary/payslips"),
    },
    {
      key: "abstract",
      title: "Salary Abstract",
      description: "View monthly wage bill summaries grouped by division, designation, or category.",
      path: "/salary/abstract",
      icon: <BarChartOutlined />,
      color: "#2f54eb",
      bgColor: "#f0f5ff",
      allow: can("/salary/abstract"),
    },
    {
      key: "loans",
      title: "Loans & Advances",
      description: "Manage employee loans and view auto-generated EMI schedules.",
      path: "/salary/loans",
      icon: <BankOutlined />,
      color: "#fa8c16",
      bgColor: "#fff7e6",
      allow: can("/salary/loans"),
    },
    {
      key: "it-approvals",
      title: "IT & POI Approvals",
      description: "Manage and approve employee Income Tax declarations.",
      path: "/salary/it-declaration-approvals",
      icon: <CheckSquareOutlined />,
      color: "#13c2c2",
      bgColor: "#e6fffb",
      allow: can("/salary/it-declaration-approvals"),
    },
  ].filter((item) => item.allow);

  return (
    <div className="salary-dashboard-container">
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 32 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={3} style={{ margin: 0 }}>Salary Overview</Title>
                  <Breadcrumb
                    style={{ marginTop: 8 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary" },
                    ]}
                  />
                </div>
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
                  <Title level={2} style={{ margin: 0 }}>Salary Overview</Title>
                  <Breadcrumb
                    style={{ marginTop: 8 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {cards.length > 0 ? (
        <Row gutter={[24, 24]}>
          {cards.map((card) => (
            <Col xs={24} sm={12} lg={8} xl={6} key={card.key}>
              <Card
                className="salary-card"
                onClick={() => navigate(card.path)}
                styles={{ body: { padding: 24 } }}
              >
                <div
                  className="salary-icon-container"
                  style={{ backgroundColor: card.bgColor, color: card.color }}
                >
                  {card.icon}
                </div>
                <Title level={4} style={{ marginBottom: 8 }}>{card.title}</Title>
                <Text type="secondary">{card.description}</Text>
              </Card>
            </Col>
          ))}
        </Row>
      ) : (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Text type="secondary">No Salary pages are available for your current permissions.</Text>
        </div>
      )}
    </div>
  );
};

export default SalaryDashboard;
