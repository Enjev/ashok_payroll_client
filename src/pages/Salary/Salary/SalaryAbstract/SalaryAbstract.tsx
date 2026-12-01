import React, { useState } from "react";
import { formatMoney } from "../../../../utils/formatMoney";
import {
  Card, Table, Button, DatePicker, Select, Row, Col, Typography, Space, Flex,
  Breadcrumb, Alert, Statistic, Tooltip, Segmented, Form, Input, Empty, Grid,
} from "antd";
import {
  ArrowLeftOutlined, HomeOutlined, DownloadOutlined, FilePdfOutlined,
  FileExcelOutlined, ReloadOutlined, SearchOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { payrollCalculationService, superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { usePermissions } from "../../../../hooks/usePermission";
import { downloadBlobResponse } from "../../../../utils/downloadBlobResponse";
import { useAutoSelectSingle } from "../../../../hooks/useAutoSelectSingle";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════════
 *  SALARY ABSTRACT — what the month cost the company, grouped
 * ═══════════════════════════════════════════════════════════════════════════════════════════════
 *
 * The high-level counterpart to the payslip: instead of one employee's pay, this is the whole
 * month's wage bill broken down by department (or division / branch / salary category).
 *
 * WHERE THE NUMBERS COME FROM
 * ---------------------------
 * Every figure is a SUM of published payslip snapshots for the month. Nothing on this screen is
 * recalculated, not on the server and not here: an abstract that did its own arithmetic could
 * disagree with the payslips it claims to summarise. If a number here looks wrong, the payslip
 * behind it is wrong.
 *
 * THE COLUMNS
 * -----------
 * Fixed, in the business's own order: Basic, DA, HRA, WA, SI -> Gross Salary; Attendance Incentive,
 * PF, ESI, Mess, Bus, Advance, Other Incentive, Other Dedn -> Net Paid; ESI (employer), PF (employer)
 * -> Cost To Company. Any earning or deduction the server does not recognise lands in Other
 * Incentive / Other Dedn, so nothing paid is ever missing from the report.
 *
 * GROSS SALARY IS NOT THE PAYSLIP GROSS
 * -------------------------------------
 * It is Basic + DA + HRA + WA + SI only. Incentives are shown after it, and Cost To Company adds
 * them back: Gross Salary + incentives + employer PF + employer ESI.
 *
 * EMPLOYER PF
 * -----------
 * The bare 12% (EPF 3.67% + EPS 8.33%). EDLI and PF admin are not part of this report's cost.
 */
const GROUP_BY_OPTIONS = [
  { value: "DIVISION", label: "Division" },
  { value: "DESIGNATION", label: "Designation" },
  { value: "CATEGORY", label: "Category" },
];

/** The money columns after Persons, in table order, for the Total row. */
const SUMMARY_KEYS: { key: string; color?: string }[] = [
  { key: "basic" }, { key: "da" }, { key: "hra" }, { key: "wa" }, { key: "si" },
  { key: "grossSalary" }, { key: "attendanceIncentive" }, { key: "pfEmployee" }, { key: "esiEmployee" },
  { key: "mess" }, { key: "bus" }, { key: "advance" }, { key: "otherIncentive" }, { key: "otherDedn" },
  { key: "netPaid", color: "#52c41a" }, { key: "esiEmployer" }, { key: "pfEmployer" },
  { key: "costToCompany", color: "#1890ff" },
];

const SalaryAbstract: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasAnyPermission } = usePermissions();
  // Export the abstract -> SALARY_ABSTRACT:EXPORT (the page itself opens with SALARY_ABSTRACT:VIEW_ALL).
  const canExport = hasAnyPermission(["SALARY_ABSTRACT:EXPORT"]);

  const [payMonth, setPayMonth] = useState<any>(dayjs());
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadFormat, setDownloadFormat] = useState<"pdf" | "csv">("pdf");
  const [data, setData] = useState<any>(null);
  const [searchText, setSearchText] = useState("");
  /** Set once a search has run, so the empty state can say "no data" rather than "not searched". */
  const [searched, setSearched] = useState(false);

  const [filterForm] = Form.useForm();
  
  const [branchOptions, setBranchOptions] = useState<any[]>([]);
  const [divisionOptions, setDivisionOptions] = useState<any[]>([]);
  const [designationOptions, setDesignationOptions] = useState<any[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<any[]>([]);

  React.useEffect(() => {
    const fetchLookups = async () => {
      try {
        const extractData = (res: any) => {
          if (res.status && res.data) {
            return Array.isArray(res.data) ? res.data : (res.data.content || []);
          }
          return [];
        };

        const [branchRes, divRes, desigRes, catRes] = await Promise.all([
          superAdmin.getActiveBranches(),
          superAdmin.getCommonLookups("DIV"),
          superAdmin.getCommonLookups("DESG"),
          superAdmin.getAllCategories(),
        ]);

        setBranchOptions(
          extractData(branchRes).map((b: any) => ({
            label: b.branchName || b.name,
            value: String(b.branchId ?? b.id ?? ""),
          }))
        );
        setDivisionOptions(
          extractData(divRes).map((item: any) => ({
            label: item.lookupValue || item.name,
            value: item.lookupId || item.id,
          }))
        );
        setDesignationOptions(
          extractData(desigRes).map((item: any) => ({
            label: item.lookupValue || item.name,
            value: item.lookupId || item.id,
          }))
        );
        setCategoryOptions(
          extractData(catRes).map((cat: any) => ({
            label: cat.categoryName || cat.name,
            value: cat.id,
          }))
        );
      } catch (error: any) {
        toastService.warning("Failed to load some filter options");
      }
    };
    fetchLookups();
  }, []);

  const monthStr = () => (payMonth ? payMonth.format("YYYY-MM") : dayjs().format("YYYY-MM"));

  const filteredRows = React.useMemo(() => {
    if (!data?.rows) return [];
    if (!searchText.trim()) return data.rows;
    const lower = searchText.trim().toLowerCase();
    return data.rows.filter((r: any) => String(r.groupName).toLowerCase().includes(lower));
  }, [data?.rows, searchText]);

  const handleReset = () => {
    setPayMonth(dayjs());
    setSearchText("");
    filterForm.resetFields();
    setTimeout(() => autoSelectSingle(), 0);
    setData(null);
    setSearched(false);
  };

  const load = async () => {
    setLoading(true);
    try {
      const { groupBy, ...filters } = filterForm.getFieldsValue();
      const res = await payrollCalculationService.getSalaryAbstract(monthStr(), groupBy || "DIVISION", filters);
      setData(res?.data ?? res);
      setSearched(true);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : "Failed to load the salary abstract");
      setData(null);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  const download = async (format: "pdf" | "csv") => {
    setDownloading(format);
    try {
      const { groupBy, ...filters } = filterForm.getFieldsValue();
      const dim = groupBy || "DIVISION";
      const response = await payrollCalculationService.downloadSalaryAbstract(
        monthStr(), dim, format, filters
      );
      downloadBlobResponse(response, `Salary-Abstract_${dim}_${monthStr()}.${format}`);
      toastService.success(`Salary abstract downloaded (${format.toUpperCase()})`);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : `Failed to download the ${format.toUpperCase()}`);
    } finally {
      setDownloading(null);
    }
  };

  const money = (v: any) =>
    v === null || v === undefined ? "-" : `₹${formatMoney(v)}`;

  /** One money column. `strong` marks the headline columns (Gross Salary, Net Paid, CTC). */
  const moneyCol = (title: React.ReactNode, key: string, width = 110, color?: string, strong = false) => ({
    title,
    width,
    align: "right" as const,
    render: (r: any) => {
      const text = money(r[key]);
      return strong || color ? <Text strong style={color ? { color } : undefined}>{text}</Text> : text;
    },
  });

  const columns = React.useMemo(() => {
    if (!data) return [];
    return [
      {
        title: GROUP_BY_OPTIONS.find((o) => o.value === data.groupBy)?.label ?? "Group",
        dataIndex: "groupName",
        fixed: "left" as const,
        width: 170,
        render: (v: string) => <Text strong>{v}</Text>,
      },
      { title: "Persons", dataIndex: "employeeCount", width: 90, align: "right" as const },
      moneyCol("Basic", "basic", 120),
      moneyCol("DA", "da", 120),
      moneyCol("HRA", "hra", 120),
      moneyCol("WA", "wa", 110),
      moneyCol("SI", "si", 110),
      moneyCol("Gross Salary", "grossSalary", 130, undefined, true),
      moneyCol("Attendance Incentive", "attendanceIncentive", 130),
      moneyCol("PF (Employee)", "pfEmployee", 120),
      moneyCol("ESI (Employee)", "esiEmployee", 120),
      moneyCol("Mess", "mess", 100),
      moneyCol("Bus", "bus", 100),
      moneyCol("Advance", "advance", 100),
      moneyCol("Other Incentive", "otherIncentive", 120),
      moneyCol("Other Dedn.", "otherDedn", 110),
      moneyCol("Net Paid", "netPaid", 130, "#52c41a"),
      moneyCol(
        <Tooltip title="Employer-side contributions. These are NOT deducted from the employee; they sit on top of the salary.">
          <span>ESI (Employer)</span>
        </Tooltip>,
        "esiEmployer", 120),
      moneyCol(
        <Tooltip title="The 12% employer share: EPF 3.67% + EPS 8.33%. EDLI and PF admin are not included.">
          <span>PF (Employer + EPS)</span>
        </Tooltip>,
        "pfEmployer", 140),
      // NOT pinned: a sticky right column would sit on top of Net Paid at the default scroll position.
      moneyCol(
        <Tooltip title="Gross Salary + Attendance Incentive + Other Incentive + PF (Employer) + ESI (Employer). Employee PF/ESI are already inside the salary.">
          <span>Cost To Company</span>
        </Tooltip>,
        "costToCompany", 150, "#1890ff"),
    ];
  }, [data]);

  /**
   * Explicit pixel width for the horizontal scroll area.
   *
   * antd needs a NUMERIC scroll.x when any column is `fixed`. With `x: "max-content"` the fixed
   * right column is positioned against a width the table has not measured yet, and it paints over
   * the last scrollable columns — Total Dedn. and Net Paid were being covered by Cost To Company.
   * Summing the declared widths is exact here because every column declares one.
   */
  const scrollX = React.useMemo(
    () => columns.reduce((sum: number, c: any) => sum + (Number(c.width) || 120), 0),
    [columns],
  );

  const total = data?.grandTotal;


  // Where a filter has only one choice, pick it (no extra requests).
  const autoSelectSingle = useAutoSelectSingle(filterForm, [
    { name: "branchId", options: branchOptions },
    { name: "divisionId", options: divisionOptions },
    { name: "designationId", options: designationOptions },
    { name: "salaryCategoryId", options: categoryOptions },
  ]);

  return (
    <div style={{ padding: 24 }}>
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
                  <div>
                    <Title level={3} style={{ margin: 0 }}>
                      Salary Abstract
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: <a onClick={() => navigate("/salary")}>Salary</a> },
                        { title: "Salary Abstract" }
                      ]}
                    />
                  </div>
                </Flex>
                <Space align="center" size="small">
                  <Select
                    value={downloadFormat}
                    onChange={setDownloadFormat}
                    options={[
                      { label: "PDF", value: "pdf" },
                      { label: "Excel", value: "csv" },
                    ]}
                    style={{ width: 90 }}
                  />
                  <Button
                    icon={<DownloadOutlined />}
                    loading={downloading !== null}
                    disabled={!data?.rows?.length || !canExport}
                    onClick={() => download(downloadFormat)}
                  >
                    Download
                  </Button>
                </Space>
              </Flex>
            </Flex>
          ) : (
            <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} style={{ margin: 0 }}>
                    Salary Abstract
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: <a onClick={() => navigate("/salary")}>Salary</a> },
                      { title: "Salary Abstract" }
                    ]}
                  />
                </div>
              </Flex>
              <Space align="center" size="small">
                <Text>Format:</Text>
                <Select
                  value={downloadFormat}
                  onChange={setDownloadFormat}
                  options={[
                    { label: "PDF", value: "pdf" },
                    { label: "Excel", value: "csv" },
                  ]}
                  style={{ width: 120 }}
                />
                <Button
                  icon={<DownloadOutlined />}
                  loading={downloading !== null}
                  disabled={!data?.rows?.length || !canExport}
                  onClick={() => download(downloadFormat)}
                >
                  Download
                </Button>
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: "16px" } }}>
        <Form form={filterForm} layout="vertical" initialValues={{ groupBy: "DIVISION" }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
            <Form.Item label="Pay Month" style={{ marginBottom: 0 }}>
              <DatePicker
                picker="month"
                value={payMonth}
                onChange={setPayMonth}
                style={{ width: "100%" }}
                format="MMMM YYYY"
                allowClear={false}
              />
            </Form.Item>
            <Form.Item name="groupBy" label="Group By" style={{ marginBottom: 0 }}>
              <Select options={GROUP_BY_OPTIONS} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0 }}>
              <Select placeholder="Branch" allowClear showSearch optionFilterProp="label" options={branchOptions} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="divisionId" label="Division" style={{ marginBottom: 0 }}>
              <Select placeholder="Division" allowClear showSearch optionFilterProp="label" options={divisionOptions} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="designationId" label="Designation" style={{ marginBottom: 0 }}>
              <Select placeholder="Designation" allowClear showSearch optionFilterProp="label" options={designationOptions} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item label="Search" style={{ marginBottom: 0 }}>
              <Input
                placeholder="Search..."
                prefix={<SearchOutlined />}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onPressEnter={load}
                allowClear
                style={{ width: "100%", height: "32px" }}
              />
            </Form.Item>
            <Form.Item name="salaryCategoryId" label="Salary Category" style={{ marginBottom: 0 }}>
              <Select placeholder="Category" allowClear showSearch optionFilterProp="label" options={categoryOptions} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item label={<span style={{ visibility: "hidden" }}>Apply</span>} style={{ marginBottom: 0 }}>
              <Button type="primary" icon={<SearchOutlined />} loading={loading} onClick={load} block>
                Apply
              </Button>
            </Form.Item>
            <Form.Item label={<span style={{ visibility: "hidden" }}>Reset</span>} style={{ marginBottom: 0 }}>
              <Button icon={<ReloadOutlined />} onClick={handleReset} block>
                Reset
              </Button>
            </Form.Item>
          </div>
        </Form>
      </Card>

      {/* Only shown when the gap is bigger than component rounding can explain. Small paise-level
          drift between the summed components and the stored gross is normal and does NOT trigger
          this — a banner that appeared on every report would be ignored on the one that mattered. */}
      {data?.hasLineTotalMismatch && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Salary and incentive columns do not match payslip gross"
          description={
            "In at least one group, Gross Salary plus the incentive columns differs from the gross "
            + "recorded on the payslips by more than rounding accounts for, most likely a missing or "
            + "incorrectly named component line. This is a data issue in the underlying payslips, not "
            + "in this report."
          }
        />
      )}

      {total && (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col xs={12} md={6}>
            <Card size="small"><Statistic title="Employees Paid" value={total.employeeCount} /></Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small">
              <Statistic title="Gross Salary" value={Number(total.grossSalary)} prefix="₹"
                         formatter={(v) => formatMoney(v)} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small">
              <Statistic title="Total Net Paid" value={Number(total.netPaid)} prefix="₹"
                         valueStyle={{ color: "#52c41a" }}
                         formatter={(v) => formatMoney(v)} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small">
              <Statistic title="Cost To Company" value={Number(total.costToCompany)} prefix="₹"
                         valueStyle={{ color: "#1890ff" }}
                         formatter={(v) => formatMoney(v)} />
            </Card>
          </Col>
        </Row>
      )}

      <Card
        title={
          data
            ? `${data.companyName || "Salary Abstract"} — ${data.payMonthLabel}`
            : "Salary Abstract"
        }
        extra={data ? <Text type="secondary">{data.rows?.length || 0} group(s)</Text> : null}
      >
        <Table
          rowKey="groupName"
          loading={loading}
          showHeader={filteredRows.length > 0}
          columns={columns}
          dataSource={filteredRows}
          scroll={{ x: scrollX }}
          pagination={false}
          size="small"
          locale={{
            emptyText: (
              <Empty
                description={
                  searched
                    ? "No published payslips for this month. An abstract can only be built from a payroll run that has been published."
                    : "Choose a month and press Apply."
                }
              />
            ),
          }}
          summary={() =>
            total ? (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ background: "#fafafa", fontWeight: 600 }}>
                  <Table.Summary.Cell index={0}><Text strong>Total</Text></Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <Text strong>{total.employeeCount}</Text>
                  </Table.Summary.Cell>
                  {SUMMARY_KEYS.map((k, i) => (
                    <Table.Summary.Cell key={k.key} index={2 + i} align="right">
                      <Text strong style={k.color ? { color: k.color } : undefined}>{money(total[k.key])}</Text>
                    </Table.Summary.Cell>
                  ))}
                </Table.Summary.Row>
              </Table.Summary>
            ) : null
          }
        />

      </Card>
    </div>
  );
};

export default SalaryAbstract;
