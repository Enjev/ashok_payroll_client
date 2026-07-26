import React, { useEffect, useState } from "react";
import { Card, Spin, Empty, Typography, Row, Col, Divider, Alert, Button } from "antd";
import { useNavigate } from "react-router-dom";
import { employeeTabsService } from "../../../../../services/api.services";

const { Title, Text } = Typography;

interface SalaryDetailsTabProps {
  empNo: string;
  isProfileView?: boolean;
}

const SalaryDetailsTab: React.FC<SalaryDetailsTabProps> = ({ empNo, isProfileView }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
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
      const data = await employeeTabsService.getSalaryAssignment(empNo);
      setAssignment(data);
    } catch (err: any) {
      setError(err || "Failed to fetch salary details");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: "center", padding: "40px" }}><Spin size="large" /></div>;
  }

  if (error) {
    return <Alert message="Error" description={error} type="error" showIcon style={{ marginTop: 16 }} />;
  }

  if (!assignment || !assignment.grossSalary) {
    return (
      <Card style={{ marginTop: 16 }}>
        <Empty description="There is no salary assignment for this employee">
          {!isProfileView && (
            <Button type="primary" onClick={() => navigate('/salary/assignment')}>
              Assign Salary
            </Button>
          )}
        </Empty>
      </Card>
    );
  }

  const earnings = assignment.components?.filter((c: any) => c.type === "EARNING") || [];
  const deductions = assignment.components?.filter((c: any) => c.type === "DEDUCTION") || [];

  return (
    <Card style={{ marginTop: 16, borderRadius: "8px", border: "1px solid #e5e7eb" }}>
      <Title level={4}>Current Salary Structure</Title>

      <Row gutter={[24, 24]} style={{ marginTop: 24, marginBottom: 24 }}>
        <Col xs={24} md={8}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 8 }}>Gross Salary</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>₹{assignment.grossSalary?.toLocaleString() || 0}</Title>
          </div>
        </Col>
        <Col xs={24} md={8}>
          <div style={{ padding: "16px", backgroundColor: "#f0fdf4", borderRadius: "8px", textAlign: "center" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 8 }}>Net Salary</Text>
            <Title level={3} style={{ margin: 0, color: "#16a34a" }}>₹{assignment.netSalary?.toLocaleString() || 0}</Title>
          </div>
        </Col>
        <Col xs={24} md={8}>
          <div style={{ padding: "16px", backgroundColor: "#f8fafc", borderRadius: "8px", textAlign: "center" }}>
            <Text type="secondary" style={{ display: "block", marginBottom: 8 }}>CTC</Text>
            <Title level={3} style={{ margin: 0, color: "#0f172a" }}>₹{assignment.ctc?.toLocaleString() || 0}</Title>
          </div>
        </Col>
      </Row>

      <Row gutter={48}>
        <Col xs={24} md={12}>
          <Title level={5} style={{ borderBottom: "2px solid #e2e8f0", paddingBottom: 8, color: "#334155" }}>Earnings</Title>
          {earnings.length > 0 ? (
            <div style={{ marginTop: 16 }}>
              {earnings.map((e: any, idx: number) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                  <Text>{e.componentName}</Text>
                  <Text strong>₹{e.amount?.toLocaleString()}</Text>
                </div>
              ))}
              <Divider style={{ margin: "16px 0" }} />
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text strong>Total Earnings</Text>
                <Text strong style={{ color: "#16a34a" }}>₹{assignment.grossSalary?.toLocaleString()}</Text>
              </div>
            </div>
          ) : (
            <Text type="secondary">No earning components configured.</Text>
          )}
        </Col>

        <Col xs={24} md={12}>
          <Title level={5} style={{ borderBottom: "2px solid #e2e8f0", paddingBottom: 8, color: "#334155" }}>Deductions</Title>
          {deductions.length > 0 ? (
            <div style={{ marginTop: 16 }}>
              {deductions.map((d: any, idx: number) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                  <Text>{d.componentName}</Text>
                  <Text strong>₹{d.amount?.toLocaleString()}</Text>
                </div>
              ))}
              <Divider style={{ margin: "16px 0" }} />
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Text strong>Total Deductions</Text>
                <Text strong style={{ color: "#dc2626" }}>₹{(assignment.grossSalary - assignment.netSalary)?.toLocaleString()}</Text>
              </div>
            </div>
          ) : (
            <Text type="secondary">No deduction components configured.</Text>
          )}
        </Col>
      </Row>
    </Card>
  );
};

export default SalaryDetailsTab;
