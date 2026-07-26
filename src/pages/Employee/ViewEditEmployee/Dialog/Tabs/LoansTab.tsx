import React, { useEffect, useState } from "react";
import { Card, Spin, Empty, Typography, Row, Col, Alert, Table, Tag, Progress } from "antd";
import { employeeTabsService } from "../../../../../services/api.services";
import dayjs from "dayjs";

const { Title, Text } = Typography;

interface LoansTabProps {
  empNo: string;
}

const LoansTab: React.FC<LoansTabProps> = ({ empNo }) => {
  const [loading, setLoading] = useState(true);
  const [loans, setLoans] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (empNo) {
      fetchLoans();
    }
  }, [empNo]);

  const fetchLoans = async () => {
    try {
      setLoading(true);
      setError(null);
      // Backend expects search as empNo
      const data = await employeeTabsService.getLoans(0, 50, empNo);
      setLoans(data?.content || Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError("Failed to fetch loans");
    } finally {
      setLoading(false);
    }
  };

  if (loading && loans.length === 0) {
    return <div style={{ textAlign: "center", padding: "40px" }}><Spin size="large" /></div>;
  }

  const activeLoans = loans.filter((l: any) => l.status === "APPROVED" || l.status === "DISBURSED");
  const closedLoans = loans.filter((l: any) => l.status === "CLOSED");

  const columns = [
    { title: "Loan Type", dataIndex: "loanType", key: "loanType" },
    { title: "Amount", dataIndex: "principalAmount", key: "principalAmount", render: (v: number) => `₹${v?.toLocaleString() || 0}` },
    { title: "EMI", dataIndex: "emiAmount", key: "emiAmount", render: (v: number) => `₹${v?.toLocaleString() || 0}` },
    { title: "Tenure", dataIndex: "tenureMonths", key: "tenureMonths", render: (v: number) => `${v} months` },
    {
      title: "Repayment Progress",
      key: "progress",
      render: (_: any, record: any) => {
        const paid = record.paidAmount || 0;
        const total = record.principalAmount || 1;
        const percent = Math.min(100, Math.round((paid / total) * 100));
        return (
          <div style={{ width: 120 }}>
            <Progress percent={percent} size="small" status={percent === 100 ? "success" : "active"} />
          </div>
        );
      }
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: string) => {
        let color = "default";
        if (status === "APPROVED" || status === "DISBURSED") color = "success";
        if (status === "PENDING") color = "processing";
        if (status === "REJECTED") color = "error";
        if (status === "CLOSED") color = "default";
        return <Tag color={color}>{status || "N/A"}</Tag>;
      }
    }
  ];

  return (
    <Card style={{ marginTop: 16, borderRadius: "8px", border: "1px solid #e5e7eb" }}>
      <Title level={4}>Loan Details</Title>

      {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} closable onClose={() => setError(null)} />}

      <Row gutter={[24, 24]}>
        <Col span={24}>
          <Title level={5} style={{ borderBottom: "2px solid #e2e8f0", paddingBottom: 8, color: "#334155" }}>
            Active Loans
          </Title>
          {activeLoans.length > 0 ? (
            <Table
              dataSource={activeLoans}
              columns={columns}
              rowKey="id"
              pagination={false}
              size="small"
            />
          ) : (
            <Empty description="No active loans found." />
          )}
        </Col>

        <Col span={24}>
          <Title level={5} style={{ borderBottom: "2px solid #e2e8f0", paddingBottom: 8, color: "#334155", marginTop: 16 }}>
            Closed Loans
          </Title>
          {closedLoans.length > 0 ? (
            <Table
              dataSource={closedLoans}
              columns={columns}
              rowKey="id"
              pagination={false}
              size="small"
            />
          ) : (
            <Empty description="No closed loans." />
          )}
        </Col>
      </Row>
    </Card>
  );
};

export default LoansTab;
