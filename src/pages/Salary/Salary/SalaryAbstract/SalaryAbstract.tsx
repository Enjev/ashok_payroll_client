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
 * recalculated — not on the server, and certainly not here. That is deliberate: an abstract that
 * did its own arithmetic could disagree with the payslips it claims to summarise, and then nobody
 * could tell which was right. If a number here looks wrong, the payslip behind it is wrong.
 *
 * WHY THE COLUMNS ARE BUILT AT RUNTIME
 * ------------------------------------
 * The earning and deduction columns are NOT hard-coded. The server returns `earningColumns` and
 * `deductionColumns` — the pay components that actually occur this month, which are configuration
 * (master_variable rows), not schema. Hard-coding Basic/DA/HRA here would mean a newly configured
 * allowance being paid but silently missing from the abstract, understating the wage bill with no
 * visible symptom. So the table is generated from those lists.
 *
 * COST TO COMPANY
 * ---------------
 * Gross + employer PF + employer ESI. Employee PF/ESI are NOT added: they are already inside gross
 * — the company paid them, it just routed them to EPFO/ESIC rather than to the employee's bank.
 *
 * EDLI and PF admin are NOT added either. The server's pfEmployer already includes them (it is the
 * engine's pfEmployerCost, ~13% of the PF base, not the bare 12%), so the EDLI and PF Admin columns
 * are a breakdown of that figure rather than extra costs. Adding them was a real defect that
 * overstated the wage bill.
 */
const GROUP_BY_OPTIONS = [
  { value: "DEPARTMENT", label: "Department" },
  { value: "DIVISION", label: "Division" },
  { value: "BRANCH", label: "Branch" },
  { value: "CATEGORY", label: "Salary Category" },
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
    setData(null);
    setSearched(false);
  };

  const load = async () => {
    setLoading(true);
    try {
      const { groupBy, ...filters } = filterForm.getFieldsValue();
      const res = await payrollCalculationService.getSalaryAbstract(monthStr(), groupBy || "DEPARTMENT", filters);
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
      const dim = groupBy || "DEPARTMENT";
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

  /**
   * Columns are assembled from the server's component lists, then the fixed total columns.
   * The grand total is rendered by antd's summary row rather than as a data row, so it stays
   * pinned and is never mistaken for a group.
   */
  const columns = React.useMemo(() => {
    if (!data) return [];
    const cols: any[] = [
      {
        title: GROUP_BY_OPTIONS.find((o) => o.value === data.groupBy)?.label ?? "Group",
        dataIndex: "groupName",
        fixed: "left" as const,
        width: 170,
        render: (v: string) => <Text strong>{v}</Text>,
      },
      {
        title: "Persons",
        dataIndex: "employeeCount",
        width: 90,
        align: "right" as const,
      },
    ];

    (data.earningColumns || []).forEach((c: string) => {
      cols.push({
        title: c,
        width: 120,
        align: "right" as const,
        render: (r: any) => money(r.earnings?.[c]),
      });
    });

    cols.push({
      title: "Gross",
      width: 130,
      align: "right" as const,
      render: (r: any) => <Text strong>{money(r.gross)}</Text>,
    });

    (data.deductionColumns || []).forEach((c: string) => {
      cols.push({
        title: c,
        width: 110,
        align: "right" as const,
        render: (r: any) => money(r.deductions?.[c]),
      });
    });

    cols.push(
      { title: "Total Dedn.", width: 120, align: "right" as const, render: (r: any) => money(r.totalDeductions) },
      {
        title: "Net Paid",
        width: 130,
        align: "right" as const,
        render: (r: any) => <Text strong style={{ color: "#52c41a" }}>{money(r.netPaid)}</Text>,
      },
      {
        title: (
          <Tooltip title="Employer-side contributions. These are NOT deducted from the employee — they sit on top of gross pay.">
            <span>Employer PF</span>
          </Tooltip>
        ),
        width: 120, align: "right" as const, render: (r: any) => money(r.pfEmployer),
      },
      { title: "Employer ESI", width: 120, align: "right" as const, render: (r: any) => money(r.esiEmployer) },
      { title: "EDLI", width: 100, align: "right" as const, render: (r: any) => money(r.pfEdli) },
      { title: "PF Admin", width: 110, align: "right" as const, render: (r: any) => money(r.pfAdmin) },
      {
        title: (
          <Tooltip title="Gross + Employer PF + Employer ESI. The Employer PF column already includes EDLI and PF admin, so those columns are a breakdown of it, not extra costs. Employee PF/ESI are already inside Gross.">
            <span>Cost To Company</span>
          </Tooltip>
        ),
        width: 150,
        align: "right" as const,
        // NOT pinned. A sticky right column works correctly here (the table is ~2060px in a ~1380px
        // viewport, so it does scroll) but at the default scroll position it sits on top of Total
        // Dedn. and Net Paid and hides their values — with 17 columns, two obscured figures cost
        // more than an anchored one gains, and the headline Cost To Company is already on a
        // Statistic card above where it cannot be scrolled away from.
        render: (r: any) => <Text strong style={{ color: "#1890ff" }}>{money(r.costToCompany)}</Text>,
      },
    );
    return cols;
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
        <Form form={filterForm} layout="vertical" initialValues={{ groupBy: "DEPARTMENT" }}>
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
          message="Component totals do not match payslip gross"
          description={
            "In at least one group, the sum of the payslip component lines differs from the gross "
            + "recorded on the payslip by more than rounding accounts for — most likely a missing or "
            + "incorrect component line. The component columns and the Gross column will not "
            + "reconcile for those rows. This is a data issue in the underlying payslips, not in "
            + "this report."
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
              <Statistic title="Total Gross" value={Number(total.gross)} prefix="₹"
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
                  {(data.earningColumns || []).map((c: string, i: number) => (
                    <Table.Summary.Cell key={`e${c}`} index={2 + i} align="right">
                      <Text strong>{money(total.earnings?.[c])}</Text>
                    </Table.Summary.Cell>
                  ))}
                  <Table.Summary.Cell index={900} align="right">
                    <Text strong>{money(total.gross)}</Text>
                  </Table.Summary.Cell>
                  {(data.deductionColumns || []).map((c: string, i: number) => (
                    <Table.Summary.Cell key={`d${c}`} index={901 + i} align="right">
                      <Text strong>{money(total.deductions?.[c])}</Text>
                    </Table.Summary.Cell>
                  ))}
                  <Table.Summary.Cell index={950} align="right">
                    <Text strong>{money(total.totalDeductions)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={951} align="right">
                    <Text strong style={{ color: "#52c41a" }}>{money(total.netPaid)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={952} align="right">
                    <Text strong>{money(total.pfEmployer)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={953} align="right">
                    <Text strong>{money(total.esiEmployer)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={954} align="right">
                    <Text strong>{money(total.pfEdli)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={955} align="right">
                    <Text strong>{money(total.pfAdmin)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={956} align="right">
                    <Text strong style={{ color: "#1890ff" }}>{money(total.costToCompany)}</Text>
                  </Table.Summary.Cell>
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
