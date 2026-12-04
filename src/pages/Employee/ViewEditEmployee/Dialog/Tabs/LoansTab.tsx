import React, { useEffect, useState } from "react";
import { Card, Spin, Empty, Typography, Row, Col, Alert, Table, Tag, Progress } from "antd";
import { employeeTabsService } from "../../../../../services/api.services";
import dayjs from "dayjs";

const { Title } = Typography;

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
      const rows: any[] = await employeeTabsService.getLoans(empNo, 0, 50);
      // A viewer limited to their own loans gets those back whichever employee was asked for.
      setLoans(rows.filter((l) => l.empNo === empNo));
    } catch (err: any) {
      setError(typeof err === "string" ? err : "Failed to fetch loans");
    } finally {
      setLoading(false);
    }
  };

  if (loading && loans.length === 0) {
    return <div style={{ textAlign: "center", padding: "40px" }}><Spin size="large" /></div>;
  }

  const isClosed = (l: any) => l.status === "CLOSED" || l.status === "REPAID";
  const activeLoans = loans.filter((l: any) => !isClosed(l));
  const closedLoans = loans.filter(isClosed);

  const money = (v?: number) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

  const columns = [
    { title: "Loan Type", dataIndex: "loanType", key: "loanType" },
    { title: "Sanctioned", dataIndex: "sanctionedDate", key: "sanctionedDate", render: (v: string) => (v ? dayjs(v).format("DD MMM YYYY") : "-") },
    { title: "Amount", dataIndex: "principal", key: "principal", render: money },
    { title: "EMI", dataIndex: "emiAmount", key: "emiAmount", render: money },
    { title: "Tenure", dataIndex: "totalInstallments", key: "totalInstallments", render: (v: number) => `${v} months` },
    { title: "Outstanding", dataIndex: "outstandingBalance", key: "outstandingBalance", render: money },
    {
      title: "Repayment Progress",
      key: "progress",
      render: (_: any, record: any) => {
        const total = Number(record.principal) || 1;
        const paid = total - Number(record.outstandingBalance ?? total);
        const percent = Math.max(0, Math.min(100, Math.round((paid / total) * 100)));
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
        if (status === "ACTIVE" || status === "APPROVED" || status === "DISBURSED") color = "success";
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
              scroll={{ x: "max-content" }}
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
              scroll={{ x: "max-content" }}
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
