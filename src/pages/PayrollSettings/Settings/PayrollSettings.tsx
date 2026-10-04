import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Typography, Breadcrumb, Flex } from "antd";
import { AppstoreOutlined, DollarOutlined, StarOutlined, BankOutlined, ArrowLeftOutlined, HomeOutlined, MobileOutlined, SafetyOutlined } from "@ant-design/icons";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { usePermissions } from "../../../hooks/usePermission";
import "./PayrollSettings.css";

const { Title } = Typography;

const categories = [
  {
    title: "General",
    icon: <AppstoreOutlined />,
    color: "#1890ff", // Blue
    links: [
      { name: "Department", path: "/payrollsettings/department" },
      { name: "Designation", path: "/payrollsettings/designation" },
      { name: "Divisions", path: "/payrollsettings/division" },
      { name: "Accommodation", path: "/payrollsettings/accommodation" },
      { name: "Banks", path: "/payrollsettings/banklisting" },
      { name: "Blood Group", path: "/payrollsettings/bloodgroup" },
      { name: "KYC Type", path: "/payrollsettings/kyc-category" },
      { name: "Previous Employers", path: "/payrollsettings/previous-employers" },
      { name: "Universities", path: "/payrollsettings/universities" },
      { name: "Location", path: "/payrollsettings/location/countries" },
      { name: "Nationality", path: "/payrollsettings/nationality" },
      { name: "Religion", path: "/payrollsettings/religion" },
      { name: "Recommendation", path: "/payrollsettings/recommendation" },
      { name: "Language", path: "/payrollsettings/language" },
      { name: "Skills", path: "/payrollsettings/skills" },
    ],
  },
  {
    title: "Salary",
    icon: <DollarOutlined />,
    color: "#52c41a", // Green
    links: [
      { name: "Variable", path: "/payrollsettings/variable" },
      { name: "Salary Category", path: "/payrollsettings/salarycategory" },
      { name: "Benefits Norms", path: "/payrollsettings/benefits-norms" },
      { name: "Rate Multiplier", path: "/payrollsettings/rate-multiplier" },
      { name: "Attendance Reward", path: "/payrollsettings/attendance-reward" },
      { name: "Food Deduction", path: "/payrollsettings/food-deduction" },
      { name: "Travel Deduction", path: "/payrollsettings/travel-deduction" },
      { name: "Bonus", path: "/payrollsettings/bonus-master" },
      { name: "Calculation Setting", path: "/salary/calculation-settings" },
    ],
  },
  {
    title: "Grade Master",
    icon: <StarOutlined />,
    color: "#fa8c16", // Orange
    links: [
      { name: "Machine", path: "/payrollsettings/machine" },
      { name: "Task", path: "/payrollsettings/task", permission: "TASK_MASTER:VIEW_ALL" },
      { name: "Work Capacity", path: "/payrollsettings/work-capacity" },
      { name: "Job Description", path: "/payrollsettings/job-detail" },
      { name: "Required Man Power", path: "/payrollsettings/required-man-power" },
      { name: "Work Grade", path: "/payrollsettings/work-grade" },
    ],
  },
  {
    title: "Organization",
    icon: <BankOutlined />,
    color: "#722ed1", // Purple
    links: [
      { name: "Company", path: "/payrollsettings/company" },
      { name: "Branch", path: "/payrollsettings/branch" },
    ],
  },
  {
    title: "Attendance",
    icon: <MobileOutlined />,
    color: "#eb2f96", // Pink
    links: [
      { name: "Device Management", path: "/payrollsettings/devices" },
    ],
  },
  {
    title: "Configuration Settings",
    icon: <SafetyOutlined />,
    color: "#13c2c2", // Cyan
    links: [
      { name: "Permission Settings", path: "/permission/settings" },
      { name: "Leave Settings", path: "/leave/settings" },
    ],
  },
];

const PayrollSettings: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  usePageTitle("Master Setting");

  useEffect(() => {
    if (!hasPermission("PAYROLL_SETTINGS:VIEW_ALL")) {
      navigate("/");
    }
  }, [hasPermission, navigate]);

  return (
    <div className="setup-container">
      <Flex align="center" gap="large" style={{ marginBottom: 32 }}>
        <span
          onClick={() => navigate(-1)}
          style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
        >
          <ArrowLeftOutlined /> Back
        </span>
        <div>
          <Title level={2} style={{ margin: 0 }}>
            Master Setting
          </Title>
          <Breadcrumb
            style={{ marginTop: "4px" }}
            items={[
              { title: <HomeOutlined />, onClick: () => navigate("/") },
              { title: "Master Setting" },
            ]}
          />
        </div>
      </Flex>
      <div className="setup-grid">
        {categories.map((category) => (
          <div className="setup-card" key={category.title}>
            <div className="setup-card-header">
              <span className="setup-card-icon" style={{ color: category.color }}>{category.icon}</span>
              <h3 className="setup-card-title" style={{ color: category.color }}>{category.title}</h3>
            </div>
            <div className="setup-card-links">
              {category.links
                .filter((link: { permission?: string }) => !link.permission || hasPermission(link.permission))
                .map((link) => (
                <div
                  key={link.name}
                  className="setup-link-item"
                  onClick={() => navigate(link.path)}
                >
                  {link.name}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PayrollSettings;
