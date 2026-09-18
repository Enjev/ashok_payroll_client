import React, { useEffect, useState } from "react";
import { Card, Spin, Empty, Typography, Row, Col, Divider, Alert, Button, Tag, Space, Tooltip, message } from "antd";
import { useNavigate } from "react-router-dom";
import { DollarOutlined, PlusOutlined, EditOutlined, CalendarOutlined, DownloadOutlined } from "@ant-design/icons";
import { employeeTabsService } from "../../../../../services/api.services";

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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (empNo) {
      fetchSalaryDetails();
    }
  }, [empNo]);

  const fetchSalaryDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await employeeTabsService.getSalaryAssignment(empNo);
      const data = res?.data !== undefined ? res.data : res;
      setAssignment(data);
    } catch (err: any) {
      setError(err?.message || err || "Failed to fetch salary details");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSalaryCertificate = async () => {
    try {
      setDownloading(true);
      message.loading({ content: "Generating Salary Certificate...", key: "salary-cert" });
      const blob = await employeeTabsService.downloadSalaryCertificate(empNo);
      const url = window.URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Salary_Certificate_${empNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success({ content: "Salary certificate downloaded successfully", key: "salary-cert" });
    } catch (err: any) {
      message.error({ content: err?.message || err || "Failed to download salary certificate", key: "salary-cert" });
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: "center", padding: "40px" }}><Spin size="large" /></div>;
  }

  if (error) {
    return <Alert message="Error" description={error} type="error" showIcon style={{ marginTop: 16 }} />;
  }

  const basicSalary = Number(assignment?.basicSalary) || 0;
  const variables = assignment?.variables || [];
  
  const daComponent = variables.find((v: any) => v.variableName && v.variableName.toUpperCase() === "DA");
  const daAmount = daComponent ? (Number(daComponent.amount) || 0) : 0;
  const basicPlusDa = basicSalary + daAmount;
  
  const remainingVariables = variables.filter((v: any) => !v.variableName || v.variableName.toUpperCase() !== "DA");
  const totalAllowances = remainingVariables.reduce((sum: number, v: any) => sum + (Number(v.amount) || 0), 0);
  const totalVariables = daAmount + totalAllowances;
  
  const grossSalary = basicPlusDa + totalAllowances;
  const netSalary = Number(assignment?.netSalary) || grossSalary;
  const annualCtc = grossSalary * 12;
  const hasSalary = !!assignment && (basicSalary > 0 || variables.length > 0 || grossSalary > 0);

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
        <Space size="middle" align="center">
          <Title level={4} style={{ margin: 0 }}>Current Salary Structure</Title>
          {assignment.salaryCategoryName && (
            <Tag color="blue" style={{ fontSize: 13, padding: "2px 8px" }}>
              {assignment.salaryCategoryName}
            </Tag>
          )}
          {assignment.status && (
            <Tag
              color={assignment.status === "ACTIVE" ? "green" : assignment.status === "PENDING_APPROVAL" ? "orange" : "default"}
              style={{ fontSize: 13, padding: "2px 8px" }}
            >
              {assignment.status}
            </Tag>
          )}
        </Space>

        <Space>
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


      {assignment.effectiveDate && (
        <Text type="secondary" style={{ display: "block", marginBottom: 16, fontSize: 13 }}>
          <CalendarOutlined style={{ marginRight: 6 }} />
          Effective From: <strong>{assignment.effectiveDate}</strong>
          {assignment.effectiveTo ? ` to ${assignment.effectiveTo}` : " (Current)"}
        </Text>
      )}

      {/* Salary Overview Metric Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center", border: "1px solid #f1f5f9" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Basic + DA</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>₹{basicPlusDa.toLocaleString()}</Title>
            <Text type="secondary" style={{ fontSize: 12 }}>Basic: ₹{basicSalary.toLocaleString()} + DA: ₹{daAmount.toLocaleString()}</Text>
          </div>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center", border: "1px solid #f1f5f9" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Allowances</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>₹{totalAllowances.toLocaleString()}</Title>
            <Text type="secondary" style={{ fontSize: 12 }}>/ month</Text>
          </div>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#f0fdf4", borderRadius: "8px", textAlign: "center", border: "1px solid #dcfce7" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13, color: "#166534" }}>Gross Salary</Text>
            <Title level={3} style={{ margin: 0, color: "#16a34a" }}>₹{grossSalary.toLocaleString()}</Title>
            <Text type="secondary" style={{ fontSize: 12, color: "#166534" }}>/ month</Text>
          </div>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <div style={{ padding: "16px", backgroundColor: "#eff6ff", borderRadius: "8px", textAlign: "center", border: "1px solid #dbeafe" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 6, fontSize: 13, color: "#1e40af" }}>Annual CTC</Text>
            <Title level={3} style={{ margin: 0, color: "#2563eb" }}>₹{annualCtc.toLocaleString()}</Title>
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
            <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #e2e8f0" }}>
              <Text strong>Basic + DA (Basic: ₹{basicSalary.toLocaleString()} + DA: ₹{daAmount.toLocaleString()})</Text>
              <Text strong>₹{basicPlusDa.toLocaleString()}</Text>
            </div>

            {remainingVariables.map((v: any, idx: number) => (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px dashed #f1f5f9" }}>
                <Text>{v.variableName || `Component #${v.variableId}`}</Text>
                <Text>₹{(Number(v.amount) || 0).toLocaleString()}</Text>
              </div>
            ))}

            <Divider style={{ margin: "16px 0" }} />
            <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}>
              <Text strong style={{ fontSize: 15 }}>Total Monthly Gross Earnings</Text>
              <Text strong style={{ color: "#16a34a", fontSize: 16 }}>₹{grossSalary.toLocaleString()}</Text>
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
              <Text strong>{assignment.empNo}</Text>
            </div>
            {assignment.empName && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text type="secondary">Employee Name:</Text>
                <Text strong>{assignment.empName}</Text>
              </div>
            )}
            {assignment.departmentName && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text type="secondary">Department:</Text>
                <Text>{assignment.departmentName}</Text>
              </div>
            )}
            {assignment.designationName && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text type="secondary">Designation:</Text>
                <Text>{assignment.designationName}</Text>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <Text type="secondary">Calculation Mode:</Text>
              <Text>{assignment.isPercentageMode ? "Percentage Based" : "Manual / Direct"}</Text>
            </div>
            {assignment.approvedByEmpNo && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text type="secondary">Approved By:</Text>
                <Text>{assignment.approvedByEmpNo}</Text>
              </div>
            )}
          </div>
        </Col>
      </Row>
    </Card>
  );
};

export default SalaryDetailsTab;
