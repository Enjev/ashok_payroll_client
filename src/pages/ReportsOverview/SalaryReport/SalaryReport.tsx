import React, { useEffect, useState } from "react";
import {
  Card, Table, Button, DatePicker, Select, Typography, Space, Flex,
  Breadcrumb, Alert, Form, Input, Empty, Tag, Row, Col, Statistic, Tooltip,
} from "antd";
import { Bar, Column } from "@ant-design/plots";
import {
  ArrowLeftOutlined, HomeOutlined, DownloadOutlined, ReloadOutlined, SearchOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { payrollCalculationService, superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePermissions } from "../../../hooks/usePermission";
import { downloadBlobResponse } from "../../../utils/downloadBlobResponse";
import { formatMoney } from "../../../utils/formatMoney";
import "./SalaryReport.css";

const { Title, Text } = Typography;

/** Chart colour: categorical slot 1 of the reference palette (single series, so one hue). */
const CHART_BLUE = "#2a78d6";

/** Column abbreviations, shown as a strip above the table and as hover text on each header. */
const ABBREVIATIONS: { short: string; full: string }[] = [
  { short: "HW", full: "Holiday Worked" },
  { short: "LOP", full: "Loss of Pay days" },
  { short: "Holiday", full: "Holidays in the month" },
  { short: "DA", full: "Dearness Allowance" },
  { short: "HRA", full: "House Rent Allowance" },
  { short: "SI", full: "Special Incentive" },
  { short: "WA", full: "Washing Allowance" },
  { short: "OI", full: "Other Incentives" },
  { short: "Dedn", full: "Deductions other than PF/ESI" },
  { short: "PF", full: "Provident Fund" },
  { short: "ESI", full: "Employee State Insurance" },
];

/** Compact rupee amount for chart axes and labels: 12.5L, 1.2Cr. */
const compact = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e7) return `₹${(v / 1e7).toFixed(2)}Cr`;
  if (a >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`;
  if (a >= 1e3) return `₹${(v / 1e3).toFixed(1)}K`;
  return `₹${Math.round(v)}`;
};

/** A header cell showing the short form, with the full name on hover. */
const abbr = (short: string, full: string) => (
  <Tooltip title={full}><span>{short}</span></Tooltip>
);

/**
 * Salary Report: one row per employee for a month.
 *
 * Rows come from published payslips. Employees who are only in a payroll run that has not been
 * published yet are included as draft rows (tagged, with a banner), so the report doubles as a sample
 * before publishing. Nothing is recalculated here; the server returns every figure.
 */
const SalaryReport: React.FC = () => {
  const navigate = useNavigate();
  const { hasAnyPermission } = usePermissions();
  const canExport = hasAnyPermission(["REPORT_SALARY:EXPORT"]);

  const [payMonth, setPayMonth] = useState<any>(dayjs());
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadFormat, setDownloadFormat] = useState<"pdf" | "csv">("pdf");
  const [data, setData] = useState<any>(null);
  const [searched, setSearched] = useState(false);
  const [filterForm] = Form.useForm();

  const [branchOptions, setBranchOptions] = useState<any[]>([]);
  const [divisionOptions, setDivisionOptions] = useState<any[]>([]);
  const [designationOptions, setDesignationOptions] = useState<any[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<any[]>([]);

  useEffect(() => {
    document.title = "Salary Report";
    const fetchLookups = async () => {
      try {
        const extractData = (res: any) =>
          res?.status && res.data ? (Array.isArray(res.data) ? res.data : res.data.content || []) : [];
        const [branchRes, divRes, desigRes, catRes] = await Promise.all([
          superAdmin.getActiveBranches(),
          superAdmin.getCommonLookups("DIV"),
          superAdmin.getCommonLookups("DESG"),
          superAdmin.getAllCategories(),
        ]);
        setBranchOptions(extractData(branchRes).map((b: any) => ({
          label: b.branchName || b.name, value: b.branchId ?? b.id,
        })));
        setDivisionOptions(extractData(divRes).map((i: any) => ({
          label: i.lookupValue || i.name, value: i.lookupId || i.id,
        })));
        setDesignationOptions(extractData(desigRes).map((i: any) => ({
          label: i.lookupValue || i.name, value: i.lookupId || i.id,
        })));
        setCategoryOptions(extractData(catRes).map((c: any) => ({
          label: c.categoryName || c.name, value: c.id,
        })));
      } catch {
        toastService.warning("Failed to load some filter options");
      }
    };
    fetchLookups();
  }, []);

  const monthStr = () => (payMonth ? payMonth.format("YYYY-MM") : dayjs().format("YYYY-MM"));

  const cleanFilters = () => {
    const v = filterForm.getFieldsValue();
    const out: any = {};
    Object.keys(v).forEach((k) => {
      if (v[k] !== undefined && v[k] !== null && v[k] !== "") out[k] = v[k];
    });
    return out;
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await payrollCalculationService.getSalaryReport(monthStr(), cleanFilters());
      setData(res?.data ?? res);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : "Failed to load the salary report");
      setData(null);
    } finally {
      setSearched(true);
      setLoading(false);
    }
  };

  const handleReset = () => {
    setPayMonth(dayjs());
    filterForm.resetFields();
    setData(null);
    setSearched(false);
  };

  const download = async () => {
    setDownloading(true);
    try {
      const response = await payrollCalculationService.downloadSalaryReport(
        monthStr(), downloadFormat, cleanFilters());
      downloadBlobResponse(response, `Salary-Report_${monthStr()}.${downloadFormat}`);
      toastService.success(`Salary report downloaded (${downloadFormat.toUpperCase()})`);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : `Failed to download the ${downloadFormat.toUpperCase()}`);
    } finally {
      setDownloading(false);
    }
  };

  const num = (v: any, dp = 2) =>
    v === null || v === undefined ? "-" : Number(v).toLocaleString("en-IN", {
      minimumFractionDigits: dp, maximumFractionDigits: dp,
    });
  const money = (v: any) => (v === null || v === undefined ? "-" : formatMoney(v));

  const columns: any[] = [
    { title: "E.No", dataIndex: "empNo", width: 80 },
    {
      title: "Name", dataIndex: "empName", width: 240,
      render: (v: string, r: any) => (
        <Space size={4}>
          <Text strong>{v}</Text>
          {r.draft && <Tag color="orange" style={{ marginInlineEnd: 0 }}>Draft</Tag>}
        </Space>
      ),
    },
    { title: "Category", dataIndex: "category", width: 100 },
    {
      title: abbr("Wages", "Daily rate for workers, monthly salary for staff (from the salary assignment)"),
      dataIndex: "wages", width: 130, align: "right" as const,
      render: (v: any, r: any) =>
        v === null || v === undefined ? "-" : (
          <span>
            {money(v)}
            {r.wageBasis && <Text type="secondary" style={{ fontSize: 11 }}> /{r.wageBasis}</Text>}
          </span>
        ),
    },
    { title: "Days", dataIndex: "days", width: 70, align: "right" as const, render: (v: any) => num(v, 1) },
    { title: abbr("HW", "Holiday Worked"), dataIndex: "holidayWorked", width: 70, align: "right" as const, render: (v: any) => num(v, 1) },
    { title: abbr("LOP", "Loss of Pay days"), dataIndex: "lop", width: 70, align: "right" as const, render: (v: any) => num(v, 1) },
    { title: abbr("Holiday", "Holidays in the month"), dataIndex: "holiday", width: 80, align: "right" as const, render: (v: any) => num(v, 1) },
    { title: "Basic", dataIndex: "basic", width: 110, align: "right" as const, render: money },
    { title: abbr("DA", "Dearness Allowance"), dataIndex: "da", width: 100, align: "right" as const, render: money },
    { title: abbr("HRA", "House Rent Allowance"), dataIndex: "hra", width: 100, align: "right" as const, render: money },
    { title: abbr("SI", "Special Incentive"), dataIndex: "specialInc", width: 100, align: "right" as const, render: money },
    { title: abbr("WA", "Washing Allowance"), dataIndex: "wa", width: 100, align: "right" as const, render: money },
    { title: abbr("Gross", "Gross Pay"), dataIndex: "grossPay", width: 120, align: "right" as const, render: (v: any) => <Text strong>{money(v)}</Text> },
    { title: abbr("OI", "Other Incentives"), dataIndex: "otherInc", width: 100, align: "right" as const, render: money },
    { title: abbr("Dedn", "Deductions other than PF/ESI"), dataIndex: "dedn", width: 100, align: "right" as const, render: money },
    { title: abbr("PF", "Provident Fund"), dataIndex: "pf", width: 90, align: "right" as const, render: money },
    { title: abbr("ESI", "Employee State Insurance"), dataIndex: "esi", width: 90, align: "right" as const, render: money },
    {
      title: abbr("Net", "Net Pay"), dataIndex: "netPay", width: 120, align: "right" as const,
      render: (v: any) => <Text strong style={{ color: "#52c41a" }}>{money(v)}</Text>,
    },
  ];
  const total = data?.total;
  const sumKeys = ["days", "holidayWorked", "lop", "holiday", "basic", "da", "hra", "specialInc", "wa",
    "grossPay", "otherInc", "dedn", "pf", "esi", "netPay"];
  const dayKeys = ["days", "holidayWorked", "lop", "holiday"];

  /** Headline numbers and chart data, all derived from the rows the server returned. */
  const insights = React.useMemo(() => {
    const rows: any[] = data?.rows || [];
    if (!rows.length || !total) return null;
    const deductions = Number(total.dedn) + Number(total.pf) + Number(total.esi);
    const composition = [
      { name: "Basic", value: Number(total.basic) },
      { name: "DA", value: Number(total.da) },
      { name: "HRA", value: Number(total.hra) },
      { name: "SI", value: Number(total.specialInc) },
      { name: "WA", value: Number(total.wa) },
      { name: "OI", value: Number(total.otherInc) },
    ]
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value)
      .map((d) => ({ ...d, text: compact(d.value) }));
    const bands = [
      { band: "< 10K", min: 0, max: 10000 },
      { band: "10–15K", min: 10000, max: 15000 },
      { band: "15–20K", min: 15000, max: 20000 },
      { band: "20–30K", min: 20000, max: 30000 },
      { band: "30K +", min: 30000, max: Infinity },
    ].map((b) => ({
      band: b.band,
      count: rows.filter((r) => Number(r.netPay) >= b.min && Number(r.netPay) < b.max).length,
    }));
    return {
      employees: rows.length,
      gross: Number(total.grossPay),
      deductions,
      net: Number(total.netPay),
      avgNet: Number(total.netPay) / rows.length,
      composition,
      bands,
    };
  }, [data, total]);

  return (
    <div style={{ padding: 24 }}>
      <Flex justify="space-between" align="center" wrap="wrap" gap="middle" style={{ marginBottom: 24 }}>
        <Flex align="center" gap="large">
          <span
            onClick={() => navigate(-1)}
            style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 500 }}
          >
            <ArrowLeftOutlined /> Back
          </span>
          <div>
            <Title level={2} style={{ margin: 0 }}>Salary Report</Title>
            <Breadcrumb
              style={{ marginTop: 4 }}
              items={[
                { title: <HomeOutlined />, onClick: () => navigate("/") },
                { title: <a onClick={() => navigate("/reports")}>Reports</a> },
                { title: "Salary Report" },
              ]}
            />
          </div>
        </Flex>
        <Space align="center" size="small">
          <Select
            value={downloadFormat}
            onChange={setDownloadFormat}
            options={[{ label: "PDF", value: "pdf" }, { label: "Excel (CSV)", value: "csv" }]}
            style={{ width: 130 }}
          />
          <Button
            icon={<DownloadOutlined />}
            loading={downloading}
            disabled={!data?.rows?.length || !canExport}
            onClick={download}
          >
            Download
          </Button>
        </Space>
      </Flex>

      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 16 } }}>
        <Form form={filterForm} layout="vertical">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 }}>
            <Form.Item label="Pay Month" style={{ marginBottom: 0 }}>
              <DatePicker picker="month" value={payMonth} onChange={setPayMonth}
                style={{ width: "100%" }} format="MMMM YYYY" allowClear={false} />
            </Form.Item>
            <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0 }}>
              <Select placeholder="Branch" allowClear showSearch optionFilterProp="label" options={branchOptions} />
            </Form.Item>
            <Form.Item name="divisionId" label="Division" style={{ marginBottom: 0 }}>
              <Select placeholder="Division" allowClear showSearch optionFilterProp="label" options={divisionOptions} />
            </Form.Item>
            <Form.Item name="designationId" label="Designation" style={{ marginBottom: 0 }}>
              <Select placeholder="Designation" allowClear showSearch optionFilterProp="label" options={designationOptions} />
            </Form.Item>
            <Form.Item name="salaryCategoryId" label="Category" style={{ marginBottom: 0 }}>
              <Select placeholder="Category" allowClear showSearch optionFilterProp="label" options={categoryOptions} />
            </Form.Item>
            <Form.Item name="searchTerm" label="Search" style={{ marginBottom: 0 }}>
              <Input placeholder="E.No or name" prefix={<SearchOutlined />} allowClear onPressEnter={load} />
            </Form.Item>
            <Form.Item label={<span style={{ visibility: "hidden" }}>Apply</span>} style={{ marginBottom: 0 }}>
              <Button type="primary" icon={<SearchOutlined />} loading={loading} onClick={load} block>Apply</Button>
            </Form.Item>
            <Form.Item label={<span style={{ visibility: "hidden" }}>Reset</span>} style={{ marginBottom: 0 }}>
              <Button icon={<ReloadOutlined />} onClick={handleReset} block>Reset</Button>
            </Form.Item>
          </div>
        </Form>
      </Card>

      <div style={{ marginBottom: 16, fontSize: 12, color: "rgba(0,0,0,0.55)", lineHeight: 1.8 }}>
        <Text strong style={{ fontSize: 12 }}>Abbreviations: </Text>
        {ABBREVIATIONS.map((a, i) => (
          <span key={a.short}>
            <Text strong style={{ fontSize: 12 }}>{a.short}</Text> = {a.full}
            {i < ABBREVIATIONS.length - 1 ? " · " : ""}
          </span>
        ))}
        <span> · Gross = Gross Pay · Net = Net Pay</span>
      </div>

      {data?.hasDraft && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Sample report: includes unpublished figures"
          description="Rows tagged Draft come from a payroll run that has not been published yet and can still change. Published payslips are used wherever they exist."
        />
      )}

      {insights && (
        <>
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={12} md={6}>
              <Card size="small"><Statistic title="Employees" value={insights.employees} /></Card>
            </Col>
            <Col xs={12} md={6}>
              <Card size="small">
                <Statistic title="Total Gross" value={insights.gross} prefix="₹" formatter={(v) => formatMoney(v)} />
              </Card>
            </Col>
            <Col xs={12} md={6}>
              <Card size="small">
                <Statistic title="Total Deductions (Dedn + PF + ESI)" value={insights.deductions} prefix="₹"
                  formatter={(v) => formatMoney(v)} />
              </Card>
            </Col>
            <Col xs={12} md={6}>
              <Card size="small">
                <Statistic title="Total Net Pay" value={insights.net} prefix="₹"
                  valueStyle={{ color: "#52c41a" }} formatter={(v) => formatMoney(v)} />
                <Text type="secondary" style={{ fontSize: 12 }}>Avg ₹{formatMoney(insights.avgNet)} per employee</Text>
              </Card>
            </Col>
          </Row>
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={24} lg={12}>
              <Card size="small" title="Where the gross goes" styles={{ body: { height: 260 } }}>
                <Bar
                  data={insights.composition}
                  xField="name"
                  yField="value"
                  legend={false}
                  style={{ fill: CHART_BLUE, radiusTopRight: 4, radiusBottomRight: 4, maxWidth: 22 }}
                  label={{ text: "text", position: "right", style: { fontSize: 11 } }}
                  axis={{ y: { labelFormatter: (v: number) => compact(v) } }}
                  tooltip={{ items: [{ channel: "y", name: "Total", valueFormatter: (v: number) => `₹${formatMoney(v)}` }] }}
                />
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Card size="small" title="Employees by net pay" styles={{ body: { height: 260 } }}>
                <Column
                  data={insights.bands}
                  xField="band"
                  yField="count"
                  legend={false}
                  style={{ fill: CHART_BLUE, radiusTopLeft: 4, radiusTopRight: 4, maxWidth: 48 }}
                  label={{ text: "count", position: "top", style: { fontSize: 11 } }}
                  tooltip={{ items: [{ channel: "y", name: "Employees" }] }}
                />
              </Card>
            </Col>
          </Row>
        </>
      )}

      <Card
        title={data ? `${data.companyName || "Salary Report"} — ${data.payMonthLabel}` : "Salary Report"}
        extra={data ? <Text type="secondary">{data.rows?.length || 0} employee(s)</Text> : null}
      >
        <div className="sr-scroll">
        <Table
          rowKey="empNo"
          loading={loading}
          columns={columns}
          dataSource={data?.rows || []}
          pagination={false}
          size="small"
          locale={{
            emptyText: (
              <Empty description={searched ? "No salary data for this month." : "Choose a month and press Apply."} />
            ),
          }}
          summary={() =>
            total && data?.rows?.length ? (
              <Table.Summary>
                <Table.Summary.Row className="sr-total-row">
                  <Table.Summary.Cell index={0} colSpan={4}><Text strong>Total</Text></Table.Summary.Cell>
                  {sumKeys.map((k, i) => (
                    <Table.Summary.Cell key={k} index={4 + i} align="right">
                      <Text strong>{dayKeys.includes(k) ? num(total[k], 1) : money(total[k])}</Text>
                    </Table.Summary.Cell>
                  ))}
                </Table.Summary.Row>
              </Table.Summary>
            ) : null
          }
        />
        </div>
      </Card>
    </div>
  );
};

export default SalaryReport;
