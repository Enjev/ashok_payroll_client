import React, { useEffect, useState } from "react";
import { Card, Spin, Empty, Typography, Row, Col, Alert, Table, Button, DatePicker } from "antd";
import { DownloadOutlined, SearchOutlined } from "@ant-design/icons";
import { employeeTabsService } from "../../../../../services/api.services";
import dayjs from "dayjs";
import toastService from "../../../../../utils/toastService";

const { Title } = Typography;

interface PayslipsTabProps {
  empNo: string;
}

const PayslipsTab: React.FC<PayslipsTabProps> = ({ empNo }) => {
  const [loading, setLoading] = useState(true);
  const [payslips, setPayslips] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>(dayjs().format("YYYY-MM"));

  useEffect(() => {
    if (empNo) {
      fetchPayslips();
    }
  }, [empNo]);

  const fetchPayslips = async () => {
    try {
      setLoading(true);
      setError(null);
      // Backend expects search as empNo
      const data = await employeeTabsService.getPayslips(0, 12, empNo);
      setPayslips(data?.content || Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError("Failed to fetch payslips history");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSingle = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await employeeTabsService.getSinglePayslip(empNo, selectedMonth);
      if (!data) {
        toastService.info(`There is no payslip for this employee in the selected month (${selectedMonth})`);
      } else {
        toastService.success(`Payslip data retrieved for ${selectedMonth}! Integration with jsPDF required for download.`);
      }
    } catch (err: any) {
      setError(`Failed to fetch payslip for ${selectedMonth}`);
    } finally {
      setLoading(false);
    }
  };

  if (loading && payslips.length === 0) {
    return <div style={{ textAlign: "center", padding: "40px" }}><Spin size="large" /></div>;
  }

  const columns = [
    { title: "Pay Month", dataIndex: "payMonth", key: "payMonth", render: (text: string) => dayjs(text).format("MMMM YYYY") },
    { title: "Gross Pay", dataIndex: "grossEarnings", key: "grossEarnings", render: (v: number) => `₹${v?.toLocaleString() || 0}` },
    { title: "Deductions", dataIndex: "totalDeductions", key: "totalDeductions", render: (v: number) => `₹${v?.toLocaleString() || 0}` },
    { title: "Net Pay", dataIndex: "netPay", key: "netPay", render: (v: number) => <strong style={{ color: "#16a34a" }}>₹{v?.toLocaleString() || 0}</strong> },
    { title: "Status", dataIndex: "status", key: "status" },
    {
      title: "Action",
      key: "action",
      render: (_: any, record: any) => (
        <Button
          type="link"
          icon={<DownloadOutlined />}
          size="small"
        >
          Download
        </Button>
      ),
    },
  ];

  return (
    <Card style={{ marginTop: 16, borderRadius: "8px", border: "1px solid #e5e7eb" }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Col>
          <Title level={4} style={{ margin: 0 }}>Payslips History</Title>
        </Col>
        <Col>
          <div style={{ display: "flex", gap: "8px" }}>
            <DatePicker
              picker="month"
              value={dayjs(selectedMonth)}
              onChange={(d) => setSelectedMonth(d ? d.format("YYYY-MM") : "")}
            />
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={handleDownloadSingle}
            >
              Get Payslip
            </Button>
          </div>
        </Col>
      </Row>

      {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} closable onClose={() => setError(null)} />}

      {payslips.length > 0 ? (
        <Table
          dataSource={payslips}
          columns={columns}
          rowKey="id"
          pagination={false}
          size="small"
        />
      ) : (
        <Empty description="No payslips generated for this employee yet." />
      )}
    </Card>
  );
};

export default PayslipsTab;
