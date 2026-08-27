import React, { useState } from "react";
import {
  Card, Table, Button, DatePicker, Select, Row, Col, Typography, Space, Flex,
  Breadcrumb, message, Alert, Statistic, Tooltip, Segmented,
} from "antd";
import {
  ArrowLeftOutlined, HomeOutlined, DownloadOutlined, FilePdfOutlined,
  FileExcelOutlined, ReloadOutlined, SearchOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { payrollCalculationService } from "../../../../services/api.services";
import { downloadBlobResponse } from "../../../../utils/downloadBlobResponse";

const { Title, Text } = Typography;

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
 * Gross + employer PF + employer ESI + EDLI + PF admin. Employee PF/ESI are NOT added: they are
 * already inside gross — the company paid them, it just routed them to EPFO/ESIC rather than to
 * the employee's bank. Adding them again would double-count.
 */
const SalaryAbstract: React.FC = () => {
  const navigate = useNavigate();

  const [payMonth, setPayMonth] = useState<any>(dayjs());
  const [groupBy, setGroupBy] = useState<string>("DEPARTMENT");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  /** Set once a search has run, so the empty state can say "no data" rather than "not searched". */
  const [searched, setSearched] = useState(false);

  const monthStr = () => (payMonth ? payMonth.format("YYYY-MM") : dayjs().format("YYYY-MM"));

  const load = async () => {
    setLoading(true);
    try {
      const res = await payrollCalculationService.getSalaryAbstract(monthStr(), groupBy);
      setData(res?.data ?? res);
      setSearched(true);
    } catch (err: any) {
      message.error(typeof err === "string" ? err : "Failed to load the salary abstract");
      setData(null);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  const download = async (format: "pdf" | "csv") => {
    setDownloading(format);
    try {
      const response = await payrollCalculationService.downloadSalaryAbstract(
        monthStr(), groupBy, format,
      );
      downloadBlobResponse(response, `Salary-Abstract_${groupBy}_${monthStr()}.${format}`);
      message.success(`Salary abstract downloaded (${format.toUpperCase()})`);
    } catch (err: any) {
      message.error(typeof err === "string" ? err : `Failed to download the ${format.toUpperCase()}`);
    } finally {
      setDownloading(null);
    }
  };

  const money = (v: any) =>
    v === null || v === undefined ? "-" : `₹${Number(v).toLocaleString("en-IN")}`;

  /**
   * Columns are assembled from the server's component lists, then the fixed total columns.
   * The grand total is rendered by antd's summary row rather than as a data row, so it stays
   * pinned and is never mistaken for a group.
   */
  const columns = React.useMemo(() => {
    if (!data) return [];
    const cols: any[] = [
      {
        title: groupBy === "DEPARTMENT" ? "Department"
          : groupBy === "DIVISION" ? "Division"
          : groupBy === "BRANCH" ? "Branch" : "Category",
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
          <Tooltip title="Gross + employer PF + employer ESI + EDLI + PF admin. Employee PF/ESI are already inside gross and are not added twice.">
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
  }, [data, groupBy]);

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
      <Flex align="center" gap={8} style={{ marginBottom: 4 }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>Back</Button>
        <Title level={2} style={{ margin: 0 }}>Salary Abstract</Title>
      </Flex>
      <Breadcrumb
        style={{ marginBottom: 16 }}
        items={[{ href: "/", title: <HomeOutlined /> }, { title: "Salary" }, { title: "Salary Abstract" }]}
      />

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="bottom">
          <Col xs={24} sm={8} md={5}>
            <Text type="secondary">Pay Month</Text>
            <DatePicker
              picker="month"
              value={payMonth}
              onChange={setPayMonth}
              style={{ width: "100%" }}
              format="MMMM YYYY"
              allowClear={false}
            />
          </Col>
          <Col xs={24} sm={16} md={11}>
            <Text type="secondary">Group by</Text>
            <br />
            <Segmented
              value={groupBy}
              onChange={(v) => setGroupBy(String(v))}
              options={[
                { label: "Department", value: "DEPARTMENT" },
                { label: "Division", value: "DIVISION" },
                { label: "Branch", value: "BRANCH" },
                { label: "Category", value: "CATEGORY" },
              ]}
            />
          </Col>
          <Col xs={24} md={8}>
            <Space wrap>
              <Button type="primary" icon={<SearchOutlined />} loading={loading} onClick={load}>
                Generate
              </Button>
              <Button
                icon={<FilePdfOutlined />}
                loading={downloading === "pdf"}
                disabled={!data?.rows?.length}
                onClick={() => download("pdf")}
              >
                PDF
              </Button>
              <Button
                icon={<FileExcelOutlined />}
                loading={downloading === "csv"}
                disabled={!data?.rows?.length}
                onClick={() => download("csv")}
              >
                Excel (CSV)
              </Button>
            </Space>
          </Col>
        </Row>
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
                         formatter={(v) => Number(v).toLocaleString("en-IN")} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small">
              <Statistic title="Total Net Paid" value={Number(total.netPaid)} prefix="₹"
                         valueStyle={{ color: "#52c41a" }}
                         formatter={(v) => Number(v).toLocaleString("en-IN")} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card size="small">
              <Statistic title="Cost To Company" value={Number(total.costToCompany)} prefix="₹"
                         valueStyle={{ color: "#1890ff" }}
                         formatter={(v) => Number(v).toLocaleString("en-IN")} />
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
          columns={columns}
          dataSource={data?.rows || []}
          scroll={{ x: scrollX }}
          pagination={false}
          size="small"
          locale={{
            emptyText: searched
              ? "No published payslips for this month. An abstract can only be built from a payroll run that has been published."
              : "Choose a month and press Generate.",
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

        {data && (
          <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 12 }}>
            Cost to Company = Gross + employer PF + employer ESI + EDLI + PF admin. Employee PF and
            ESI are already contained within Gross and are not added again. All figures are summed
            from published payslip snapshots — nothing on this screen is recalculated. Net Paid is
            rounded to whole rupees once at the end of each employee's calculation, so it will not
            exactly equal Gross minus Total Deductions; that is by design, not an error.
          </Text>
        )}
      </Card>
    </div>
  );
};

export default SalaryAbstract;
