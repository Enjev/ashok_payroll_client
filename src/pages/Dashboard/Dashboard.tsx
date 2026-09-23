import React, { useEffect, useState } from "react";
import { Card, Row, Col, Typography, Table, List, Button, DatePicker, Spin, ConfigProvider, Breadcrumb } from "antd";
import { HomeOutlined, RightOutlined } from "@ant-design/icons";
import { Pie } from "@ant-design/plots";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import "./Dashboard.css";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useInView } from "../../hooks/useInView";
import { dashboardService } from "../../services/api.services";
import DashboardAnalyticsSection from "./components/DashboardAnalyticsSection";
import DivisionWorkAnalyticsSection from "./components/DivisionWorkAnalyticsSection";
import ShiftManpowerSection from "./components/ShiftManpowerSection";
import RecruitmentAlertSection from "./components/RecruitmentAlertSection";
import TurnoverComparisonSection from "./components/TurnoverComparisonSection";
import toastService from "../../utils/toastService";

const { Title, Text } = Typography;

const Dashboard: React.FC = () => {
  usePageTitle("Payroll Overview");
  const navigate = useNavigate();

  const [selectedMonth, setSelectedMonth] = useState<dayjs.Dayjs>(dayjs());
  const [loading, setLoading] = useState<boolean>(false);

  // Lazy load observers for each section (dynamically call APIs only when reached on scroll)
  const [divisionRef, isDivisionInView] = useInView({ rootMargin: "80px 0px", threshold: 0.05 });
  const [shiftRef, isShiftInView] = useInView({ rootMargin: "80px 0px", threshold: 0.05 });
  const [recruitmentRef, isRecruitmentInView] = useInView({ rootMargin: "80px 0px", threshold: 0.05 });
  const [turnoverRef, isTurnoverInView] = useInView({ rootMargin: "80px 0px", threshold: 0.05 });
  const [payrollRef, isPayrollInView] = useInView({ rootMargin: "80px 0px", threshold: 0.05 });

  // States for API data
  const [summaryData, setSummaryData] = useState<any>(null);
  const [pieData, setPieData] = useState<any[]>([]);
  const [deductionsData, setDeductionsData] = useState<any[]>([]);
  const [tableData, setTableData] = useState<any[]>([]);

  const fetchDashboardData = async (monthDate: dayjs.Dayjs) => {
    setLoading(true);
    const monthStr = monthDate.format("YYYY-MM");
    try {
      const [summary, chart, deductions, runs] = await Promise.all([
        dashboardService.getSummary(monthStr),
        dashboardService.getChartData(monthStr),
        dashboardService.getTopDeductions(monthStr),
        dashboardService.getRecentRuns(),
      ]);

      setSummaryData(summary?.data || summary);

      const chartItems = chart?.data || chart || [];
      // Assign default colors if not provided
      const chartColors: Record<string, string> = {
        "Fixed Pay": "#3b82f6",
        "Allowances": "#10b981",
        "Deductions": "#f59e0b",
        "Overtime": "#ef4444"
      };
      setPieData(chartItems.map((item: any) => ({
        type: item.type,
        value: item.value,
        color: item.color || chartColors[item.type] || "#888"
      })));

      setDeductionsData(deductions?.data || deductions || []);
      setTableData(runs?.data || runs || []);
    } catch (error) {
      toastService.error("Failed to fetch dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isPayrollInView) {
      fetchDashboardData(selectedMonth);
    }
  }, [isPayrollInView, selectedMonth]);

  const handleMonthChange = (date: dayjs.Dayjs | null) => {
    if (date) {
      setSelectedMonth(date);
    }
  };

  // Summary Cards Format
  const summaryCards = [
    {
      title: "Total Employees",
      value: summaryData?.totalEmployees || 0,
      footer: "This Month"
    },
    {
      title: "Total Payroll",
      value: `₹ ${(summaryData?.totalPayrollAmount || 0).toLocaleString()}`,
      footer: "This Month"
    },
    {
      title: "Duty Processed",
      value: `${summaryData?.dutyProcessedDays || 0} Days`,
      footer: "This Month"
    },
    {
      title: "Payroll Status",
      value: (
        <span style={{ color: summaryData?.payrollStatus === "Completed" ? "#10b981" : "#f59e0b" }}>
          {summaryData?.payrollStatus || "Pending"}
        </span>
      ),
      footer: "This Month",
    },
  ];

  const pieConfig = {
    data: pieData,
    angleField: "value",
    colorField: "type",
    innerRadius: 0.6,
    radius: 0.9,
    color: pieData.map((d) => d.color),
    legend: false as const,
    label: false as const,
    tooltip: {
      formatter: (datum: any) => {
        return { name: datum.type, value: `₹ ${datum.value.toLocaleString()}` };
      },
    },
    interactions: [
      { type: "element-active" },
    ],
  };

  const columns = [
    { title: "Month", dataIndex: "month", key: "month" },
    { title: "Payroll Date", dataIndex: "date", key: "date" },
    { title: "Employees", dataIndex: "employees", key: "employees" },
    {
      title: "Total Amount",
      dataIndex: "amount",
      key: "amount",
      render: (val: number) => `₹ ${val ? val.toLocaleString() : 0}`
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: string) => {
        return (
          <Text
            style={{
              color: status === "Completed" ? "#10b981" : "#3b82f6",
              fontWeight: 500,
            }}
          >
            {status || "Pending"}
          </Text>
        );
      },
    },
  ];

  return (
    <ConfigProvider
      theme={{
        token: {
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          colorText: "#1e293b",
          colorTextSecondary: "#64748b",
          fontSizeHeading2: 24,
          fontSizeHeading3: 20,
          fontSizeHeading4: 18,
        },
      }}
    >
      <div className="payroll-dashboard-container">
        {/* Top Header Bar matching Employee reference page */}
        <div style={{ marginBottom: 24 }}>
          <Title level={2} style={{ margin: 0, color: "#1e293b", fontWeight: 600 }}>
            Dashboard
          </Title>
          <Breadcrumb
            style={{ marginTop: 4 }}
            items={[
              { title: <HomeOutlined />, onClick: () => navigate("/") },
              { title: "Dashboard" },
            ]}
          />
        </div>

        {/* 1. Workforce & Attendance Analytics - Loads immediately on initial mount */}
        <DashboardAnalyticsSection selectedMonth={selectedMonth} isCompact={true} />

        {/* 2. Department-Wise Work Performance & Grade Analytics - Loads when reached on scroll */}
        <div ref={divisionRef}>
          <DivisionWorkAnalyticsSection enabled={isDivisionInView} limit={4} />
        </div>

        {/* 3. Shift Manpower - Loads when reached on scroll */}
        <div ref={shiftRef}>
          <ShiftManpowerSection enabled={isShiftInView} limit={4} />
        </div>

        {/* 4. Recruitment Alert - Loads when reached on scroll */}
        <div ref={recruitmentRef}>
          <RecruitmentAlertSection enabled={isRecruitmentInView} limit={4} />
        </div>

        {/* 5. Turnover Comparison - Loads when reached on scroll */}
        <div ref={turnoverRef}>
          <TurnoverComparisonSection enabled={isTurnoverInView} limit={4} />
        </div>

        {/* 6. Payroll Overview - Loads when reached on scroll */}
        <div ref={payrollRef}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <Title level={3} className="dashboard-main-title" style={{ margin: 0 }}>
              Payroll Overview
            </Title>
            <DatePicker
              picker="month"
              value={selectedMonth}
              onChange={handleMonthChange}
              allowClear={false}
            />
          </div>

          <Spin spinning={loading}>
            <Row gutter={[24, 24]} className="summary-cards-row">
              {summaryCards.map((card, index) => (
                <Col xs={24} sm={12} lg={6} key={index}>
                  <Card variant="borderless" className="summary-card">
                    <div className="summary-card-title">{card.title}</div>
                    <div className="summary-card-value">{card.value}</div>
                    <div className="summary-card-footer">{card.footer}</div>
                  </Card>
                </Col>
              ))}
            </Row>

            <Row gutter={[24, 24]} className="charts-row">
              <Col xs={24} lg={14}>
                <Card
                  variant="borderless"
                  className="dashboard-card chart-card"
                  title={<span className="card-header-title">Payroll Summary</span>}
                >
                  <div className="chart-content-wrapper">
                    <div className="pie-chart-container">
                      <Pie {...pieConfig} />
                    </div>
                    <div className="custom-legend">
                      {pieData.map((item) => (
                        <div className="legend-item" key={item.type}>
                          <div className="legend-label">
                            <span
                              className="legend-dot"
                              style={{ backgroundColor: item.color }}
                            ></span>
                            {item.type}
                          </div>
                          <div className="legend-value">
                            ₹ {item.value ? item.value.toLocaleString() : 0}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              </Col>
              <Col xs={24} lg={10}>
                <Card
                  variant="borderless"
                  className="dashboard-card deductions-card"
                  title={<span className="card-header-title">Top Deductions</span>}
                >
                  <List
                    dataSource={deductionsData}
                    renderItem={(item) => (
                      <List.Item className="deduction-list-item">
                        <span className="deduction-title">{item.title}</span>
                        <span className="deduction-amount-text">₹ {item.amount ? item.amount.toLocaleString() : 0}</span>
                      </List.Item>
                    )}
                    locale={{ emptyText: "No deductions found" }}
                  />
                  <div className="view-all-link-container">
                    <Button 
                      type="text" 
                      className="view-more-btn" 
                      icon={<RightOutlined />} 
                      iconPosition="end"
                      onClick={() => navigate("/salary/allowance-deduction")}
                    >
                      View all
                    </Button>
                  </div>
                </Card>
              </Col>
            </Row>

            <Row className="table-row" style={{ marginTop: 24 }}>
              <Col span={24}>
                <div className="table-header-container" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                  <span className="card-header-title">Recent Payroll Runs</span>
                  <Button 
                    type="text" 
                    className="view-more-btn" 
                    icon={<RightOutlined />} 
                    iconPosition="end"
                    onClick={() => navigate("/salary/payroll-runs")}
                  >
                    View all runs
                  </Button>
                </div>
                <Card variant="borderless" className="dashboard-card table-card">
                  <Table
                    rowKey="month"
                    columns={columns}
                    dataSource={tableData}
                    pagination={false}
                    className="recent-payroll-table"
                  />
                </Card>
              </Col>
            </Row>
          </Spin>
        </div>
      </div>
    </ConfigProvider>
  );
};

export default Dashboard;
