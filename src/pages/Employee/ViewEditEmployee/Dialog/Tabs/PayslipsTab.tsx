import React, { useEffect, useState } from "react";
import { Card, Empty, Typography, Row, Col, Alert, Table, Button, Select, Statistic, Tag } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import { employeeTabsService, payrollCalculationService } from "../../../../../services/api.services";
import dayjs from "dayjs";
import toastService from "../../../../../utils/toastService";
import { downloadBlobResponse } from "../../../../../utils/downloadBlobResponse";
import { usePermissions } from "../../../../../hooks/usePermission";

const { Title } = Typography;

const YEARS_SHOWN = 6;

// Financial year runs April to March; it is identified by the year it starts in.
const currentFinancialYear = () => {
  const today = dayjs();
  return today.month() >= 3 ? today.year() : today.year() - 1;
};

const financialYearLabel = (startYear: number) => `FY ${startYear}-${String(startYear + 1).slice(-2)}`;

const money = (v?: number) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

interface PayslipsTabProps {
  empNo: string;
}

const PayslipsTab: React.FC<PayslipsTabProps> = ({ empNo }) => {
  const { hasAnyPermission } = usePermissions();
  const canDownload = hasAnyPermission(["PAYSLIP:EXPORT", "PAYSLIP:VIEW_ALL", "PAYSLIP:VIEW_OWN"]);

  const [year, setYear] = useState<number>(currentFinancialYear());
  const [payslips, setPayslips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    if (!empNo) return;
    // A slow reply for a previously selected year must not overwrite the current one.
    let stale = false;
    setLoading(true);
    setError(null);
    setPayslips([]);
    employeeTabsService
      .getPayslipsForYear(empNo, year)
      .then((rows: any[]) => {
        if (!stale) setPayslips(rows);
      })
      .catch((err: any) => {
        if (!stale) setError(typeof err === "string" ? err : "Failed to fetch payslips");
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [empNo, year]);

  const handleDownload = async (payMonth: string) => {
    setDownloading(payMonth);
    const toastId = toastService.loading("Generating wage slip...");
    try {
      const response = await payrollCalculationService.downloadPayslipPdf(empNo, payMonth);
      downloadBlobResponse(response, `Wage-Slip_${empNo}_${payMonth}.pdf`);
      toastService.resolve(toastId, "Wage slip downloaded");
    } catch (err: any) {
      toastService.reject(toastId, typeof err === "string" ? err : "Failed to download the wage slip");
    } finally {
      setDownloading(null);
    }
  };

  // All twelve months are listed so a missing payslip is visible at a glance.
  const months = Array.from({ length: 12 }, (_, i) => {
    const payMonth = dayjs(new Date(year, 3 + i, 1)).format("YYYY-MM");
    return { payMonth, payslip: payslips.find((p) => p.payMonth === payMonth) };
  });

  const total = (field: string) => payslips.reduce((sum, p) => sum + Number(p[field] || 0), 0);

  const amountColumn = (title: string, field: string) => ({
    title,
    key: field,
    align: "right" as const,
    render: (_: any, row: any) => (row.payslip ? money(row.payslip[field]) : "-"),
  });

  const columns = [
    { title: "Pay Month", key: "payMonth", render: (_: any, row: any) => dayjs(`${row.payMonth}-01`).format("MMMM YYYY") },
    { title: "Paid Days", key: "paidDays", align: "right" as const, render: (_: any, row: any) => row.payslip?.paidDays ?? "-" },
    amountColumn("Gross Pay", "grossEarnings"),
    amountColumn("Deductions", "totalDeductions"),
    amountColumn("Net Pay", "netPay"),
    {
      title: "Status",
      key: "status",
      render: (_: any, row: any) =>
        row.payslip ? (
          <Tag color={row.payslip.status === "PUBLISHED" ? "success" : "default"}>{row.payslip.status}</Tag>
        ) : (
          <Typography.Text type="secondary">No payslip</Typography.Text>
        ),
    },
    {
      title: "Action",
      key: "action",
      render: (_: any, row: any) =>
        row.payslip && canDownload ? (
          <Button
            type="link"
            size="small"
            icon={<DownloadOutlined />}
            loading={downloading === row.payMonth}
            disabled={downloading !== null}
            onClick={() => handleDownload(row.payMonth)}
          >
            Download
          </Button>
        ) : null,
    },
  ];

  return (
    <Card style={{ marginTop: 16, borderRadius: "8px", border: "1px solid #e5e7eb" }}>
      <Row justify="space-between" align="middle" gutter={[8, 8]} style={{ marginBottom: 16 }}>
        <Col>
          <Title level={4} style={{ margin: 0 }}>Payslips History</Title>
        </Col>
        <Col>
          <Select
            value={year}
            onChange={setYear}
            style={{ width: 140 }}
            options={Array.from({ length: YEARS_SHOWN }, (_, i) => {
              const startYear = currentFinancialYear() - i;
              return { value: startYear, label: financialYearLabel(startYear) };
            })}
          />
        </Col>
      </Row>

      {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} />}

      {!error && (loading || payslips.length > 0) && (
        <>
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={12} md={6}><Statistic title="Payslips" value={payslips.length} loading={loading} /></Col>
            <Col xs={12} md={6}><Statistic title="Total Gross" value={money(total("grossEarnings"))} loading={loading} /></Col>
            <Col xs={12} md={6}><Statistic title="Total Deductions" value={money(total("totalDeductions"))} loading={loading} /></Col>
            <Col xs={12} md={6}><Statistic title="Total Net Pay" value={money(total("netPay"))} loading={loading} /></Col>
          </Row>
          <Table
            dataSource={months}
            columns={columns}
            rowKey="payMonth"
            loading={loading}
            pagination={false}
            size="small"
            scroll={{ x: "max-content" }}
          />
        </>
      )}

      {!error && !loading && payslips.length === 0 && (
        <Empty description={`No payslips for this employee in ${financialYearLabel(year)}.`} />
      )}
    </Card>
  );
};

export default PayslipsTab;
