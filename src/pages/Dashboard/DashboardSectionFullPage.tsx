import React from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Breadcrumb, Button, ConfigProvider } from "antd";
import { ArrowLeftOutlined, HomeOutlined } from "@ant-design/icons";
import DashboardAnalyticsSection from "./components/DashboardAnalyticsSection";
import DivisionWorkAnalyticsSection from "./components/DivisionWorkAnalyticsSection";
import ShiftManpowerSection from "./components/ShiftManpowerSection";
import RecruitmentAlertSection from "./components/RecruitmentAlertSection";
import TurnoverComparisonSection from "./components/TurnoverComparisonSection";
import { usePageTitle } from "../../hooks/usePageTitle";
import "./Dashboard.css";

const SECTION_CONFIGS: Record<
  string,
  { title: string; component: React.ReactNode }
> = {
  "workforce-analytics": {
    title: "Workforce & Attendance Analytics",
    component: <DashboardAnalyticsSection isCompact={false} />,
  },
  "department-work-performance": {
    title: "Department-Wise Work Performance & Grade Analytics",
    component: <DivisionWorkAnalyticsSection enabled={true} limit={undefined} />,
  },
  "shift-manpower-engaged": {
    title: "Shift Manpower Engaged",
    component: <ShiftManpowerSection enabled={true} limit={undefined} />,
  },
  "recruitment-alerts": {
    title: "Manpower Recruitment Alert – Working Basis",
    component: <RecruitmentAlertSection enabled={true} limit={undefined} />,
  },
  "turnover-comparison": {
    title: "Manpower Turnover Comparison – Last 3 Months",
    component: <TurnoverComparisonSection enabled={true} limit={undefined} />,
  },
};

const DashboardSectionFullPage: React.FC = () => {
  const { sectionKey: paramKey } = useParams<{ sectionKey: string }>();
  const location = useLocation();
  const pathSlug = location.pathname.split("/").filter(Boolean).pop();
  const sectionKey = paramKey || pathSlug || "";
  const navigate = useNavigate();

  const currentSection = SECTION_CONFIGS[sectionKey];
  usePageTitle(currentSection ? currentSection.title : "Dashboard Details");

  return (
    <ConfigProvider
      theme={{
        token: {
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          colorText: "#1e293b",
          colorTextSecondary: "#64748b",
          fontSizeHeading2: 24,
        },
      }}
    >
      <div className="payroll-dashboard-container" style={{ padding: "24px 32px" }}>
        {/* Top Header Bar with Breadcrumb and Back Button */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 24,
            paddingBottom: 16,
            borderBottom: "1px solid #f0f0f0",
          }}
        >
          <div>
            <Breadcrumb
              items={[
                {
                  title: (
                    <span style={{ cursor: "pointer" }} onClick={() => navigate("/")}>
                      <HomeOutlined /> Dashboard
                    </span>
                  ),
                },
                {
                  title: currentSection?.title || "Full View",
                },
              ]}
            />
            <h1
              style={{
                margin: "8px 0 0 0",
                fontSize: 24,
                fontWeight: 600,
                color: "#1e293b",
              }}
            >
              {currentSection?.title || "Dashboard Section Full View"}
            </h1>
          </div>

          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate("/")}
            style={{
              borderRadius: 8,
              fontWeight: 500,
            }}
          >
            Back to Dashboard
          </Button>
        </div>

        {/* Section Content */}
        {currentSection ? (
          currentSection.component
        ) : (
          <div style={{ textAlign: "center", padding: 60 }}>
            <h3>Section not found</h3>
            <Button type="primary" onClick={() => navigate("/")} style={{ marginTop: 16 }}>
              Return to Dashboard
            </Button>
          </div>
        )}
      </div>
    </ConfigProvider>
  );
};

export default DashboardSectionFullPage;
