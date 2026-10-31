import React, { useEffect, useState, useMemo } from "react";
import { Card, Spin, Empty, Typography, Row, Col, Divider, Alert, Button, Tag, Space, Tooltip, DatePicker } from "antd";
import { useNavigate } from "react-router-dom";
import { DollarOutlined, PlusOutlined, EditOutlined, CalendarOutlined, DownloadOutlined } from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";
import { employeeTabsService } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);

const { Title, Text } = Typography;

interface SalaryDetailsTabProps {
  empNo: string;
  isProfileView?: boolean;
}

const SalaryDetailsTab: React.FC<SalaryDetailsTabProps> = ({ empNo, isProfileView }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [assignment, setAssignment] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<Dayjs>(dayjs());

  useEffect(() => {
    if (empNo) {
      fetchSalaryDetails();
    }
  }, [empNo]);

  const fetchSalaryDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const [currentRes, historyRes] = await Promise.allSettled([
        employeeTabsService.getSalaryAssignment(empNo),
        employeeTabsService.getSalaryAssignmentHistory(empNo)
      ]);

      const currentData = currentRes.status === "fulfilled"
        ? (currentRes.value?.data !== undefined ? currentRes.value.data : currentRes.value)
        : null;
      setAssignment(currentData);

      const historyData = historyRes.status === "fulfilled"
        ? (historyRes.value?.data !== undefined ? historyRes.value.data : historyRes.value)
        : [];
      setHistory(Array.isArray(historyData) ? historyData : []);
    } catch (err: any) {
      setError(err?.message || err || "Failed to fetch salary details");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSalaryCertificate = async () => {
    const toastId = toastService.loading("Generating Salary Certificate...");
    try {
      setDownloading(true);
      const blob = await employeeTabsService.downloadSalaryCertificate(empNo);
      const url = window.URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Salary_Certificate_${empNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toastService.resolve(toastId, "Salary certificate downloaded successfully");
    } catch (err: any) {
      toastService.reject(toastId, err?.message || err || "Failed to download salary certificate");
    } finally {
      setDownloading(false);
    }
  };

  // Find assignment active for the selected month, defaulting to current assignment
  const activeAssignment = useMemo(() => {
    if (history && history.length > 0) {
      const monthStart = selectedMonth.startOf('month');
      const monthEnd = selectedMonth.endOf('month');

      const match = history.find((a: any) => {
        if (!a.effectiveDate) return false;
        const from = dayjs(a.effectiveDate);
        const to = a.effectiveTo ? dayjs(a.effectiveTo) : null;
        return from.isSameOrBefore(monthEnd) && (!to || to.isSameOrAfter(monthStart));
      });

      if (match) return match;
    }
    return assignment;
  }, [history, assignment, selectedMonth]);

  if (loading) {
    return <div style={{ textAlign: "center", padding: "40px" }}><Spin size="large" /></div>;
  }

  if (error) {
    return <Alert message="Error" description={error} type="error" showIcon style={{ marginTop: 16 }} />;
  }

  const variables = activeAssignment?.variables || [];

  // Determine if Worker Type vs Employee Type
  const categoryName = (activeAssignment?.salaryCategoryName || "").trim();
  const isWorker = categoryName.toLowerCase().includes("worker");

  // Extract actual Basic and DA from the variables array
  const basicComponent = variables.find((v: any) => v.variableName && v.variableName.toUpperCase() === "BASIC");
  const basicAmount = basicComponent ? (Number(basicComponent.amount) || 0) : 0;

  const daComponent = variables.find((v: any) => v.variableName && v.variableName.toUpperCase() === "DA");
  const daAmount = daComponent ? (Number(daComponent.amount) || 0) : 0;
  const basicPlusDa = basicAmount + daAmount;

  // Allowances = all variables except Basic and DA
  const allowanceVariables = variables.filter((v: any) => {
    const name = (v.variableName || "").toUpperCase();
    return name !== "BASIC" && name !== "DA";
  });
  const totalDailyAllowances = allowanceVariables.reduce((sum: number, v: any) => sum + (Number(v.amount) || 0), 0);

  const dailyGrossSalary = basicPlusDa + totalDailyAllowances;

  // Monthly and Yearly calculations:
  // For Worker Type:
  //   - Monthly Allowances = daily allowances * 26
  //   - Monthly Gross Salary = daily gross salary * 26
  //   - Annual CTC = monthly gross salary * 12
  // For Employee Type:
  //   - Monthly value fetched by default based on selected month
  //   - Annual CTC = monthly gross salary * 12
  const monthlyBasicPlusDa = isWorker ? basicPlusDa * 26 : basicPlusDa;
  const monthlyAllowances = isWorker ? totalDailyAllowances * 26 : totalDailyAllowances;
  const monthlyGrossSalary = isWorker ? dailyGrossSalary * 26 : dailyGrossSalary;
  const annualCtc = monthlyGrossSalary * 12;

  const hasSalary = !!activeAssignment && (basicAmount > 0 || variables.length > 0 || dailyGrossSalary > 0);

  if (!hasSalary) {
    return (
      <Card style={{ marginTop: 16 }}>
        <Empty description="There is no salary assignment for this employee">
          {!isProfileView && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate(`/salary/assignment/add?empNo=${encodeURIComponent(empNo)}`)}
            >
              Assign Salary
            </Button>
          )}
        </Empty>
      </Card>
    );
  }

  return (
    <Card style={{ marginTop: 16, borderRadius: "8px", border: "1px solid #e5e7eb" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <Space size="middle" align="center" wrap>
          <Title level={4} style={{ margin: 0 }}>Current Salary Structure</Title>
          {activeAssignment.salaryCategoryName && (
            <Tag color={isWorker ? "blue" : "purple"} style={{ fontSize: 13, padding: "2px 8px", fontWeight: 500 }}>
              {activeAssignment.salaryCategoryName}
            </Tag>
          )}
          {activeAssignment.status && (
            <Tag
              color={activeAssignment.status === "ACTIVE" ? "green" : activeAssignment.status === "PENDING_APPROVAL" ? "orange" : "default"}
              style={{ fontSize: 13, padding: "2px 8px" }}
            >
              {activeAssignment.status}
            </Tag>
          )}
        </Space>

        <Space size="small" align="center" wrap>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Text type="secondary" style={{ fontSize: 12, whiteSpace: "nowrap" }}>Select Month:</Text>
            <DatePicker
              picker="month"
              value={selectedMonth}
              onChange={(d) => setSelectedMonth(d || dayjs())}
              allowClear={false}
              style={{ width: 135 }}
            />
          </div>

          <Tooltip title="Download Salary Certificate">
            <Button
              icon={<DownloadOutlined />}
              loading={downloading}
              disabled={downloading}
              onClick={handleDownloadSalaryCertificate}
              style={{
                borderColor: "#1890ff",
                color: "#1890ff",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              Download
            </Button>
          </Tooltip>

          {!isProfileView && (
            <Button
              icon={<EditOutlined />}
              onClick={() => navigate(`/salary/assignment/increment?empNo=${encodeURIComponent(empNo)}`)}
            >
              Salary Increment
            </Button>
          )}
        </Space>
      </div>

      {activeAssignment.effectiveDate && (
        <Text type="secondary" style={{ display: "block", marginBottom: 16, fontSize: 13 }}>
          <CalendarOutlined style={{ marginRight: 6 }} />
          Effective From: <strong>{activeAssignment.effectiveDate}</strong>
          {activeAssignment.effectiveTo ? ` to ${activeAssignment.effectiveTo}` : " (Current)"}
        </Text>
      )}

      {/* Salary Overview Metric Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {/* Card 1: Basic + DA */}
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center", border: "1px solid #f1f5f9" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Basic + DA</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>
              ₹{monthlyBasicPlusDa.toLocaleString(undefined, { minimumFractionDigits: isWorker && monthlyBasicPlusDa % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}
            </Title>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {isWorker
                ? `/ month (₹${basicPlusDa.toLocaleString()} × 26) · Basic: ₹${basicAmount.toLocaleString()} + DA: ₹${daAmount.toLocaleString()} / day`
                : `Basic: ₹${basicAmount.toLocaleString()} + DA: ₹${daAmount.toLocaleString()}`}
            </Text>
          </div>
        </Col>

        {/* Card 2: Allowances (Multiplied by 26 for Worker Type) */}
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center", border: "1px solid #f1f5f9" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Allowances</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>
              ₹{monthlyAllowances.toLocaleString(undefined, { minimumFractionDigits: isWorker && monthlyAllowances % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}
            </Title>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {isWorker ? `/ month (₹${totalDailyAllowances.toLocaleString()} × 26)` : "/ month"}
            </Text>
          </div>
        </Col>

        {/* Card 3: Gross Salary (Multiplied by 26 for Worker Type) */}
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f0fdf4", borderRadius: "8px", textAlign: "center", border: "1px solid #dcfce7" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13, color: "#166534" }}>Gross Salary</Text>
            <Title level={3} style={{ margin: 0, color: "#16a34a" }}>
              ₹{monthlyGrossSalary.toLocaleString(undefined, { minimumFractionDigits: isWorker && monthlyGrossSalary % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}
            </Title>
            <Text type="secondary" style={{ fontSize: 12, color: "#166534" }}>
              {isWorker ? `/ month (₹${dailyGrossSalary.toLocaleString()} × 26)` : "/ month"}
            </Text>
          </div>
        </Col>

        {/* Card 4: Annual CTC (Monthly value * 12) */}
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#eff6ff", borderRadius: "8px", textAlign: "center", border: "1px solid #dbeafe" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13, color: "#1e40af" }}>Annual CTC</Text>
            <Title level={3} style={{ margin: 0, color: "#2563eb" }}>
              ₹{annualCtc.toLocaleString(undefined, { minimumFractionDigits: isWorker && annualCtc % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}
            </Title>
            <Text type="secondary" style={{ fontSize: 12, color: "#1e40af" }}>/ year</Text>
          </div>
        </Col>
      </Row>

      {/* Breakdown Details */}
      <Row gutter={48}>
        <Col xs={24} md={14}>
          <Title level={5} style={{ borderBottom: "2px solid #e2e8f0", paddingBottom: 8, color: "#334155" }}>
            Salary Components & Allowances
          </Title>

          <div style={{ marginTop: 16 }}>
            {variables.map((v: any, idx: number) => (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #f1f5f9" }}>
                <Text>{v.variableName || `Component #${v.variableId}`}</Text>
                <Text>
                  ₹{(Number(v.amount) || 0).toLocaleString(undefined, { minimumFractionDigits: isWorker && Number(v.amount) % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}
                  {isWorker && <span style={{ color: '#8c8c8c', fontSize: 11, marginLeft: 4 }}>/ day</span>}
                  {isWorker && (
                    <span style={{ color: '#8c8c8c', fontSize: 12, marginLeft: 12 }}>
                      → ₹{((Number(v.amount) || 0) * 26).toLocaleString(undefined, { maximumFractionDigits: 2 })} / month
                    </span>
                  )}
                </Text>
              </div>
            ))}

            <Divider style={{ margin: "16px 0" }} />
            <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", alignItems: "center" }}>
              <div>
                <Text strong style={{ fontSize: 15 }}>Total Monthly Gross Earnings</Text>
                {isWorker && (
                  <div style={{ color: "#8c8c8c", fontSize: 12 }}>
                    Daily Gross: ₹{dailyGrossSalary.toLocaleString()} × 26 days
                  </div>
                )}
              </div>
              <Text strong style={{ color: "#16a34a", fontSize: 18 }}>
                ₹{monthlyGrossSalary.toLocaleString(undefined, { minimumFractionDigits: isWorker && monthlyGrossSalary % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2 })}
              </Text>
            </div>
          </div>
        </Col>

        <Col xs={24} md={10}>
          <Title level={5} style={{ borderBottom: "2px solid #e2e8f0", paddingBottom: 8, color: "#334155" }}>
            Assignment Information
          </Title>
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <Text type="secondary">Employee No:</Text>
              <Text strong>{activeAssignment.empNo}</Text>
            </div>
            {activeAssignment.empName && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text type="secondary">Employee Name:</Text>
                <Text strong>{activeAssignment.empName}</Text>
              </div>
            )}
            {activeAssignment.departmentName && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text type="secondary">Department:</Text>
                <Text>{activeAssignment.departmentName}</Text>
              </div>
            )}
            {activeAssignment.designationName && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text type="secondary">Designation:</Text>
                <Text>{activeAssignment.designationName}</Text>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <Text type="secondary">Calculation Mode:</Text>
              <Text>{activeAssignment.isPercentageMode ? "Percentage Based" : "Manual / Direct"}</Text>
            </div>
            {activeAssignment.approvedByEmpNo && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text type="secondary">Approved By:</Text>
                <Text>
                  {activeAssignment.approvedByName
                    ? `${activeAssignment.approvedByName} (${activeAssignment.approvedByEmpNo})`
                    : activeAssignment.approvedByEmpNo}
                </Text>
              </div>
            )}
          </div>
        </Col>
      </Row>
    </Card>
  );
};

export default SalaryDetailsTab;
